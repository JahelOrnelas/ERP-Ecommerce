import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { createPaymentIntent, hasOnlinePaymentsEnabled, calculateFees } from '@/lib/stripe/connect'

/**
 * POST /api/online-payments/create-intent
 * Crea un PaymentIntent para un pedido del catálogo online
 * 
 * Puede ser llamado desde el contexto del catálogo (sin autenticación de tenant)
 * pero requiere el subdomain para identificar al tenant
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { subdomain, orderId, orderData, subtotal, tax, shippingCost, customerEmail, customerName } = body
    
    // Validar campos requeridos
    if (!subdomain) {
      return NextResponse.json(
        { error: 'El subdomain es requerido' },
        { status: 400 }
      )
    }
    
    // Debe tener orderId O orderData, pero no ambos
    if (!orderId && !orderData) {
      return NextResponse.json(
        { error: 'Se requiere orderId o orderData' },
        { status: 400 }
      )
    }
    
    if (orderId && orderData) {
      return NextResponse.json(
        { error: 'No se puede proporcionar orderId y orderData al mismo tiempo' },
        { status: 400 }
      )
    }
    
    if (subtotal === undefined || tax === undefined) {
      return NextResponse.json(
        { error: 'subtotal y tax son requeridos' },
        { status: 400 }
      )
    }
    
    // Obtener el tenant por subdomain
    const catalog = await prisma.onlineCatalog.findUnique({
      where: { subdomain },
      include: {
        tenant: true,
      },
    })
    
    if (!catalog || !catalog.tenant) {
      return NextResponse.json(
        { error: 'Catálogo no encontrado' },
        { status: 404 }
      )
    }
    
    const tenantId = catalog.tenant.id
    
    // Verificar que el tenant tiene pagos habilitados
    const hasPayments = await hasOnlinePaymentsEnabled(tenantId)
    
    if (!hasPayments) {
      return NextResponse.json(
        { error: 'Los pagos online no están habilitados para este comercio' },
        { status: 400 }
      )
    }
    
    // Si se proporciona orderId, verificar que existe y no tiene pago exitoso
    if (orderId) {
      const existingPaymentIntent = await prisma.onlinePayment.findFirst({
        where: { orderId },
      })

      if (existingPaymentIntent) {
        return NextResponse.json(
          { error: 'Esta orden ya tiene un intento de pago asociado.' },
          { status: 400 }
        )
      }

      const order = await prisma.order.findFirst({
        where: {
          id: orderId,
          tenantId,
        },
        include: {
          orderPayment: true,
        },
      })
      
      if (!order) {
        return NextResponse.json(
          { error: 'Orden no encontrada' },
          { status: 404 }
        )
      }
      
      if (order.orderPayment && order.orderPayment.status === 'SUCCEEDED') {
        return NextResponse.json(
          { error: 'Esta orden ya tiene un pago exitoso' },
          { status: 400 }
        )
      }
      
      if (order.status !== 'PENDING') {
        return NextResponse.json(
          { error: `No se puede procesar el pago. La orden está en estado: ${order.status}` },
          { status: 400 }
        )
      }
    }
    
    // Crear el PaymentIntent (sin crear el pedido todavía)
    // Si no hay orderId, usamos un placeholder temporal que se reemplazará cuando se cree el pedido
    const tempOrderId = orderId || 'pending'
    
    const result = await createPaymentIntent({
      tenantId,
      orderId: tempOrderId,
      subtotal: parseFloat(subtotal),
      tax: parseFloat(tax),
      shippingCost: shippingCost ? parseFloat(shippingCost) : 0,
      customerEmail,
      customerName,
    })
    
    return NextResponse.json({
      clientSecret: result.clientSecret,
      paymentIntentId: result.paymentIntentId,
      fees: result.fees,
      totalAmount: result.totalAmount,
    })
  } catch (error) {
    console.error('Error creando PaymentIntent:', error)
    const message = error instanceof Error ? error.message : 'Error al crear el pago'
    return NextResponse.json(
      { error: message },
      { status: 500 }
    )
  }
}

/**
 * GET /api/online-payments/create-intent
 * Calcula los fees para un monto dado (preview)
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const subtotal = parseFloat(searchParams.get('subtotal') || '0')
    const tax = parseFloat(searchParams.get('tax') || '0')
    const shippingCost = parseFloat(searchParams.get('shippingCost') || '0')
    
    const productTotal = subtotal + tax
    const fees = await calculateFees(productTotal)
    
    return NextResponse.json({
      subtotal,
      tax,
      productTotal,
      shippingCost,
      ...fees,
      grandTotal: fees.amountToCharge + shippingCost,
    })
  } catch (error) {
    console.error('Error calculando fees:', error)
    return NextResponse.json(
      { error: 'Error al calcular los cargos' },
      { status: 500 }
    )
  }
}

