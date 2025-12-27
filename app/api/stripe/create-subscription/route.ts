import { NextRequest, NextResponse } from 'next/server'
import { getSessionFromRequest } from '@/lib/auth/session'
import { stripe } from '@/lib/stripe/client'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

const createSubscriptionSchema = z.object({
  planId: z.string().uuid(),
  paymentMethodId: z.string(),
})

// POST /api/stripe/create-subscription - Crear suscripción en Stripe
export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request)

    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    // Obtener el tenantId y userId según el scope
    let tenantId: string | null = null
    let userId: string | null = null

    if (session.scope === 'PLATFORM') {
      // Para usuarios PLATFORM, obtener el tenant del owner
      userId = session.user?.id || null
      if (!userId) {
        return NextResponse.json(
          { error: 'No se encontró el usuario' },
          { status: 400 }
        )
      }

      const tenant = await prisma.tenant.findFirst({
        where: { ownerUserId: userId },
        select: { id: true },
      })

      tenantId = tenant?.id || null
    } else if (session.scope === 'TENANT') {
      // Para usuarios TENANT, obtener el tenant y luego el owner
      if (!session.tenantUser) {
        return NextResponse.json(
          { error: 'No se encontró el usuario tenant' },
          { status: 400 }
        )
      }

      tenantId = session.tenantUser.tenantId

      const tenant = await prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { ownerUserId: true },
      })

      if (!tenant || !tenant.ownerUserId) {
        return NextResponse.json(
          { error: 'No se encontró el propietario del tenant' },
          { status: 400 }
        )
      }

      userId = tenant.ownerUserId
    } else {
      return NextResponse.json(
        { error: 'Tipo de sesión no válido' },
        { status: 403 }
      )
    }

    if (!userId || !tenantId) {
      return NextResponse.json(
        { error: 'No se encontró el usuario o tenant' },
        { status: 400 }
      )
    }

    // Validar datos
    const body = await request.json()
    const { planId, paymentMethodId } = createSubscriptionSchema.parse(body)

    // Obtener información del usuario
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        displayName: true,
        stripeCustomerId: true,
      },
    })

    if (!user) {
      return NextResponse.json(
        { error: 'Usuario no encontrado' },
        { status: 404 }
      )
    }

    // Si no tiene customerId, crearlo
    let customerId = user.stripeCustomerId
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email,
        name: user.displayName,
        metadata: {
          userId: user.id,
        },
      })

      customerId = customer.id

      await prisma.user.update({
        where: { id: user.id },
        data: {
          stripeCustomerId: customerId,
        },
      })
    }

    // Obtener el plan
    const plan = await prisma.plan.findUnique({
      where: { id: planId },
      select: {
        id: true,
        name: true,
        stripePriceId: true,
      },
    })

    if (!plan || !plan.stripePriceId) {
      return NextResponse.json(
        { error: 'Plan no encontrado o no tiene precio asociado' },
        { status: 404 }
      )
    }

    // Verificar si el método de pago ya está adjunto al customer
    try {
      const paymentMethod = await stripe.paymentMethods.retrieve(paymentMethodId)

      // Si el método no está adjunto a ningún customer, adjuntarlo
      if (!paymentMethod.customer) {
        await stripe.paymentMethods.attach(paymentMethodId, {
          customer: customerId,
        })
      } else if (paymentMethod.customer !== customerId) {
        // Si está adjunto a otro customer, lanzar error
        return NextResponse.json(
          { error: 'El método de pago pertenece a otro cliente' },
          { status: 400 }
        )
      }
    } catch (error: any) {
      // Si el método no existe o hay otro error, intentar adjuntarlo de todas formas
      if (error.code === 'resource_missing') {
        return NextResponse.json(
          { error: 'Método de pago no encontrado' },
          { status: 404 }
        )
      }

      // Si el error es que ya está adjunto, continuar
      if (error.code !== 'resource_already_exists') {
        throw error
      }
    }

    // Establecer como método de pago predeterminado
    await stripe.customers.update(customerId, {
      invoice_settings: {
        default_payment_method: paymentMethodId,
      },
    })

    // Crear la suscripción
    const subscription = await stripe.subscriptions.create({
      customer: customerId,
      items: [
        {
          price: plan.stripePriceId,
        },
      ],
      payment_settings: {
        payment_method_types: ['card'],
        save_default_payment_method: 'on_subscription',
      },
      expand: ['latest_invoice.payment_intent'],
      metadata: {
        tenantId: tenantId,
        planId: plan.id,
        userId: user.id,
      },
    })

    // Obtener el payment intent
    const invoice = subscription.latest_invoice as any
    const paymentIntent = invoice?.payment_intent

    // Si payment_intent es un string (ID), expandirlo
    let paymentIntentObj = paymentIntent
    if (typeof paymentIntent === 'string') {
      paymentIntentObj = await stripe.paymentIntents.retrieve(paymentIntent)
    }

    return NextResponse.json({
      subscriptionId: subscription.id,
      status: subscription.status,
      clientSecret: paymentIntentObj?.client_secret || null,
      paymentIntentStatus: paymentIntentObj?.status || null,
    })
  } catch (error: any) {
    console.error('Error al crear suscripción:', error)

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Datos inválidos', details: error.errors },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: error.message || 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

