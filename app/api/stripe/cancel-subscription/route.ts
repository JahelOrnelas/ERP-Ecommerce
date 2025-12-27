import { NextRequest, NextResponse } from 'next/server'
import { getSessionFromRequest } from '@/lib/auth/session'
import { cancelStripeSubscription, syncSubscriptionFromStripe } from '@/lib/stripe/subscriptions'
import { stripe } from '@/lib/stripe/client'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

const cancelSubscriptionSchema = z.object({
  subscriptionId: z.string(),
  cancelAtPeriodEnd: z.boolean().optional().default(false),
})

// POST /api/stripe/cancel-subscription - Cancelar suscripción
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
    const { subscriptionId, cancelAtPeriodEnd } = cancelSubscriptionSchema.parse(body)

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

    // Cancelar suscripción en Stripe usando el stripeSubscriptionId
    const canceledSubscription = await cancelStripeSubscription(
      subscription.stripeSubscriptionId,
      cancelAtPeriodEnd
    )

    // Sincronizar estado con BD
    await syncSubscriptionFromStripe(canceledSubscription, tenantId)

    return NextResponse.json({
      success: true,
      message: cancelAtPeriodEnd
        ? 'Suscripción programada para cancelarse al final del período'
        : 'Suscripción cancelada exitosamente',
      subscription: {
        status: canceledSubscription.status,
        cancelAtPeriodEnd: canceledSubscription.cancel_at_period_end,
        canceledAt: canceledSubscription.canceled_at
          ? new Date(canceledSubscription.canceled_at * 1000)
          : null,
      },
    })
  } catch (error: any) {
    console.error('Error al cancelar suscripción:', error)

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

