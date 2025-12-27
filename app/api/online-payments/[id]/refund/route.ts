import { NextRequest, NextResponse } from 'next/server'
import { getTenantFromRequest } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'
import { processRefund } from '@/lib/stripe/connect'

/**
 * POST /api/online-payments/[id]/refund
 * Solicita un reembolso para un pago online
 */
export async function POST(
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
    const body = await req.json()
    const { reason } = body
    
    // Verificar que el pago existe y pertenece al tenant
    const payment = await prisma.onlinePayment.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
    })
    
    if (!payment) {
      return NextResponse.json(
        { error: 'Pago no encontrado' },
        { status: 404 }
      )
    }
    
    if (payment.paymentStatus !== 'SUCCEEDED') {
      return NextResponse.json(
        { error: 'Solo se pueden reembolsar pagos exitosos' },
        { status: 400 }
      )
    }
    
    if (payment.refundStatus === 'COMPLETED') {
      return NextResponse.json(
        { error: 'Este pago ya fue reembolsado' },
        { status: 400 }
      )
    }
    
    // Procesar el reembolso
    const result = await processRefund({
      onlinePaymentId: id,
      reason,
    })
    
    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Error al procesar el reembolso' },
        { status: 400 }
      )
    }
    
    // Actualizar estado de la orden (solo si existe)
    if (payment.orderId) {
      await prisma.order.update({
        where: { id: payment.orderId },
        data: { status: 'CANCELLED' },
      })
    }
    
    // Actualizar OrderPayment si existe
    if (payment.orderPaymentId) {
      await prisma.orderPayment.update({
        where: { id: payment.orderPaymentId },
        data: { status: 'REFUNDED' },
      })
    }
    
    return NextResponse.json({
      success: true,
      refundId: result.refundId,
      refundAmount: Number(payment.productTotal),
    })
  } catch (error) {
    console.error('Error procesando reembolso:', error)
    const message = error instanceof Error ? error.message : 'Error al procesar el reembolso'
    return NextResponse.json(
      { error: message },
      { status: 500 }
    )
  }
}

