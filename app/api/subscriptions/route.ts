import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSessionFromRequest } from '@/lib/auth/session'
import { createStripeSubscription } from '@/lib/stripe/subscriptions'
import { getOrCreateStripeCustomer } from '@/lib/stripe/customers'
import { z } from 'zod'

const createSubscriptionSchema = z.object({
  planId: z.string().uuid(),
})

// GET /api/subscriptions - Listar suscripciones del usuario/tenant
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request)
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    let tenantId: string | null = null

    if (session.scope === 'PLATFORM' && session.user) {
      // Para usuarios de plataforma, obtener el tenant del owner
      const tenant = await prisma.tenant.findFirst({
        where: { ownerUserId: session.user.id },
        select: { id: true },
      })
      tenantId = tenant?.id || null
    } else if (session.scope === 'TENANT' && session.tenantUser) {
      tenantId = session.tenantUser.tenantId
    }

    if (!tenantId) {
      return NextResponse.json({ subscriptions: [] })
    }

    const subscriptions = await prisma.subscription.findMany({
      where: { tenantId },
      include: {
        plan: {
          select: {
            id: true,
            code: true,
            name: true,
            price: true,
            billingCycle: true,
            features: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    return NextResponse.json({ subscriptions })
  } catch (error) {
    console.error('Error al obtener suscripciones:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

// POST /api/subscriptions - Crear nueva suscripción
export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request)
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    if (session.scope !== 'PLATFORM' || !session.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }

    const body = await request.json()
    const { planId } = createSubscriptionSchema.parse(body)

    // Obtener el plan
    const plan = await prisma.plan.findUnique({
      where: { id: planId },
    })

    if (!plan) {
      return NextResponse.json({ error: 'Plan no encontrado' }, { status: 404 })
    }

    if (!plan.stripePriceId) {
      return NextResponse.json(
        { error: 'El plan no tiene un precio de Stripe configurado' },
        { status: 400 }
      )
    }

    // Obtener el tenant del usuario
    const tenant = await prisma.tenant.findFirst({
      where: { ownerUserId: session.user.id },
    })

    if (!tenant) {
      return NextResponse.json(
        { error: 'No se encontró un tenant asociado al usuario' },
        { status: 404 }
      )
    }

    // Verificar si ya tiene una suscripción activa
    const existingSubscription = await prisma.subscription.findFirst({
      where: {
        tenantId: tenant.id,
        status: 'ACTIVE',
      },
    })

    if (existingSubscription) {
      return NextResponse.json(
        {
          error: 'Ya existe una suscripción activa para este tenant',
          subscription: existingSubscription,
        },
        { status: 400 }
      )
    }

    // Crear o obtener cliente de Stripe
    const customerId = await getOrCreateStripeCustomer(
      session.user.id,
      session.user.email,
      session.user.displayName
    )

    // Crear suscripción en Stripe
    const stripeSubscription = await createStripeSubscription({
      customerId,
      priceId: plan.stripePriceId,
      tenantId: tenant.id,
      planId: plan.id,
    })

    // Crear suscripción en BD
    const subscription = await prisma.subscription.create({
      data: {
        tenantId: tenant.id,
        planId: plan.id,
        status: 'ACTIVE',
        stripeSubscriptionId: stripeSubscription.id,
        stripeCustomerId: customerId,
        startDate: new Date(stripeSubscription.created * 1000),
        endDate: new Date(stripeSubscription.current_period_end * 1000),
        currentPeriodStart: new Date(stripeSubscription.current_period_start * 1000),
        currentPeriodEnd: new Date(stripeSubscription.current_period_end * 1000),
        cancelAtPeriodEnd: stripeSubscription.cancel_at_period_end || false,
      },
      include: {
        plan: {
          select: {
            id: true,
            code: true,
            name: true,
            price: true,
            billingCycle: true,
            features: true,
          },
        },
      },
    })

    return NextResponse.json(
      {
        subscription,
        message: 'Suscripción creada exitosamente',
      },
      { status: 201 }
    )
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Datos inválidos', details: error.errors },
        { status: 400 }
      )
    }

    console.error('Error al crear suscripción:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

