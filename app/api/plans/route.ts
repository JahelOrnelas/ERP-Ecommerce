import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSessionFromRequest } from '@/lib/auth/session'
import { stripe } from '@/lib/stripe/client'
import { z } from 'zod'

const createPlanSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  features: z.record(z.any()),
  price: z.number().positive(),
  billingCycle: z.enum(['MONTHLY', 'ANNUAL']),
})

// GET /api/plans - Listar todos los planes
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const billingCycle = searchParams.get('billingCycle')

    const where: any = {}
    if (billingCycle && (billingCycle === 'MONTHLY' || billingCycle === 'ANNUAL')) {
      where.billingCycle = billingCycle
    }

    const plans = await prisma.plan.findMany({
      where,
      include: {
        _count: {
          select: {
            subscriptions: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    // Obtener todos los planes con sus IDs
    const planIds = plans.map(plan => plan.id)
    
    // Contar suscripciones activas para todos los planes de una vez
    const activeSubscriptionsCounts = await prisma.subscription.groupBy({
      by: ['planId'],
      where: {
        planId: { in: planIds },
        status: 'ACTIVE',
      },
      _count: {
        id: true,
      },
    })

    // Crear un mapa de planId -> count
    const subscriptionsCountMap = new Map(
      activeSubscriptionsCounts.map(item => [item.planId, item._count.id])
    )

    // Agregar el conteo de suscripciones activas a cada plan
    const plansWithActiveCount = plans.map(plan => ({
      ...plan,
      _count: {
        ...plan._count,
        subscriptions: subscriptionsCountMap.get(plan.id) || 0,
      },
    }))

    return NextResponse.json({ plans: plansWithActiveCount })
  } catch (error) {
    console.error('Error al obtener planes:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

// POST /api/plans - Crear nuevo plan (superadmin only)
export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request)
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    if (session.scope !== 'PLATFORM' || !session.user?.isSuperAdmin) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }

    const body = await request.json()
    const validatedData = createPlanSchema.parse(body)

    // Verificar que el código no exista
    const existingPlan = await prisma.plan.findUnique({
      where: { code: validatedData.code },
    })

    if (existingPlan) {
      return NextResponse.json(
        { error: 'Ya existe un plan con este código' },
        { status: 400 }
      )
    }

    // Crear producto en Stripe
    const product = await stripe.products.create({
      name: validatedData.name,
      metadata: {
        code: validatedData.code,
        planId: 'pending', // Se actualizará después
      },
    })

    // Crear precio en Stripe
    const price = await stripe.prices.create({
      product: product.id,
      unit_amount: Math.round(validatedData.price * 100), // Convertir a centavos
      currency: 'mxn',
      recurring: {
        interval: validatedData.billingCycle === 'MONTHLY' ? 'month' : 'year',
      },
    })

    // Crear plan en BD
    const plan = await prisma.plan.create({
      data: {
        code: validatedData.code,
        name: validatedData.name,
        features: validatedData.features,
        price: validatedData.price,
        billingCycle: validatedData.billingCycle,
        stripeProductId: product.id,
        stripePriceId: price.id,
      },
    })

    // Actualizar metadata del producto en Stripe con el planId real
    await stripe.products.update(product.id, {
      metadata: {
        code: validatedData.code,
        planId: plan.id,
      },
    })

    return NextResponse.json(
      {
        plan,
        message: 'Plan creado exitosamente',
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

    console.error('Error al crear plan:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

