import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSessionFromRequest } from '@/lib/auth/session'
import { getStripeSubscription } from '@/lib/stripe/subscriptions'

// GET /api/admin/subscriptions/[id] - Ver detalles completos de suscripción
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request)
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    if (session.scope !== 'PLATFORM' || !session.user?.isSuperAdmin) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }

    const { id } = await params

    const subscription = await prisma.subscription.findUnique({
      where: { id },
      include: {
        plan: {
          select: {
            id: true,
            code: true,
            name: true,
            price: true,
            billingCycle: true,
            features: true,
            stripeProductId: true,
            stripePriceId: true,
          },
        },
        tenant: {
          select: {
            id: true,
            name: true,
            status: true,
            owner: {
              select: {
                id: true,
                email: true,
                displayName: true,
                stripeCustomerId: true,
              },
            },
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

    // Obtener información actualizada de Stripe si existe
    let stripeData = null
    if (subscription.stripeSubscriptionId) {
      try {
        const stripeSubscription = await getStripeSubscription(
          subscription.stripeSubscriptionId
        )
        stripeData = {
          id: stripeSubscription.id,
          status: stripeSubscription.status,
          currentPeriodStart: new Date(
            stripeSubscription.current_period_start * 1000
          ),
          currentPeriodEnd: new Date(stripeSubscription.current_period_end * 1000),
          cancelAtPeriodEnd: stripeSubscription.cancel_at_period_end,
          canceledAt: stripeSubscription.canceled_at
            ? new Date(stripeSubscription.canceled_at * 1000)
            : null,
          created: new Date(stripeSubscription.created * 1000),
        }
      } catch (error) {
        console.error('Error al obtener datos de Stripe:', error)
      }
    }

    return NextResponse.json({
      subscription: {
        ...subscription,
        stripeData,
      },
    })
  } catch (error) {
    console.error('Error al obtener suscripción:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

