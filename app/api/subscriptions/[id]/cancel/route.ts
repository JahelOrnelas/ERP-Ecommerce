import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSessionFromRequest } from '@/lib/auth/session'
import { cancelStripeSubscription } from '@/lib/stripe/subscriptions'
import { z } from 'zod'

const cancelSubscriptionSchema = z.object({
  cancelAtPeriodEnd: z.boolean().optional().default(false),
})

// POST /api/subscriptions/[id]/cancel - Cancelar suscripción
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request)
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    if (session.scope !== 'PLATFORM' || !session.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }

    const { id } = await params
    const body = await request.json()
    const { cancelAtPeriodEnd } = cancelSubscriptionSchema.parse(body)

    // Obtener la suscripción
    const subscription = await prisma.subscription.findUnique({
      where: { id },
      include: {
        tenant: {
          select: {
            ownerUserId: true,
          },
        },
      },
    })

    if (!subscription) {
      return NextResponse.json(
        { error: 'Suscripción no encontrada' },
        { status: 404 }
      )
    }

    // Verificar que la suscripción pertenece al usuario
    if (subscription.tenant.ownerUserId !== session.user.id) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }

    if (!subscription.stripeSubscriptionId) {
      return NextResponse.json(
        { error: 'La suscripción no tiene un ID de Stripe asociado' },
        { status: 400 }
      )
    }

    // Cancelar en Stripe
    const stripeSubscription = await cancelStripeSubscription(
      subscription.stripeSubscriptionId,
      cancelAtPeriodEnd
    )

    // Actualizar en BD
    const updatedSubscription = await prisma.subscription.update({
      where: { id },
      data: {
        status: cancelAtPeriodEnd ? 'ACTIVE' : 'CANCELED',
        cancelAtPeriodEnd: cancelAtPeriodEnd,
        endDate: cancelAtPeriodEnd
          ? new Date(stripeSubscription.current_period_end * 1000)
          : new Date(),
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

    return NextResponse.json({
      subscription: updatedSubscription,
      message: cancelAtPeriodEnd
        ? 'Suscripción cancelada al final del período'
        : 'Suscripción cancelada exitosamente',
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Datos inválidos', details: error.errors },
        { status: 400 }
      )
    }

    console.error('Error al cancelar suscripción:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

