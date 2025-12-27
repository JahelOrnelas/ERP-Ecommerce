import { NextRequest, NextResponse } from 'next/server'
import { getSessionFromRequest } from '@/lib/auth/session'
import { updateSubscriptionPaymentMethod, syncSubscriptionFromStripe } from '@/lib/stripe/subscriptions'
import { stripe } from '@/lib/stripe/client'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

const updatePaymentMethodSchema = z.object({
  subscriptionId: z.string(),
  paymentMethodId: z.string(),
})

// POST /api/stripe/update-payment-method - Actualizar método de pago de una suscripción
export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request)

    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    // Obtener el tenantId según el scope
    let tenantId: string | null = null

    if (session.scope === 'PLATFORM') {
      if (!session.userId) {
        return NextResponse.json(
          { error: 'No se encontró el usuario' },
          { status: 400 }
        )
      }

      const tenant = await prisma.tenant.findFirst({
        where: { ownerUserId: session.userId },
        select: { id: true },
      })

      tenantId = tenant?.id || null
    } else if (session.scope === 'TENANT') {
      if (!session.tenantUser) {
        return NextResponse.json(
          { error: 'No se encontró el usuario tenant' },
          { status: 400 }
        )
      }

      tenantId = session.tenantUser.tenantId
    } else {
      return NextResponse.json(
        { error: 'Tipo de sesión no válido' },
        { status: 403 }
      )
    }

    if (!tenantId) {
      return NextResponse.json(
        { error: 'No se encontró el tenant' },
        { status: 400 }
      )
    }

    // Validar datos
    const body = await request.json()
    const { subscriptionId, paymentMethodId } = updatePaymentMethodSchema.parse(body)

    // Buscar la suscripción por stripeSubscriptionId (el ID que viene del frontend)
    // Primero intentamos buscar directamente por stripeSubscriptionId
    let subscription = await prisma.subscription.findFirst({
      where: {
        stripeSubscriptionId: subscriptionId,
        tenantId: tenantId,
      },
    })

    // Si no encontramos, intentamos buscar por ID de BD
    if (!subscription) {
      subscription = await prisma.subscription.findFirst({
        where: {
          id: subscriptionId,
          tenantId: tenantId,
          stripeSubscriptionId: { not: null },
        },
      })
    }

    if (!subscription || !subscription.stripeSubscriptionId) {
      return NextResponse.json(
        { error: 'Suscripción no encontrada o no válida' },
        { status: 404 }
      )
    }

    // Obtener los últimos 4 dígitos del método de pago antes de actualizar
    let paymentMethodLast4: string | null = null
    try {
      const paymentMethod = await stripe.paymentMethods.retrieve(paymentMethodId)
      paymentMethodLast4 = paymentMethod.card?.last4 || null
    } catch (error) {
      console.error('Error obteniendo método de pago:', error)
    }

    // Actualizar método de pago en Stripe usando el stripeSubscriptionId
    const updatedSubscription = await updateSubscriptionPaymentMethod(
      subscription.stripeSubscriptionId,
      paymentMethodId
    )

    // Sincronizar estado con BD
    await syncSubscriptionFromStripe(updatedSubscription, tenantId)

    // Actualizar los últimos 4 dígitos en la BD si los obtuvimos
    if (paymentMethodLast4) {
      await prisma.subscription.update({
        where: { id: subscription.id },
        data: {
          paymentMethodLast4,
        },
      })
    }

    return NextResponse.json({
      success: true,
      message: 'Método de pago actualizado exitosamente',
      subscription: {
        id: updatedSubscription.id,
        status: updatedSubscription.status,
      },
    })
  } catch (error: any) {
    console.error('Error al actualizar método de pago:', error)

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Datos inválidos', details: error.issues },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: error.message || 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

