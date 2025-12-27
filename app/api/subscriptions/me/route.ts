import { NextRequest, NextResponse } from 'next/server'
import { getSessionFromRequest } from '@/lib/auth/session'
import { getTenantSubscriptionStatus } from '@/lib/subscription/trial'
import { prisma } from '@/lib/prisma'

// GET /api/subscriptions/me - Obtener información de suscripción del tenant actual
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request)
    
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    // Obtener el tenantId según el scope
    let tenantId: string | null = null

    if (session.scope === 'PLATFORM') {
      // Para usuarios PLATFORM, obtener el tenant del owner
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
      // Para usuarios TENANT, obtener el tenant del tenantUser
      if (!session.tenantUserId || !session.tenantUser) {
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
        { error: 'No se encontró un tenant asociado' },
        { status: 400 }
      )
    }

    // Obtener el estado completo de suscripción y trial
    const status = await getTenantSubscriptionStatus(tenantId)

    // Si hay suscripción activa, obtener los límites del plan
    let planLimits = null
    if (status.subscription.hasActiveSubscription && status.subscription.planId) {
      const plan = await prisma.plan.findUnique({
        where: { id: status.subscription.planId },
        include: {
          limitValues: {
            include: {
              limit: true,
            },
          },
        },
      })

      if (plan) {
        // Agrupar límites por categoría
        const limitsByCategory = plan.limitValues.reduce((acc: any, limitValue) => {
          const category = limitValue.limit.category
          if (!acc[category]) {
            acc[category] = []
          }
          acc[category].push({
            code: limitValue.limit.code,
            name: limitValue.limit.name,
            description: limitValue.limit.description,
            type: limitValue.limit.type,
            value: limitValue.value,
            metadata: limitValue.limit.metadata,
          })
          return acc
        }, {})

        planLimits = limitsByCategory
      }
    }

    return NextResponse.json({
      trial: {
        isActive: status.trial.isInTrial,
        endsAt: status.trial.trialEndsAt,
        daysRemaining: status.trial.daysRemaining,
        hasExpired: status.trial.hasExpired,
      },
      subscription: status.subscription,
      hasStripeCustomerId: status.hasStripeCustomerId,
      hasUnlimitedAccess: status.hasUnlimitedAccess,
      planLimits,
    })
  } catch (error) {
    console.error('Error al obtener estado de suscripción:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

