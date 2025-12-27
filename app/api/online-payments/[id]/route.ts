import { NextRequest, NextResponse } from 'next/server'
import { getTenantFromRequest } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'

/**
 * GET /api/online-payments/[id]
 * Obtiene el detalle de un pago online
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const tenant = await getTenantFromRequest(req)
    
    if (!tenant) {
      return NextResponse.json(
        { error: 'No autenticado' },
        { status: 401 }
      )
    }
    
    const { id } = await params
    
    const payment = await prisma.onlinePayment.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
      include: {
        order: {
          include: {
            orderItems: {
              include: {
                product: {
                  select: {
                    id: true,
                    name: true,
                    sku: true,
                    imageUrl: true,
                  },
                },
              },
            },
          },
        },
        orderPayment: true,
      },
    })
    
    if (!payment) {
      return NextResponse.json(
        { error: 'Pago no encontrado' },
        { status: 404 }
      )
    }
    
    return NextResponse.json({ payment })
  } catch (error) {
    console.error('Error obteniendo detalle de pago:', error)
    return NextResponse.json(
      { error: 'Error al obtener el pago' },
      { status: 500 }
    )
  }
}

