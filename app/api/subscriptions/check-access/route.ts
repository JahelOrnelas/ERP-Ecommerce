import { NextRequest, NextResponse } from 'next/server'
import { getSessionFromRequest } from '@/lib/auth/session'
import { getTenantSubscriptionStatus } from '@/lib/subscription/trial'
import { prisma } from '@/lib/prisma'

// GET /api/subscriptions/check-access - Verificar si el usuario tiene acceso a /pos
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request)
    
    if (!session) {
      return NextResponse.json({ 
        hasAccess: false, 
        reason: 'No autorizado' 
      }, { status: 401 })
    }

    // Obtener el tenantId según el scope
    let tenantId: string | null = null

    if (session.scope === 'PLATFORM') {
      // Para usuarios PLATFORM, obtener el tenant del owner
      if (!session.userId) {
        return NextResponse.json({
          hasAccess: false,
          reason: 'No se encontró el usuario'
        }, { status: 400 })
      }

      const tenant = await prisma.tenant.findFirst({
        where: { ownerUserId: session.userId },
        select: { id: true },
      })

      tenantId = tenant?.id || null
    } else if (session.scope === 'TENANT') {
      // Para usuarios TENANT, obtener el tenant del tenantUser
      if (!session.tenantUserId || !session.tenantUser) {
        return NextResponse.json({
          hasAccess: false,
          reason: 'No se encontró el usuario tenant'
        }, { status: 400 })
      }

      tenantId = session.tenantUser.tenantId
    } else {
      return NextResponse.json({
        hasAccess: false,
        reason: 'Tipo de sesión no válido'
      }, { status: 403 })
    }
    
    if (!tenantId) {
      return NextResponse.json({
        hasAccess: false,
        reason: 'No se encontró un tenant asociado'
      }, { status: 400 })
    }

    // Verificar acceso ilimitado PRIMERO (prioridad absoluta)
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { hasUnlimitedAccess: true },
    })

    // Si tiene acceso ilimitado, otorgar acceso inmediatamente sin verificar suscripción o trial
    if (tenant?.hasUnlimitedAccess) {
      return NextResponse.json({
        hasAccess: true,
        reason: undefined,
        subscription: {
          hasActiveSubscription: false,
          status: null,
          planName: null,
        },
        trial: {
          isActive: false,
          hasExpired: false,
        },
        hasUnlimitedAccess: true,
      })
    }

    // Obtener el estado completo de suscripción y trial
    const status = await getTenantSubscriptionStatus(tenantId)

    // Verificar si tiene acceso: suscripción activa O trial activo
    const hasAccess = status.subscription.hasActiveSubscription || status.trial.isInTrial

    // Determinar la razón si no tiene acceso
    // Primero verificar si alguna vez tuvo una suscripción (incluso si no está activa)
    let reason: string | undefined
    if (!hasAccess) {
      // Buscar si hay alguna suscripción en la base de datos (activa o no)
      const anySubscription = await prisma.subscription.findFirst({
        where: {
          tenantId: tenantId,
          stripeSubscriptionId: { not: null },
        },
        orderBy: {
          createdAt: 'desc',
        },
        select: {
          status: true,
          stripeSubscriptionId: true,
        },
      })

      if (anySubscription) {
        // Tenía suscripción pero expiró o fue cancelada
        reason = anySubscription.status === 'CANCELED' 
          ? 'subscription_canceled' 
          : 'subscription_expired'
      } else {
        // No tenía suscripción, solo trial expirado
        reason = 'trial_expired'
      }
    }

    return NextResponse.json({
      hasAccess,
      reason,
      subscription: {
        hasActiveSubscription: status.subscription.hasActiveSubscription,
        status: status.subscription.status,
        planName: status.subscription.planName,
      },
      trial: {
        isActive: status.trial.isInTrial,
        hasExpired: status.trial.hasExpired,
      },
      hasUnlimitedAccess: status.hasUnlimitedAccess,
    })
  } catch (error) {
    console.error('Error al verificar acceso:', error)
    return NextResponse.json(
      { 
        hasAccess: false, 
        reason: 'Error interno del servidor' 
      },
      { status: 500 }
    )
  }
}

