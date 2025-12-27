import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, getSessionFromRequest } from '@/lib/auth/session';
import { getUserAllowedBranches } from '@/lib/auth/branch-context';
import { createOrderAuditLog, determineOrderAction } from '@/lib/audit/order-audit';

// GET /api/orders/[id] - Obtener pedido específico
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Obtener pedido con validación de sucursal
    const order = await prisma.order.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: 'Pedido no encontrado' },
        { status: 404 }
      );
    }

    // Validar acceso a la sucursal del pedido
    if (order.branchId) {
      const allowedBranches = await getUserAllowedBranches(session, tenant.id);
      const allowedBranchIds = allowedBranches.map(b => b.id);
      
      if (allowedBranchIds.length > 0 && !allowedBranchIds.includes(order.branchId)) {
        return NextResponse.json(
          { success: false, error: 'No tienes acceso a este pedido' },
          { status: 403 }
        );
      }
    }

    // Obtener pedido completo con relaciones
    const orderWithRelations = await prisma.order.findUnique({
      where: { id: order.id },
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
        orderPayment: {
          select: {
            id: true,
            amount: true,
            currency: true,
            status: true,
            paymentMethod: true,
            paidAt: true,
            stripePaymentIntentId: true,
            stripeChargeId: true,
            createdAt: true,
            updatedAt: true,
          },
        },
        sale: {
          select: {
            id: true,
            total: true,
            status: true,
          },
        },
        shipments: {
          include: {
            box: {
              select: {
                id: true,
                name: true,
              },
            },
          },
          orderBy: {
            createdAt: 'asc',
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      order: orderWithRelations,
    });
  } catch (error) {
    console.error('Error al obtener pedido:', error);
    return NextResponse.json(
      { success: false, error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// PUT /api/orders/[id] - Actualizar pedido (principalmente estado)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const body = await request.json();
    const { status, notes, branchId } = body;

    // Validar que el pedido existe y pertenece al tenant
    const existingOrder = await prisma.order.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
    });

    if (!existingOrder) {
      return NextResponse.json(
        { success: false, error: 'Pedido no encontrado' },
        { status: 404 }
      );
    }

    // Bloquear cambio manual de estado si el pedido tiene envío de EnvioClick
    if (status && existingOrder.hasEnvioClickShipment) {
      return NextResponse.json(
        {
          success: false,
          error: 'No se puede cambiar el estado manualmente de pedidos con envío de EnvioClick. El estado se actualiza automáticamente vía webhook.',
        },
        { status: 400 }
      );
    }

    // Validar estado si se proporciona
    const validStatuses = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'DELIVERED', 'CANCELLED'];
    if (status && !validStatuses.includes(status)) {
      return NextResponse.json(
        { success: false, error: 'Estado de pedido inválido' },
        { status: 400 }
      );
    }

    // Preparar datos nuevos para comparación
    const newData = {
      ...existingOrder,
      ...(status && { status }),
      ...(notes !== undefined && { notes }),
      ...(branchId !== undefined && { branchId }),
    };

    // Obtener items del pedido antes de actualizar (necesario para liberar apartados)
    const orderWithItems = await prisma.order.findUnique({
      where: { id },
      include: {
        orderItems: true,
      },
    });

    // Obtener configuración del catálogo para determinar sucursal de stock si es orden ONLINE
    let stockBranchId: string | undefined;
    if (orderWithItems?.source === 'ONLINE') {
      const catalog = await prisma.onlineCatalog.findUnique({
        where: { tenantId: tenant.id },
        include: {
          stockBranch: {
            select: { id: true }
          }
        }
      });
      stockBranchId = catalog?.stockBranchId || catalog?.stockBranch?.id || undefined;
      
      if (!stockBranchId) {
        const { getDefaultBranch } = await import('@/lib/auth/branch-context');
        const defaultBranch = await getDefaultBranch(tenant.id);
        stockBranchId = defaultBranch?.id;
      }
    }

    // Actualizar pedido en transacción
    const updatedOrder = await prisma.$transaction(async (tx) => {
      // Preparar datos de actualización incluyendo fechas de estatus
      const updateData: any = {
        ...(notes !== undefined && { notes }),
        ...(branchId !== undefined && { branchId }),
      }
      
      // Si cambió el estatus, establecer la fecha correspondiente
      if (status && status !== existingOrder.status) {
        updateData.status = status
        const now = new Date()
        
        // Establecer la fecha del nuevo estatus
        switch (status) {
          case 'PENDING':
            if (!existingOrder.pendingAt) {
              updateData.pendingAt = now
            }
            break
          case 'CONFIRMED':
            if (!existingOrder.confirmedAt) {
              updateData.confirmedAt = now
            }
            break
          case 'PREPARING':
            if (!existingOrder.preparingAt) {
              updateData.preparingAt = now
            }
            break
          case 'READY':
            if (!existingOrder.readyAt) {
              updateData.readyAt = now
            }
            break
          case 'DELIVERED':
            if (!existingOrder.deliveredAt) {
              updateData.deliveredAt = now
            }
            break
          case 'CANCELLED':
            if (!existingOrder.cancelledAt) {
              updateData.cancelledAt = now
            }
            break
        }
      }
      
      const updated = await tx.order.update({
        where: { id },
        data: updateData,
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

      // Si el estado cambió y es una orden ONLINE, manejar apartados
      if (status && status !== existingOrder.status && orderWithItems?.source === 'ONLINE' && stockBranchId) {
        const oldStatus = existingOrder.status;
        const newStatus = status;

        // Si la orden cambia a DELIVERED: decrementar apartado y stock
        if (newStatus === 'DELIVERED' && oldStatus !== 'DELIVERED') {
          for (const item of orderWithItems.orderItems) {
            const productStock = await tx.productStock.findUnique({
              where: {
                tenantId_productId_branchId: {
                  tenantId: tenant.id,
                  productId: item.productId,
                  branchId: stockBranchId,
                },
              },
            });

            if (productStock) {
              const currentStock = Number(productStock.stock) || 0;
              const currentApartado = Number(productStock.apartado) || 0;
              const itemQty = Number(item.qty);

              // Decrementar apartado
              const newApartado = Math.max(0, currentApartado - itemQty);
              
              // Decrementar stock real (descuento de inventario)
              const newStock = Math.max(0, currentStock - itemQty);

              await tx.productStock.update({
                where: { id: productStock.id },
                data: {
                  apartado: newApartado,
                  stock: newStock,
                },
              });
            }
          }
        }

        // Si la orden cambia a CANCELLED desde un estado diferente: solo decrementar apartado
        if (newStatus === 'CANCELLED' && oldStatus !== 'CANCELLED' && oldStatus !== 'DELIVERED') {
          for (const item of orderWithItems.orderItems) {
            const productStock = await tx.productStock.findUnique({
              where: {
                tenantId_productId_branchId: {
                  tenantId: tenant.id,
                  productId: item.productId,
                  branchId: stockBranchId,
                },
              },
            });

            if (productStock) {
              const currentApartado = Number(productStock.apartado) || 0;
              const itemQty = Number(item.qty);

              // Solo decrementar apartado (no descontar stock)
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
      }

      // Crear registro de auditoría
      if (session.tenantUserId && (status || notes !== undefined || branchId !== undefined)) {
        const action = determineOrderAction(existingOrder, newData);
        await createOrderAuditLog({
          tenantId: tenant.id,
          orderId: id,
          actorTenantUserId: session.tenantUserId,
          action,
          oldData: existingOrder,
          newData: updated,
          notes: notes || undefined,
        });
      }

      return updated;
    });

    // Si el pedido se marcó como DELIVERED y tiene pago online, transferir fondos automáticamente
    if (status === 'DELIVERED' && existingOrder.status !== 'DELIVERED' && existingOrder.source === 'ONLINE') {
      try {
        const { transferOrderPayment } = await import('@/lib/stripe/connect');
        const transferResult = await transferOrderPayment(id);
        
        if (!transferResult.success) {
          console.error(`Error al transferir fondos del pedido ${id}:`, transferResult.error);
          // No fallamos la actualización del pedido si la transferencia falla
          // El error se registra pero el pedido se marca como entregado
        }
      } catch (transferError) {
        console.error(`Error al procesar transferencia del pedido ${id}:`, transferError);
        // No fallamos la actualización del pedido si la transferencia falla
      }
    }

    return NextResponse.json({
      success: true,
      order: updatedOrder,
    });
  } catch (error) {
    console.error('Error al actualizar pedido:', error);
    return NextResponse.json(
      { success: false, error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// DELETE /api/orders/[id] - Cancelar pedido (solo cambiar estado a CANCELLED)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Verificar que el pedido existe y pertenece al tenant
    const existingOrder = await prisma.order.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
    });

    if (!existingOrder) {
      return NextResponse.json(
        { success: false, error: 'Pedido no encontrado' },
        { status: 404 }
      );
    }

    // Solo cancelar si no está ya entregado
    if (existingOrder.status === 'DELIVERED') {
      return NextResponse.json(
        { success: false, error: 'No se puede cancelar un pedido ya entregado' },
        { status: 400 }
      );
    }

    // Obtener items del pedido, venta y pago antes de cancelar
    const orderWithItems = await prisma.order.findUnique({
      where: { id },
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

    // Obtener configuración del catálogo para determinar sucursal de stock si es orden ONLINE
    let stockBranchId: string | undefined;
    if (orderWithItems?.source === 'ONLINE') {
      const catalog = await prisma.onlineCatalog.findUnique({
        where: { tenantId: tenant.id },
        include: {
          stockBranch: {
            select: { id: true }
          }
        }
      });
      stockBranchId = catalog?.stockBranchId || catalog?.stockBranch?.id || undefined;
      
      if (!stockBranchId) {
        const { getDefaultBranch } = await import('@/lib/auth/branch-context');
        const defaultBranch = await getDefaultBranch(tenant.id);
        stockBranchId = defaultBranch?.id;
      }
    }

    // Cambiar estado a CANCELLED en transacción
    const cancelledOrder = await prisma.$transaction(async (tx) => {
      const now = new Date()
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
      if (orderWithItems?.saleId && orderWithItems.sale && orderWithItems.sale.status !== 'CANCELED') {
        await tx.sale.update({
          where: { id: orderWithItems.saleId },
          data: { status: 'CANCELED' },
        });
      }

      // Cancelar el OrderPayment si existe y no está ya cancelado
      if (orderWithItems?.orderPayment && orderWithItems.orderPayment.status !== 'CANCELLED') {
        await tx.orderPayment.update({
          where: { id: orderWithItems.orderPayment.id },
          data: { status: 'CANCELLED' },
        });
      }

      // Si es una orden ONLINE, liberar apartados (sin descontar stock)
      if (orderWithItems?.source === 'ONLINE' && stockBranchId) {
        for (const item of orderWithItems.orderItems) {
          const productStock = await tx.productStock.findUnique({
            where: {
              tenantId_productId_branchId: {
                tenantId: tenant.id,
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
      if (session.tenantUserId) {
        await createOrderAuditLog({
          tenantId: tenant.id,
          orderId: id,
          actorTenantUserId: session.tenantUserId,
          action: 'CANCELAR_PEDIDO',
          oldData: existingOrder,
          newData: cancelled,
          notes: 'Pedido cancelado',
        });
      }

      return cancelled;
    });

    // Procesar reembolso en Stripe si existe pago online y no está ya reembolsado
    if (orderWithItems?.onlinePayment && 
        orderWithItems.onlinePayment.paymentStatus === 'SUCCEEDED' &&
        orderWithItems.onlinePayment.refundStatus !== 'COMPLETED') {
      try {
        const { processRefund } = await import('@/lib/stripe/connect');
        const refundResult = await processRefund({
          onlinePaymentId: orderWithItems.onlinePayment.id,
          reason: 'Pedido cancelado',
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
