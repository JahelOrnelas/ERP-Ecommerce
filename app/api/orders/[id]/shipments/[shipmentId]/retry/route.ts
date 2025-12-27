import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest } from '@/lib/auth/session';
import { createEnvioClickClient } from '@/lib/envioclick/client';
import { calculateBoxesForShipment } from '@/lib/envioclick/box-calculator';
import { ShipmentRequest, ShipmentAddress } from '@/lib/envioclick/types';
import { calculateNextPickupDate } from '@/lib/envioclick/pickup-date-calculator';

// POST /api/orders/[id]/shipments/[shipmentId]/retry - Reintentar creación de guía fallida
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; shipmentId: string }> }
) {
  try {
    const { id: orderId, shipmentId } = await params;
    
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }

    // Verificar que el pedido existe y pertenece al tenant
    const order = await prisma.order.findFirst({
      where: {
        id: orderId,
        tenantId: tenant.id,
      },
      include: {
        orderItems: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
                weight: true,
                requiresOwnBox: true,
                claveSat: true,
              },
            },
          },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Pedido no encontrado' }, { status: 404 });
    }

    // Obtener el shipment fallido
    const shipment = await prisma.orderShipment.findFirst({
      where: {
        id: shipmentId,
        orderId: order.id,
      },
      include: {
        box: true,
      },
    });

    if (!shipment) {
      return NextResponse.json({ error: 'Guía de envío no encontrada' }, { status: 404 });
    }

    if (shipment.status !== 'FAILED' && shipment.status !== 'PENDING_RETRY') {
      return NextResponse.json(
        { error: 'Esta guía no está en estado de fallida o pendiente de reintento' },
        { status: 400 }
      );
    }

    // Obtener configuración de envíos
    const catalog = await prisma.onlineCatalog.findUnique({
      where: { tenantId: tenant.id },
      include: {
        shippingConfig: {
          include: {
            boxes: {
              where: { isActive: true },
            },
          },
        },
      },
    });

    if (!catalog?.shippingConfig?.isEnabled) {
      return NextResponse.json(
        { error: 'Configuración de envíos no habilitada' },
        { status: 400 }
      );
    }

    if (!process.env.ENVIOCLICK_API_KEY) {
      return NextResponse.json(
        { error: 'Servicio de envíos no configurado en el servidor' },
        { status: 500 }
      );
    }

    const shippingConfig = catalog.shippingConfig;
    const useSandbox = process.env.NODE_ENV === 'development' || process.env.ENVIOCLICK_USE_SANDBOX === 'true';
    const envioClickClient = createEnvioClickClient(useSandbox);

    // Preparar productos para el cálculo de cajas
    const productsWithQuantity = order.orderItems.map((item) => ({
      id: item.productId,
      name: item.product?.name || 'Producto',
      sku: item.product?.sku || '',
      weight: item.product?.weight ? parseFloat(item.product.weight.toString()) : 0,
      quantity: parseFloat(item.qty.toString()),
      requiresOwnBox: item.product?.requiresOwnBox || false,
    }));

    // Calcular cajas (solo para validación)
    const boxCalculation = calculateBoxesForShipment(
      productsWithQuantity,
      shippingConfig.boxes.map((box) => ({
        id: box.id,
        name: box.name,
        weight: parseFloat(box.weight.toString()),
        length: parseFloat(box.length.toString()),
        height: parseFloat(box.height.toString()),
        width: parseFloat(box.width.toString()),
        volume: 0,
      }))
    );

    if (!boxCalculation.canBeShipped) {
      return NextResponse.json(
        { error: 'No se pueden enviar estos productos', details: boxCalculation.errors },
        { status: 400 }
      );
    }

    // Preparar direcciones
    const originAddress: ShipmentAddress = {
      company: shippingConfig.pickupCompany || undefined,
      rfc: shippingConfig.pickupRfc || undefined,
      firstName: shippingConfig.pickupFirstName || '',
      lastName: shippingConfig.pickupLastName || '',
      email: shippingConfig.pickupEmail || '',
      phone: (() => {
        const phone = shippingConfig.pickupPhone || '';
        let cleaned = phone.replace(/[\s\-\(\)\+]/g, '').trim();
        if (cleaned.startsWith('52') && cleaned.length > 10) {
          cleaned = cleaned.substring(2);
        }
        return cleaned.substring(0, 10);
      })(),
      street: shippingConfig.pickupStreet || '',
      number: shippingConfig.pickupNumber || '',
      intNumber: shippingConfig.pickupIntNumber || undefined,
      suburb: shippingConfig.pickupSuburb || '',
      crossStreet: shippingConfig.pickupCrossStreet || '',
      zipCode: shippingConfig.pickupZipCode || '',
      reference: shippingConfig.pickupReferences || undefined,
    };

    const destinationAddress: ShipmentAddress = {
      firstName: order.shippingFirstName || order.customerName.split(' ')[0] || '',
      lastName: (() => {
        const lastName = order.shippingLastName || 
          (order.customerName?.trim().split(' ').slice(1).join(' ') || '');
        return lastName.substring(0, 14); // Máximo 14 caracteres
      })(),
      email: order.customerEmail || '',
      phone: (() => {
        const phone = order.shippingPhone || order.customerPhone || '';
        let cleaned = phone.replace(/[\s\-\(\)\+]/g, '').trim();
        if (cleaned.startsWith('52') && cleaned.length > 10) {
          cleaned = cleaned.substring(2);
        }
        return cleaned.substring(0, 10);
      })(),
      street: order.shippingStreet || '',
      number: order.shippingNumberExterior || 'S/N',
      intNumber: order.shippingNumberInterior || undefined,
      suburb: order.shippingColony || '',
      crossStreet: '',
      zipCode: order.shippingPostalCode || '',
      reference: order.shippingReferences || undefined,
    };

    // Calcular fecha de recolección
    const availableDays = shippingConfig.pickupAvailableDays || [1, 2, 3, 4, 5];
    const pickupDate = calculateNextPickupDate(availableDays);

    // Encontrar el shipmentBox correspondiente
    const shipmentBox = boxCalculation.shipments.find(s => s.box.id === shipment.boxId);
    if (!shipmentBox) {
      return NextResponse.json(
        { error: 'No se pudo encontrar la caja correspondiente para este shipment' },
        { status: 400 }
      );
    }

    // Calcular contentValue
    const contentValue = shipmentBox.products.reduce((sum, product) => {
      const orderItem = order.orderItems.find(oi => oi.productId === product.productId);
      const price = orderItem ? parseFloat(orderItem.price.toString()) : 0;
      return sum + (price * product.quantity);
    }, 0);

    // Validar idRate
    const idRate = shipment.idRate ? parseInt(shipment.idRate, 10) : null;
    if (!idRate || isNaN(idRate)) {
      return NextResponse.json(
        { error: 'ID de tarifa inválido en el shipment' },
        { status: 400 }
      );
    }

    // Crear request de shipment
    const shipmentRequest: ShipmentRequest = {
      idRate,
      myShipmentReference: shipment.myShipmentRef || `${order.orderNumber}-1`,
      requestPickup: true,
      pickupDate,
      insurance: contentValue > 1000,
      package: {
        description: shipmentBox.description,
        contentValue,
        weight: shipmentBox.totalWeight,
        length: shipmentBox.box.length,
        height: shipmentBox.box.height,
        width: shipmentBox.box.width,
        items: shipmentBox.products.map((product) => {
          const orderItem = order.orderItems.find(oi => oi.productId === product.productId);
          const itemPrice = orderItem ? parseFloat(orderItem.price.toString()) : 0;
          return {
            c_ClaveUnidadPeso: 'XPK',
            c_ClaveProdServCP: orderItem?.product?.claveSat || '31181701',
            c_MaterialPeligroso: null,
            c_TipoEmbalaje: null,
            contentValue: itemPrice * product.quantity,
            units: product.quantity,
          };
        }),
      },
      origin: originAddress,
      destination: destinationAddress,
    };

    // Intentar crear la guía
    try {
      const shipmentResponse = await envioClickClient.createShipment(shipmentRequest);

      // Actualizar el shipment con los datos exitosos
      await prisma.orderShipment.update({
        where: { id: shipment.id },
        data: {
          envioClickOrderId: shipmentResponse.data.idOrder.toString(),
          trackingCode: shipmentResponse.data.tracker,
          status: 'PENDING_PICKUP',
          guideUrl: shipmentResponse.data.url,
          guidePdf: shipmentResponse.data.guide,
          deliveryDays: shipmentResponse.data.deliveryDays,
          scheduledPickupDate: shipmentResponse.data.pickupDate ? new Date(shipmentResponse.data.pickupDate) : null,
          errorMessage: null,
          retryCount: {
            increment: 1,
          },
          lastRetryAt: new Date(),
        },
      });

      return NextResponse.json({
        success: true,
        message: 'Guía de envío creada exitosamente',
        shipment: {
          id: shipment.id,
          trackingCode: shipmentResponse.data.tracker,
          guideUrl: shipmentResponse.data.url,
        },
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);

      // Actualizar el shipment con el nuevo error
      await prisma.orderShipment.update({
        where: { id: shipment.id },
        data: {
          status: 'FAILED',
          errorMessage: errorMessage.substring(0, 500),
          retryCount: {
            increment: 1,
          },
          lastRetryAt: new Date(),
        },
      });

      return NextResponse.json(
        {
          success: false,
          error: 'Error al crear la guía de envío',
          details: errorMessage,
        },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error('Error reintentando creación de guía:', error);
    const message = error instanceof Error ? error.message : 'Error al reintentar la creación de la guía';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

