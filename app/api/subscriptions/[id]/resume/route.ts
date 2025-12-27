import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSessionFromRequest } from '@/lib/auth/session'
import { resumeStripeSubscription } from '@/lib/stripe/subscriptions'

// POST /api/subscriptions/[id]/resume - Reanudar suscripción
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

    if (!subscription.cancelAtPeriodEnd) {
      return NextResponse.json(
        { error: 'La suscripción no está programada para cancelarse' },
        { status: 400 }
      )
    }

    // Reanudar en Stripe
    const stripeSubscription = await resumeStripeSubscription(
      subscription.stripeSubscriptionId
    )

    // Actualizar en BD
    const updatedSubscription = await prisma.subscription.update({
      where: { id },
      data: {
        cancelAtPeriodEnd: false,
        endDate: new Date(stripeSubscription.current_period_end * 1000),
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
      message: 'Suscripción reanudada exitosamente',
    })
  } catch (error) {
    console.error('Error al reanudar suscripción:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

