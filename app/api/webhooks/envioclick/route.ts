import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { WebhookPayload, mapEnvioClickStatus } from '@/lib/envioclick/types';

/**
 * Webhook de EnvioClick para recibir actualizaciones de estado de envíos
 * POST /api/webhooks/envioclick
 * 
 * Este endpoint no requiere autenticación de sesión, pero debería validar
 * la procedencia (IP whitelist o firma si EnvioClick lo soporta)
 */
export async function POST(request: NextRequest) {
  try {
    const payload: WebhookPayload = await request.json();

    console.log('[EnvioClick Webhook] Recibido:', JSON.stringify(payload, null, 2));

    // Validar payload
    if (!payload.idOrder || !payload.myShipmentReference || !payload.events) {
      console.error('[EnvioClick Webhook] Payload inválido');
      return NextResponse.json({ error: 'Payload inválido' }, { status: 400 });
    }

    // Buscar el shipment por idOrder de EnvioClick Y myShipmentReference para evitar ambigüedad
    // Esto es especialmente importante en modo sandbox donde pueden haber IDs duplicados
    let orderShipment = await prisma.orderShipment.findFirst({
      where: {
        envioClickOrderId: payload.idOrder.toString(),
        myShipmentRef: payload.myShipmentReference,
      },
      include: {
        order: {
          include: {
            orderItems: true,
            onlinePayment: true,
          },
        },
      },
    });

    // Si no se encuentra con ambos criterios, intentar solo con idOrder (compatibilidad hacia atrás)
    if (!orderShipment) {
      orderShipment = await prisma.orderShipment.findFirst({
        where: {
          envioClickOrderId: payload.idOrder.toString(),
        },
        include: {
          order: {
            include: {
              orderItems: true,
              onlinePayment: true,
            },
          },
        },
      });

      // Advertir si hubo múltiples coincidencias y se usó solo idOrder
      if (orderShipment) {
        const duplicateCount = await prisma.orderShipment.count({
          where: {
            envioClickOrderId: payload.idOrder.toString(),
          },
        });
        
        if (duplicateCount > 1) {
          console.warn(`[EnvioClick Webhook] ⚠️  ADVERTENCIA: Se encontraron ${duplicateCount} shipments con el mismo envioClickOrderId (${payload.idOrder}).`);
          console.warn(`[EnvioClick Webhook] Se seleccionó uno de ellos, pero esto puede causar actualizaciones incorrectas.`);
          console.warn(`[EnvioClick Webhook] myShipmentReference recibido: ${payload.myShipmentReference}`);
          console.warn(`[EnvioClick Webhook] myShipmentRef del shipment encontrado: ${orderShipment.myShipmentRef}`);
          console.warn(`[EnvioClick Webhook] Considera revisar si los shipments tienen myShipmentRef configurado correctamente.`);
        }
      }
    }

    if (!orderShipment) {
      console.error(`[EnvioClick Webhook] Shipment no encontrado para idOrder: ${payload.idOrder}, myShipmentRef: ${payload.myShipmentReference}`);
      return NextResponse.json(
        { error: 'Shipment no encontrado' },
        { status: 404 }
      );
    }

    // Obtener el último evento (el más reciente)
    const latestEvent = payload.events[0];
    if (!latestEvent) {
      console.error('[EnvioClick Webhook] No hay eventos en el payload');
      return NextResponse.json({ error: 'No hay eventos' }, { status: 400 });
    }

    // Mapear el estado de EnvioClick a nuestro enum
    const newStatus = mapEnvioClickStatus(latestEvent.statusStep);

    console.log(`[EnvioClick Webhook] Actualizando shipment ${orderShipment.id} a estado: ${newStatus}`);

    // Acumular eventos: combinar eventos existentes con los nuevos
    // Los eventos del payload vienen ordenados del más reciente al más antiguo
    const existingEvents = (orderShipment.events as any[]) || [];
    const newEvents = payload.events || [];
    
    // Crear un Map para evitar duplicados basado en timestamp y statusStep
    const eventMap = new Map<string, any>();
    
    // Primero agregar eventos existentes
    existingEvents.forEach(event => {
      const key = `${event.timestamp}_${event.statusStep}`;
      eventMap.set(key, event);
    });
    
    // Luego agregar nuevos eventos (sobrescribirán si hay duplicados, manteniendo los más recientes)
    newEvents.forEach(event => {
      const key = `${event.timestamp}_${event.statusStep}`;
      eventMap.set(key, event);
    });
    
    // Convertir el Map a array y ordenar por timestamp (más reciente primero)
    const mergedEvents = Array.from(eventMap.values()).sort((a, b) => {
      const dateA = new Date(a.timestamp).getTime();
      const dateB = new Date(b.timestamp).getTime();
      return dateB - dateA; // Orden descendente (más reciente primero)
    });

    console.log(`[EnvioClick Webhook] Eventos existentes: ${existingEvents.length}, Eventos nuevos: ${newEvents.length}, Eventos totales: ${mergedEvents.length}`);

    // Preparar datos de actualización
    const updateData: any = {
      status: newStatus,
      events: mergedEvents,
    };

    // Actualizar fechas si vienen en el payload
    if (payload.realPickupDate) {
      const pickupDate = new Date(payload.realPickupDate);
      updateData.realPickupDate = pickupDate;
      console.log(`[EnvioClick Webhook] Actualizando realPickupDate: ${payload.realPickupDate} -> ${pickupDate.toISOString()}`);
    }

    if (payload.arrivalDate) {
      const arrivalDate = new Date(payload.arrivalDate);
      updateData.arrivalDate = arrivalDate;
      console.log(`[EnvioClick Webhook] Actualizando arrivalDate: ${payload.arrivalDate} -> ${arrivalDate.toISOString()}`);
    }

    if (payload.realDeliveryDate) {
      const deliveryDate = new Date(payload.realDeliveryDate);
      updateData.realDeliveryDate = deliveryDate;
      console.log(`[EnvioClick Webhook] Actualizando realDeliveryDate: ${payload.realDeliveryDate} -> ${deliveryDate.toISOString()}`);
    }

    // Actualizar el shipment
    const updatedShipment = await prisma.orderShipment.update({
      where: { id: orderShipment.id },
      data: updateData,
    });

    // Si el estado es DELIVERED, verificar si todos los shipments del pedido están entregados
    if (newStatus === 'DELIVERED') {
      console.log(`[EnvioClick Webhook] Shipment entregado. Verificando si todos los shipments del pedido están entregados...`);

      // Obtener todos los shipments de este pedido
      const allShipments = await prisma.orderShipment.findMany({
        where: { orderId: orderShipment.orderId },
      });

      // Verificar si todos están entregados
      const allDelivered = allShipments.every((s) => s.status === 'DELIVERED');

      if (allDelivered) {
        console.log(`[EnvioClick Webhook] Todos los shipments entregados. Procesando pedido completo...`);

        // Obtener la orden completa con relaciones necesarias
        const order = await prisma.order.findUnique({
          where: { id: orderShipment.orderId },
          include: {
            orderItems: true,
            tenant: true,
          },
        });

        if (!order) {
          console.error('[EnvioClick Webhook] Orden no encontrada');
          return NextResponse.json({ error: 'Orden no encontrada' }, { status: 404 });
        }

        // Obtener configuración del catálogo para stock
        const catalog = await prisma.onlineCatalog.findUnique({
          where: { tenantId: order.tenantId },
          include: {
            stockBranch: {
              select: { id: true },
            },
          },
        });

        const stockBranchId = catalog?.stockBranchId || catalog?.stockBranch?.id;

        // Realizar las operaciones en transacción
        await prisma.$transaction(async (tx) => {
          // 1. Actualizar estado del pedido a DELIVERED
          const now = new Date();
          await tx.order.update({
            where: { id: order.id },
            data: {
              status: 'DELIVERED',
              deliveredAt: now,
            },
          });

          // 2. Liberar apartados y decrementar stock
          if (stockBranchId) {
            console.log(`[EnvioClick Webhook] Liberando apartados y decrementando stock...`);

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
                const currentStock = Number(productStock.stock) || 0;
                const currentApartado = Number(productStock.apartado) || 0;
                const itemQty = Number(item.qty);

                // Decrementar apartado
                const newApartado = Math.max(0, currentApartado - itemQty);

                // Decrementar stock real
                const newStock = Math.max(0, currentStock - itemQty);

                await tx.productStock.update({
                  where: { id: productStock.id },
                  data: {
                    apartado: newApartado,
                    stock: newStock,
                  },
                });

                console.log(
                  `[EnvioClick Webhook] Producto ${item.productId}: Stock ${currentStock} -> ${newStock}, Apartado ${currentApartado} -> ${newApartado}`
                );
              }
            }
          }

          // 3. Si hay venta asociada pendiente, confirmarla
          if (order.saleId) {
            const sale = await tx.sale.findUnique({
              where: { id: order.saleId },
            });

            if (sale && sale.status === 'OPEN') {
              await tx.sale.update({
                where: { id: sale.id },
                data: { status: 'CLOSED' },
              });

              console.log(`[EnvioClick Webhook] Venta ${sale.id} confirmada`);
            }
          }
        });

        // 4. Dispersar pago a la cuenta connect del tenant (fuera de la transacción principal)
        if (order.source === 'ONLINE' && orderShipment.order.onlinePayment) {
          const onlinePayment = orderShipment.order.onlinePayment;

          if (
            onlinePayment.paymentStatus === 'SUCCEEDED' &&
            onlinePayment.transferStatus === 'PENDING'
          ) {
            console.log(`[EnvioClick Webhook] Dispersando pago del pedido ${order.id}...`);

            try {
              const { transferOrderPayment } = await import('@/lib/stripe/connect');
              const transferResult = await transferOrderPayment(order.id);

              if (transferResult.success) {
                console.log(`[EnvioClick Webhook] Pago dispersado exitosamente`);
              } else {
                console.error(
                  `[EnvioClick Webhook] Error al dispersar pago: ${transferResult.error}`
                );
              }
            } catch (transferError) {
              console.error('[EnvioClick Webhook] Error en transferencia:', transferError);
            }
          }
        }

        console.log(`[EnvioClick Webhook] Pedido ${order.orderNumber} procesado completamente`);
      } else {
        console.log(
          `[EnvioClick Webhook] Aún hay shipments pendientes de entrega. Total: ${allShipments.length}, Entregados: ${allShipments.filter(s => s.status === 'DELIVERED').length}`
        );
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Webhook procesado correctamente',
    });
  } catch (error) {
    console.error('[EnvioClick Webhook] Error:', error);
    return NextResponse.json(
      { error: 'Error al procesar webhook', details: error instanceof Error ? error.message : 'Error desconocido' },
      { status: 500 }
    );
  }
}

