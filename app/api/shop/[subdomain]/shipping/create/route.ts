import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createEnvioClickClient } from '@/lib/envioclick/client';
import { calculateBoxesForShipment } from '@/lib/envioclick/box-calculator';
import { ShipmentRequest, ShipmentAddress } from '@/lib/envioclick/types';

// POST /api/shop/[subdomain]/shipping/create - Crear guías tras pago confirmado
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ subdomain: string }> }
) {
  try {
    const { subdomain } = await params;

    // Obtener catálogo por subdomain
    const catalog = await prisma.onlineCatalog.findUnique({
      where: { subdomain },
      include: {
        tenant: true,
        shippingConfig: {
          include: {
            boxes: {
              where: { isActive: true },
            },
          },
        },
      },
    });

    if (!catalog) {
      return NextResponse.json({ error: 'Catálogo no encontrado' }, { status: 404 });
    }

    const shippingConfig = catalog.shippingConfig;
    if (!shippingConfig || !shippingConfig.isEnabled) {
      return NextResponse.json(
        { error: 'Envíos no habilitados' },
        { status: 400 }
      );
    }

    // Verificar que la API key esté configurada en .env
    if (!process.env.ENVIOCLICK_API_KEY) {
      return NextResponse.json(
        { error: 'Servicio de envíos no configurado en el servidor' },
        { status: 500 }
      );
    }

    const body = await request.json();
    const { orderId, selectedRates } = body;

    if (!orderId) {
      return NextResponse.json({ error: 'ID de pedido requerido' }, { status: 400 });
    }

    if (!selectedRates || selectedRates.length === 0) {
      return NextResponse.json(
        { error: 'Debes seleccionar al menos una tarifa de envío' },
        { status: 400 }
      );
    }

    // Obtener el pedido con sus items
    const order = await prisma.order.findFirst({
      where: {
        id: orderId,
        tenantId: catalog.tenantId,
      },
      include: {
        orderItems: {
          include: {
            product: true,
          },
        },
        customer: true,
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Pedido no encontrado' }, { status: 404 });
    }

    // Verificar que no tenga guías ya creadas
    const existingShipments = await prisma.orderShipment.findMany({
      where: { orderId: order.id },
    });

    if (existingShipments.length > 0) {
      return NextResponse.json(
        { error: 'Este pedido ya tiene guías de envío creadas' },
        { status: 400 }
      );
    }

    // Mapear productos con cantidades
    const productsWithQuantity = order.orderItems.map((item) => ({
      id: item.productId,
      name: item.product.name,
      sku: item.product.sku,
      weight: item.product.weight ? parseFloat(item.product.weight.toString()) : 0,
      quantity: parseFloat(item.qty.toString()),
      requiresOwnBox: item.product.requiresOwnBox,
    }));

    // Calcular cajas necesarias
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

    // Validar que hay un rate seleccionado por cada caja
    if (selectedRates.length !== boxCalculation.totalShipments) {
      return NextResponse.json(
        {
          error: `Se esperaban ${boxCalculation.totalShipments} tarifas pero se recibieron ${selectedRates.length}`,
        },
        { status: 400 }
      );
    }

    // Crear cliente de EnvioClick (API key se obtiene del .env)
    const envioClickClient = createEnvioClickClient();

    // Preparar direcciones
    const originAddress: ShipmentAddress = {
      company: shippingConfig.pickupCompany || '',
      rfc: shippingConfig.pickupRfc || '',
      firstName: shippingConfig.pickupFirstName || '',
      lastName: shippingConfig.pickupLastName || '',
      email: shippingConfig.pickupEmail || '',
      phone: shippingConfig.pickupPhone || '',
      street: shippingConfig.pickupStreet || '',
      number: shippingConfig.pickupNumber || '',
      intNumber: shippingConfig.pickupIntNumber || '',
      suburb: shippingConfig.pickupSuburb || '',
      crossStreet: shippingConfig.pickupCrossStreet || '',
      zipCode: shippingConfig.pickupZipCode || '',
      reference: shippingConfig.pickupReferences || '',
    };

    const destinationAddress: ShipmentAddress = {
      firstName: order.shippingRecipientName?.split(' ')[0] || order.customerName.split(' ')[0],
      lastName: order.shippingRecipientName?.split(' ').slice(1).join(' ') || order.customerName.split(' ').slice(1).join(' ') || '',
      email: order.customerEmail,
      phone: order.shippingPhone || order.customerPhone,
      street: order.shippingStreet || '',
      number: order.shippingNumberExterior || 'S/N',
      intNumber: order.shippingNumberInterior || '',
      suburb: order.shippingColony || '',
      zipCode: order.shippingPostalCode || '',
      reference: order.shippingReferences || '',
    };

    // Crear guías en transacción
    const createdShipments = await prisma.$transaction(async (tx) => {
      const shipments = [];

      for (let i = 0; i < boxCalculation.shipments.length; i++) {
        const shipmentBox = boxCalculation.shipments[i];
        const selectedRate = selectedRates[i];

        // Calcular valor del contenido (suma de precios de productos en esta caja)
        const contentValue = shipmentBox.products.reduce((sum, product) => {
          const orderItem = order.orderItems.find(oi => oi.productId === product.productId);
          const price = orderItem ? parseFloat(orderItem.price.toString()) : 0;
          return sum + (price * product.quantity);
        }, 0);

        // Crear request de envío
        const shipmentRequest: ShipmentRequest = {
          idRate: selectedRate.idRate,
          myShipmentReference: `${order.orderNumber}-${i + 1}`,
          requestPickup: true,
          insurance: contentValue > 1000, // Asegurar si el valor es mayor a $1000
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
                c_ClaveUnidadPeso: 'XPK', // Paquete
                c_ClaveProdServCP: orderItem?.product?.claveSat || '31181701', // Clave SAT del producto o genérica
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

        // Crear guía en EnvioClick
        const shipmentResponse = await envioClickClient.createShipment(shipmentRequest);

        // Guardar en base de datos
        const orderShipment = await tx.orderShipment.create({
          data: {
            orderId: order.id,
            boxId: shipmentBox.box.id,
            envioClickOrderId: shipmentResponse.data.idOrder.toString(),
            idRate: selectedRate.idRate.toString(),
            myShipmentRef: shipmentRequest.myShipmentReference,
            trackingCode: shipmentResponse.data.tracker,
            carrier: selectedRate.carrier,
            carrierProduct: selectedRate.product,
            status: 'PENDING_PICKUP',
            guideUrl: shipmentResponse.data.url,
            guidePdf: shipmentResponse.data.guide, // Base64
            shippingCost: selectedRate.cost,
            deliveryDays: shipmentResponse.data.deliveryDays,
            events: [],
          },
        });

        shipments.push(orderShipment);
      }

      // Marcar el pedido como con envío de EnvioClick
      await tx.order.update({
        where: { id: order.id },
        data: {
          hasEnvioClickShipment: true,
        },
      });

      return shipments;
    });

    return NextResponse.json({
      success: true,
      shipments: createdShipments.map(s => ({
        id: s.id,
        trackingCode: s.trackingCode,
        carrier: s.carrier,
        guideUrl: s.guideUrl,
        shippingCost: s.shippingCost,
        deliveryDays: s.deliveryDays,
      })),
    });
  } catch (error) {
    console.error('Error al crear guías de envío:', error);
    return NextResponse.json(
      { error: 'Error al crear guías de envío', details: error instanceof Error ? error.message : 'Error desconocido' },
      { status: 500 }
    );
  }
}

