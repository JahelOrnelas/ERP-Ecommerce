import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, getSessionFromRequest } from '@/lib/auth/session';
import { releaseAndDeductStock, releaseStock } from '@/lib/products/stock-management';

// PATCH /api/orders/[id]/status - Actualizar status del pedido
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const { status, notes } = body;

    if (!status) {
      return NextResponse.json(
        { error: 'El campo status es requerido' },
        { status: 400 }
      );
    }

    // Validar que el status sea válido
    const validStatuses = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'DELIVERED', 'CANCELLED'];
    if (!validStatuses.includes(status)) {
      return NextResponse.json(
        { error: `Status inválido. Debe ser uno de: ${validStatuses.join(', ')}` },
        { status: 400 }
      );
    }

    // Obtener el pedido actual
    const order = await prisma.order.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
      include: {
        orderItems: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        branch: true,
      },
    });

    if (!order) {
      return NextResponse.json(
        { error: 'Pedido no encontrado' },
        { status: 404 }
      );
    }

    const oldStatus = order.status;

    // Actualizar pedido y gestionar stock en una transacción
    const updatedOrder = await prisma.$transaction(async (tx) => {
      // Actualizar el status del pedido
      const updated = await tx.order.update({
        where: { id },
        data: { status },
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
          sale: {
            select: {
              id: true,
              total: true,
              status: true,
            },
          },
          orderPayment: true,
        },
      });

      // Gestionar stock según el cambio de status
      // Solo para pedidos ONLINE que tienen stock apartado
      if (order.source === 'ONLINE' && order.branchId) {
        const stockItems = order.orderItems.map(item => ({
          productId: item.productId,
          qty: Number(item.qty),
        }));

        // Si el pedido se marca como DELIVERED, liberar apartado y descontar stock
        if (status === 'DELIVERED' && oldStatus !== 'DELIVERED') {
          await releaseAndDeductStock(tenant.id, order.branchId, stockItems);
        }

        // Si el pedido se cancela, solo liberar apartado sin descontar stock
        if (status === 'CANCELLED' && oldStatus !== 'CANCELLED') {
          await releaseStock(tenant.id, order.branchId, stockItems);
        }
      }

      // Crear registro de auditoría
      await tx.auditLog.create({
        data: {
          tenantId: tenant.id,
          actorTenantUserId: session.tenantUserId || null,
          entity: 'Order',
          entityId: order.id,
          action: 'ACTUALIZAR_STATUS',
          meta: {
            orderNumber: order.orderNumber,
            oldStatus,
            newStatus: status,
            notes: notes || null,
            stockAction: 
              status === 'DELIVERED' ? 'released_and_deducted' :
              status === 'CANCELLED' ? 'released' :
              'none',
          },
        },
      });

      return updated;
    });

    return NextResponse.json({
      success: true,
      order: updatedOrder,
    });
  } catch (error) {
    console.error('Error al actualizar status del pedido:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

