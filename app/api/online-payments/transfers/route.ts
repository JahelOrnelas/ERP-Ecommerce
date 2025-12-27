import { NextRequest, NextResponse } from 'next/server'
import { getSessionFromRequest } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'
import { getRetentionDays } from '@/lib/stripe/connect'

/**
 * GET /api/online-payments/transfers
 * Obtiene las dispersiones pendientes (solo superadmins)
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req)
    
    if (!session || session.scope !== 'PLATFORM') {
      return NextResponse.json(
        { error: 'No autorizado' },
        { status: 403 }
      )
    }
    
    const user = await prisma.user.findUnique({
      where: { id: session.userId! },
    })
    
    if (!user?.isSuperAdmin) {
      return NextResponse.json(
        { error: 'Solo los superadmins pueden ver las dispersiones' },
        { status: 403 }
      )
    }
    
    const retentionDays = await getRetentionDays()
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays)
    
    // Pagos listos para dispersión
    const readyForTransfer = await prisma.onlinePayment.findMany({
      where: {
        paymentStatus: 'SUCCEEDED',
        transferStatus: 'PENDING',
        paidAt: { lte: cutoffDate },
      },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
            stripeConnectAccount: {
              select: {
                stripeAccountId: true,
                chargesEnabled: true,
              },
            },
          },
        },
        order: {
          select: {
            orderNumber: true,
          },
        },
      },
      orderBy: { paidAt: 'asc' },
    })
    
    // Pagos pendientes (aún en retención)
    const inRetention = await prisma.onlinePayment.findMany({
      where: {
        paymentStatus: 'SUCCEEDED',
        transferStatus: 'PENDING',
        paidAt: { gt: cutoffDate },
      },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
        order: {
          select: {
            orderNumber: true,
          },
        },
      },
      orderBy: { paidAt: 'asc' },
    })
    
    // Últimas dispersiones completadas
    const recentTransfers = await prisma.onlinePayment.findMany({
      where: {
        transferStatus: 'COMPLETED',
      },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
        order: {
          select: {
            orderNumber: true,
          },
        },
      },
      orderBy: { transferredAt: 'desc' },
      take: 20,
    })
    
    // Totales
    const totals = await prisma.onlinePayment.groupBy({
      by: ['transferStatus'],
      where: {
        paymentStatus: 'SUCCEEDED',
      },
      _sum: {
        amountToTransfer: true,
      },
      _count: true,
    })
    
    return NextResponse.json({
      readyForTransfer,
      inRetention,
      recentTransfers,
      retentionDays,
      totals: totals.reduce((acc, t) => {
        acc[t.transferStatus] = {
          count: t._count,
          amount: Number(t._sum.amountToTransfer || 0),
        }
        return acc
      }, {} as Record<string, { count: number; amount: number }>),
    })
  } catch (error) {
    console.error('Error obteniendo dispersiones:', error)
    return NextResponse.json(
      { error: 'Error al obtener las dispersiones' },
      { status: 500 }
    )
  }
}

