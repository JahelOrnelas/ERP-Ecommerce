import { NextRequest, NextResponse } from 'next/server';
import { getCustomerFromRequest } from '@/lib/auth/catalog-session';
import { prisma } from '@/lib/prisma';

/**
 * POST /api/catalog/customer/orders/[id]/cancel
 * Permite a un cliente cancelar su propio pedido
 * Validaciones:
 * - El pedido debe pertenecer al cliente
 * - El pedido debe estar en estado PENDING o CONFIRMED
 * - No deben haber pasado más de 5 días desde la creación
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const customer = await getCustomerFromRequest(request);

    if (!customer) {
      return NextResponse.json(
        { success: false, error: 'No autenticado' },
        { status: 401 }
      );
    }

    // Obtener el pedido y verificar que pertenece al cliente
    const order = await prisma.order.findFirst({
      where: {
        id,
        customerId: customer.id,
      },
      include: {
        orderItems: true,
        sale: {
          select: {
            id: true,
            status: true,
          },
        },
        onlinePayment: {
          select: {
            id: true,
            paymentStatus: true,
            refundStatus: true,
            stripePaymentIntentId: true,
          },
        },
        orderPayment: {
          select: {
            id: true,
            status: true,
          },
        },
      },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: 'Pedido no encontrado' },
        { status: 404 }
      );
    }

    // Validar que el pedido no esté entregado
    if (order.status === 'DELIVERED') {
      return NextResponse.json(
        { success: false, error: 'No se puede cancelar un pedido ya entregado' },
        { status: 400 }
      );
    }

    // Validar que el pedido no esté ya cancelado
    if (order.status === 'CANCELLED') {
      return NextResponse.json(
        { success: false, error: 'Este pedido ya está cancelado' },
        { status: 400 }
      );
    }

    // Validar que el pedido esté en estado PENDING o CONFIRMED
    if (order.status !== 'PENDING' && order.status !== 'CONFIRMED') {
      return NextResponse.json(
        { success: false, error: 'Solo se pueden cancelar pedidos pendientes o confirmados' },
        { status: 400 }
      );
    }

    // Validar que no hayan pasado más de 5 días desde la creación
    const createdAt = new Date(order.createdAt);
    const now = new Date();
    const daysDiff = Math.floor((now.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24));

    if (daysDiff > 5) {
      return NextResponse.json(
        { success: false, error: 'No se puede cancelar un pedido después de 5 días de su creación' },
        { status: 400 }
      );
    }

    // Obtener configuración del catálogo para determinar sucursal de stock si es orden ONLINE
    let stockBranchId: string | undefined;
    if (order.source === 'ONLINE') {
      const catalog = await prisma.onlineCatalog.findUnique({
        where: { tenantId: order.tenantId },
        include: {
          stockBranch: {
            select: { id: true }
          }
        }
      });
      stockBranchId = catalog?.stockBranchId || catalog?.stockBranch?.id || undefined;
      
      if (!stockBranchId) {
        const { getDefaultBranch } = await import('@/lib/auth/branch-context');
        const defaultBranch = await getDefaultBranch(order.tenantId);
        stockBranchId = defaultBranch?.id;
      }
    }

    // Cambiar estado a CANCELLED en transacción
    const cancelledOrder = await prisma.$transaction(async (tx) => {
      const now = new Date();
      const cancelled = await tx.order.update({
        where: { id },
        data: { 
          status: 'CANCELLED',
          cancelledAt: now, // Establecer fecha de cancelación
        },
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
          customer: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
            },
          },
          branch: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
        },
      });

      // Cancelar la venta relacionada si existe y no está ya cancelada
      if (order.saleId && order.sale && order.sale.status !== 'CANCELED') {
        await tx.sale.update({
          where: { id: order.saleId },
          data: { status: 'CANCELED' },
        });
      }

      // Cancelar el OrderPayment si existe y no está ya cancelado
      if (order.orderPayment && order.orderPayment.status !== 'CANCELLED') {
        await tx.orderPayment.update({
          where: { id: order.orderPayment.id },
          data: { status: 'CANCELLED' },
        });
      }

      // Si es una orden ONLINE, liberar apartados (sin descontar stock)
      if (order.source === 'ONLINE' && stockBranchId) {
        for (const item of order.orderItems) {
          const productStock = await tx.productStock.findUnique({
            where: {
              tenantId_productId_branchId: {
                tenantId: order.tenantId,
                productId: item.productId,
                branchId: stockBranchId,
              },
            },
          });

          if (productStock) {
            const currentApartado = Number(productStock.apartado) || 0;
            const itemQty = Number(item.qty);

            // Solo decrementar apartado (no descontar stock porque se canceló)
            const newApartado = Math.max(0, currentApartado - itemQty);

            await tx.productStock.update({
              where: { id: productStock.id },
              data: {
                apartado: newApartado,
              },
            });
          }
        }
      }

      // Crear registro de auditoría para cancelación
      const { createOrderAuditLog } = await import('@/lib/audit/order-audit');
      await createOrderAuditLog({
        tenantId: order.tenantId,
        orderId: id,
        action: 'CANCELAR_PEDIDO',
        oldData: order,
        newData: cancelled,
        notes: 'Pedido cancelado por el cliente',
      });

      return cancelled;
    });

    // Procesar reembolso en Stripe si existe pago online y no está ya reembolsado
    if (order.onlinePayment && 
        order.onlinePayment.paymentStatus === 'SUCCEEDED' &&
        order.onlinePayment.refundStatus !== 'COMPLETED') {
      try {
        const { processRefund } = await import('@/lib/stripe/connect');
        const refundResult = await processRefund({
          onlinePaymentId: order.onlinePayment.id,
          reason: 'Pedido cancelado por el cliente',
        });

        if (!refundResult.success) {
          console.error(`Error al procesar reembolso del pedido ${id}:`, refundResult.error);
          // No fallamos la cancelación del pedido si el reembolso falla
          // El error se registra pero el pedido se marca como cancelado
        }
      } catch (refundError) {
        console.error(`Error al procesar reembolso del pedido ${id}:`, refundError);
        // No fallamos la cancelación del pedido si el reembolso falla
      }
    }

    return NextResponse.json({
      success: true,
      order: cancelledOrder,
    });
  } catch (error) {
    console.error('Error al cancelar pedido:', error);
    return NextResponse.json(
      { success: false, error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

