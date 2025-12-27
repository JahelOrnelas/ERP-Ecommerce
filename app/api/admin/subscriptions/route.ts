import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSessionFromRequest } from '@/lib/auth/session'

// GET /api/admin/subscriptions - Listar todas las suscripciones (superadmin only)
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request)
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    if (session.scope !== 'PLATFORM' || !session.user?.isSuperAdmin) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const planId = searchParams.get('planId')
    const tenantId = searchParams.get('tenantId')

    const where: any = {}

    if (status && ['ACTIVE', 'PAST_DUE', 'CANCELED'].includes(status)) {
      where.status = status
    }

    if (planId) {
      where.planId = planId
    }

    if (tenantId) {
      where.tenantId = tenantId
    }

    const subscriptions = await prisma.subscription.findMany({
      where,
      include: {
        plan: {
          select: {
            id: true,
            code: true,
            name: true,
            price: true,
            billingCycle: true,
          },
        },
        tenant: {
          select: {
            id: true,
            name: true,
            owner: {
              select: {
                id: true,
                email: true,
                displayName: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    return NextResponse.json({ subscriptions })
  } catch (error) {
    console.error('Error al obtener suscripciones:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

