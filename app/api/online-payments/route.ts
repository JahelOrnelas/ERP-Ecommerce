import { NextRequest, NextResponse } from 'next/server'
import { getTenantFromRequest } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'

/**
 * GET /api/online-payments
 * Obtiene el historial de pagos online del tenant
 */
export async function GET(req: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(req)
    
    if (!tenant) {
      return NextResponse.json(
        { error: 'No autenticado' },
        { status: 401 }
      )
    }
    
    const { searchParams } = new URL(req.url)
    const page = parseInt(searchParams.get('page') || '1', 10)
    const limit = parseInt(searchParams.get('limit') || '20', 10)
    const status = searchParams.get('status')
    const transferStatus = searchParams.get('transferStatus')
    
    const where: any = {
      tenantId: tenant.id,
    }
    
    if (status) {
      where.paymentStatus = status
    }
    
    if (transferStatus) {
      where.transferStatus = transferStatus
    }
    
    const [payments, total] = await Promise.all([
      prisma.onlinePayment.findMany({
        where,
        include: {
          order: {
            select: {
              orderNumber: true,
              customerName: true,
              customerEmail: true,
              status: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.onlinePayment.count({ where }),
    ])
    
    // Calcular totales (excluir pagos reembolsados)
    // Incluir pagos donde refundStatus es null o no es 'COMPLETED'
    const totalsWhere: any = {
      tenantId: tenant.id,
      paymentStatus: 'SUCCEEDED',
      OR: [
        { refundStatus: null },
        { refundStatus: { not: 'COMPLETED' } },
      ],
    }
    
    const totals = await prisma.onlinePayment.aggregate({
      where: totalsWhere,
      _sum: {
        amountCharged: true,
        amountToTransfer: true,
        platformFee: true,
        stripeFee: true,
      },
    })
    
    // Calcular "Por recibir" (excluir pagos reembolsados y ya dispersados)
    const pendingTransferWhere: any = {
      tenantId: tenant.id,
      paymentStatus: 'SUCCEEDED',
      transferStatus: 'PENDING',
      OR: [
        { refundStatus: null },
        { refundStatus: { not: 'COMPLETED' } },
      ],
    }
    
    const pendingTransfer = await prisma.onlinePayment.aggregate({
      where: pendingTransferWhere,
      _sum: {
        amountToTransfer: true,
      },
    })
    
    return NextResponse.json({
      payments,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      summary: {
        totalCharged: totals._sum.amountCharged?.toNumber() || 0,
        totalToTransfer: totals._sum.amountToTransfer?.toNumber() || 0,
        totalPlatformFees: totals._sum.platformFee?.toNumber() || 0,
        totalStripeFees: totals._sum.stripeFee?.toNumber() || 0,
        pendingTransfer: pendingTransfer._sum.amountToTransfer?.toNumber() || 0,
      },
    })
  } catch (error) {
    console.error('Error obteniendo pagos online:', error)
    return NextResponse.json(
      { error: 'Error al obtener los pagos' },
      { status: 500 }
    )
  }
}

