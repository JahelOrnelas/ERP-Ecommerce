import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { stripe } from '@/lib/stripe/client'
import { getNextFolio } from '@/lib/folio/folio-service'

/**
 * POST /api/online-payments/recover
 * Recupera un pago exitoso que no tiene pedido asociado
 * 
 * Busca pagos exitosos sin pedido y crea el pedido usando los datos guardados
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { paymentIntentId, onlinePaymentId } = body
    
    if (!paymentIntentId && !onlinePaymentId) {
      return NextResponse.json(
        { error: 'Se requiere paymentIntentId o onlinePaymentId' },
        { status: 400 }
      )
    }
    
    // Buscar el pago
    const onlinePayment = onlinePaymentId
      ? await prisma.onlinePayment.findUnique({
          where: { id: onlinePaymentId },
          include: {
            tenant: {
              include: {
                onlineCatalog: {
                  include: {
                    stockBranch: {
                      select: { id: true }
                    }
                  }
                }
              }
            }
          }
        })
      : await prisma.onlinePayment.findUnique({
          where: { stripePaymentIntentId: paymentIntentId },
          include: {
            tenant: {
              include: {
                onlineCatalog: {
                  include: {
                    stockBranch: {
                      select: { id: true }
                    }
                  }
                }
              }
            }
          }
        })
    
    if (!onlinePayment) {
      return NextResponse.json(
        { error: 'Pago no encontrado' },
        { status: 404 }
      )
    }
    
    // Verificar que el pago fue exitoso
    if (onlinePayment.paymentStatus !== 'SUCCEEDED') {
      return NextResponse.json(
        { error: `El pago no fue exitoso (estado: ${onlinePayment.paymentStatus})` },
        { status: 400 }
      )
    }
    
    // Verificar que no tiene pedido
    if (onlinePayment.orderId) {
      const existingOrder = await prisma.order.findUnique({
        where: { id: onlinePayment.orderId },
        select: { orderNumber: true },
      })
      
      return NextResponse.json({
        success: true,
        message: 'El pago ya tiene un pedido asociado',
        orderNumber: existingOrder?.orderNumber || 'N/A',
        orderId: onlinePayment.orderId,
      })
    }
    
    // Verificar que tiene orderDataJson
    if (!onlinePayment.orderDataJson) {
      return NextResponse.json(
        { error: 'No se encontraron datos del pedido para recuperar' },
        { status: 400 }
      )
    }
    
    const orderData = onlinePayment.orderDataJson as any
    const tenantId = onlinePayment.tenantId
    
    // Obtener la sucursal
    const catalog = onlinePayment.tenant.onlineCatalog?.[0]
    let stockBranchId = catalog?.stockBranchId || catalog?.stockBranch?.id
    
    if (!stockBranchId) {
      const { getDefaultBranch } = await import('@/lib/auth/branch-context')
      const defaultBranch = await getDefaultBranch(tenantId)
      stockBranchId = defaultBranch?.id
    }
    
    if (!stockBranchId) {
      return NextResponse.json(
        { error: 'No se pudo determinar la sucursal para el pedido' },
        { status: 400 }
      )
    }
    
    // Generar folio para el pedido
    const { serie, folio, fullFolio } = await getNextFolio(
      tenantId,
      stockBranchId,
      'ORDERS'
    )
    const nextOrderNumber = fullFolio
    
    // Calcular totales
    const subtotal = orderData.items.reduce((sum: number, item: any) => sum + (item.price * item.qty), 0)
    const tax = subtotal * 0.16
    const total = subtotal + tax
    
    // Crear el pedido
    const now = new Date()
    const order = await prisma.order.create({
      data: {
        tenantId,
        orderNumber: nextOrderNumber,
        serie,
        folio,
        source: 'ONLINE',
        status: 'CONFIRMED', // Directamente CONFIRMED porque el pago ya fue exitoso
        confirmedAt: now,
        customerName: orderData.customerName,
        customerEmail: orderData.customerEmail,
        customerPhone: orderData.customerPhone,
        customerAddress: orderData.customerAddress,
        customerId: orderData.customerId,
        notes: orderData.notes,
        branchId: stockBranchId,
        subtotal,
        tax,
        total,
        shippingFirstName: orderData.shippingAddress?.firstName,
        shippingLastName: orderData.shippingAddress?.lastName,
        shippingPhone: orderData.shippingAddress?.phone,
        shippingStreet: orderData.shippingAddress?.street,
        shippingNumberExterior: orderData.shippingAddress?.numberExterior,
        shippingNumberInterior: orderData.shippingAddress?.numberInterior,
        shippingColony: orderData.shippingAddress?.colony,
        shippingCity: orderData.shippingAddress?.city,
        shippingState: orderData.shippingAddress?.state,
        shippingPostalCode: orderData.shippingAddress?.postalCode,
        shippingReferences: orderData.shippingAddress?.references,
      },
    })
    
    // Crear registro de auditoría
    const { createOrderAuditLog } = await import('@/lib/audit/order-audit')
    await createOrderAuditLog({
      tenantId,
      orderId: order.id,
      action: 'CREAR_PEDIDO',
      newData: order,
      notes: 'Pedido recuperado automáticamente desde pago exitoso sin pedido',
    })
    
    // Crear los items del pedido e incrementar apartados
    await Promise.all(
      orderData.items.map(async (item: any) => {
        await prisma.orderItem.create({
          data: {
            tenantId,
            orderId: order.id,
            productId: item.productId,
            qty: item.qty,
            price: item.price,
            total: item.price * item.qty,
          },
        })

        // Incrementar apartado
        const productStock = await prisma.productStock.findUnique({
          where: {
            tenantId_productId_branchId: {
              tenantId,
              productId: item.productId,
              branchId: stockBranchId,
            },
          },
        })

        if (productStock) {
          await prisma.productStock.update({
            where: { id: productStock.id },
            data: {
              apartado: {
                increment: item.qty,
              },
            },
          })
        }
      })
    )
    
    // Actualizar el pago con el orderId
    await prisma.onlinePayment.update({
      where: { id: onlinePayment.id },
      data: { orderId: order.id },
    })
    
    // Actualizar el PaymentIntent con el orderId
    await stripe.paymentIntents.update(onlinePayment.stripePaymentIntentId, {
      metadata: {
        orderId: order.id,
      },
    })
    
    // Crear la venta
    const { serie: saleSerie, folio: saleFolio } = await getNextFolio(
      tenantId,
      stockBranchId,
      'SALES'
    )

    const orderItems = await prisma.orderItem.findMany({
      where: { orderId: order.id },
    })

    const sale = await prisma.sale.create({
      data: {
        tenantId,
        branchId: stockBranchId,
        customerId: order.customerId!,
        serie: saleSerie,
        folio: saleFolio,
        status: 'CLOSED',
        subtotal,
        tax,
        discount: 0,
        total,
      },
    })

    // Crear items de la venta
    await Promise.all(
      orderItems.map((item) =>
        prisma.saleItem.create({
          data: {
            tenantId,
            saleId: sale.id,
            productId: item.productId,
            qty: item.qty,
            price: item.price,
            total: item.total,
          },
        })
      )
    )

    // Vincular orden con venta
    await prisma.order.update({
      where: { id: order.id },
      data: { saleId: sale.id },
    })

    // Crear OrderPayment
    const orderPayment = await prisma.orderPayment.create({
      data: {
        tenantId,
        orderId: order.id,
        customerId: order.customerId!,
        saleId: sale.id,
        amount: onlinePayment.amountCharged,
        currency: onlinePayment.currency,
        status: 'SUCCEEDED',
        paymentMethod: 'CARD',
        stripePaymentIntentId: onlinePayment.stripePaymentIntentId,
        stripeChargeId: onlinePayment.stripeChargeId,
        paidAt: onlinePayment.paidAt,
      },
    })

    // Vincular OrderPayment con OnlinePayment
    await prisma.onlinePayment.update({
      where: { id: onlinePayment.id },
      data: { orderPaymentId: orderPayment.id },
    })
    
    return NextResponse.json({
      success: true,
      message: 'Pedido recuperado exitosamente',
      onlinePaymentId: onlinePayment.id,
      orderPaymentId: orderPayment.id,
      orderId: order.id,
      orderNumber: order.orderNumber,
    })
  } catch (error) {
    console.error('Error recuperando pago:', error)
    const message = error instanceof Error ? error.message : 'Error al recuperar el pago'
    return NextResponse.json(
      { error: message },
      { status: 500 }
    )
  }
}

/**
 * GET /api/online-payments/recover
 * Lista pagos exitosos sin pedido asociado
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get('tenantId')
    
    if (!tenantId) {
      return NextResponse.json(
        { error: 'tenantId es requerido' },
        { status: 400 }
      )
    }
    
    // Buscar pagos exitosos sin pedido
    const paymentsWithoutOrder = await prisma.onlinePayment.findMany({
      where: {
        tenantId,
        paymentStatus: 'SUCCEEDED',
        orderId: null,
      },
      select: {
        id: true,
        stripePaymentIntentId: true,
        amountCharged: true,
        paidAt: true,
        createdAt: true,
        orderDataJson: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    })
    
    return NextResponse.json({
      success: true,
      count: paymentsWithoutOrder.length,
      payments: paymentsWithoutOrder,
    })
  } catch (error) {
    console.error('Error listando pagos sin pedido:', error)
    return NextResponse.json(
      { error: 'Error al listar pagos sin pedido' },
      { status: 500 }
    )
  }
}

