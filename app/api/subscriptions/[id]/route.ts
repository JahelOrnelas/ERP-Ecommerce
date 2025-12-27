import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSessionFromRequest } from '@/lib/auth/session'
import { getStripeSubscription } from '@/lib/stripe/subscriptions'

// GET /api/subscriptions/[id] - Obtener detalles de suscripción
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request)
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const { id } = await params

    let tenantId: string | null = null

    if (session.scope === 'PLATFORM' && session.user) {
      const tenant = await prisma.tenant.findFirst({
        where: { ownerUserId: session.user.id },
        select: { id: true },
      })
      tenantId = tenant?.id || null
    } else if (session.scope === 'TENANT' && session.tenantUser) {
      tenantId = session.tenantUser.tenantId
    }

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

    // Verificar que la suscripción pertenece al tenant del usuario
    if (tenantId && subscription.tenantId !== tenantId) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }

    // Obtener información actualizada de Stripe si existe
    let stripeData = null
    if (subscription.stripeSubscriptionId) {
      try {
        const stripeSubscription = await getStripeSubscription(
          subscription.stripeSubscriptionId
        )
        stripeData = {
          status: stripeSubscription.status,
          currentPeriodStart: new Date(
            stripeSubscription.current_period_start * 1000
          ),
          currentPeriodEnd: new Date(stripeSubscription.current_period_end * 1000),
          cancelAtPeriodEnd: stripeSubscription.cancel_at_period_end,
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

