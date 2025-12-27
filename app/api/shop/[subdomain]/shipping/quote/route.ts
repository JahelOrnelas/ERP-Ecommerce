import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createEnvioClickClient } from '@/lib/envioclick/client';
import { calculateBoxesForShipment } from '@/lib/envioclick/box-calculator';
import { calculateDaysUntilPickup } from '@/lib/envioclick/pickup-date-calculator';
import { QuotationRequest } from '@/lib/envioclick/types';

// POST /api/shop/[subdomain]/shipping/quote - Cotizar envío para checkout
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

    if (!catalog.isActive) {
      return NextResponse.json({ error: 'Catálogo no activo' }, { status: 400 });
    }

    // Verificar que tiene configuración de envíos habilitada
    if (!catalog.shippingConfig || !catalog.shippingConfig.isEnabled) {
      return NextResponse.json(
        { error: 'Los envíos no están habilitados para este catálogo' },
        { status: 400 }
      );
    }

    const shippingConfig = catalog.shippingConfig;

    // Verificar que la API key esté configurada en .env
    if (!process.env.ENVIOCLICK_API_KEY) {
      return NextResponse.json(
        { error: 'Servicio de envíos no configurado en el servidor' },
        { status: 500 }
      );
    }

    // Usar sandbox en desarrollo (o si está configurado en .env)
    const useSandbox = process.env.NODE_ENV === 'development' || process.env.ENVIOCLICK_USE_SANDBOX === 'true';
    const envioClickClient = createEnvioClickClient(useSandbox);

    const body = await request.json();
    const { cartItems, destinationAddress } = body;

    if (!cartItems || cartItems.length === 0) {
      return NextResponse.json({ error: 'El carrito está vacío' }, { status: 400 });
    }

    if (!destinationAddress) {
      return NextResponse.json(
        { error: 'Dirección de destino requerida' },
        { status: 400 }
      );
    }

    // Obtener productos del carrito con sus datos completos
    const productIds = cartItems.map((item: any) => item.productId);
    const products = await prisma.product.findMany({
      where: {
        id: { in: productIds },
        tenantId: catalog.tenantId,
      },
    });

    // Mapear productos con cantidades y validar peso
    const productsWithQuantity = products.map((product) => {
      const cartItem = cartItems.find((item: any) => item.productId === product.id);
      return {
        id: product.id,
        name: product.name,
        sku: product.sku,
        weight: product.weight ? parseFloat(product.weight.toString()) : 0,
        quantity: cartItem?.qty || 1,
        requiresOwnBox: product.requiresOwnBox,
      };
    });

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
        volume: 0, // Se calcula en la función
      }))
    );

    if (!boxCalculation.canBeShipped) {
      // Crear mensaje descriptivo combinando todos los errores
      const errorMessage = boxCalculation.errors.length > 0
        ? boxCalculation.errors.length === 1
          ? boxCalculation.errors[0]
          : `No se pueden enviar estos productos:\n${boxCalculation.errors.map((e, i) => `${i + 1}. ${e}`).join('\n')}`
        : 'No se pueden enviar estos productos. Por favor, verifica la configuración de envíos.';
      
      return NextResponse.json(
        {
          success: false,
          error: errorMessage,
          details: boxCalculation.errors,
        },
        { status: 400 }
      );
    }

    // Cotizar cada caja/guía
    const quotations = await Promise.all(
      boxCalculation.shipments.map(async (shipment) => {
        const quotationRequest: QuotationRequest = {
          origin_address: shippingConfig.pickupStreet || '',
          origin_number: shippingConfig.pickupNumber || '',
          origin_zip_code: shippingConfig.pickupZipCode || '',
          origin_suburb: shippingConfig.pickupSuburb || '',
          destination_address: destinationAddress.street,
          destination_number: destinationAddress.numberExterior || 'S/N',
          destination_zip_code: destinationAddress.postalCode,
          destination_suburb: destinationAddress.colony || '',
          package: {
            description: shipment.description,
            contentValue: 100, // TODO: calcular valor real de los productos
            weight: shipment.totalWeight,
            length: shipment.box.length,
            height: shipment.box.height,
            width: shipment.box.width,
          },
        };

        try {
          const quotation = await envioClickClient.quotation(quotationRequest);
          return {
            box: shipment.box,
            products: shipment.products,
            totalWeight: shipment.totalWeight,
            description: shipment.description,
            rates: quotation.data.rates,
          };
        } catch (error) {
          console.error('Error al cotizar caja:', error);
          return null;
        }
      })
    );

    // Filtrar cotizaciones fallidas
    const validQuotations = quotations.filter((q) => q !== null);

    if (validQuotations.length === 0) {
      return NextResponse.json(
        { error: 'No se pudo obtener cotización de envío' },
        { status: 500 }
      );
    }

    // Calcular días adicionales hasta el próximo día hábil de recolección
    const availableDays = shippingConfig.pickupAvailableDays || [1, 2, 3, 4, 5];
    const daysUntilPickup = calculateDaysUntilPickup(availableDays);

    // Agrupar tarifas por transportista (carrier + product)
    // y sumar costos para pedidos con múltiples guías
    const ratesByCarrier = new Map<string, any>();

    validQuotations.forEach((quotation) => {
      quotation.rates.forEach((rate: any) => {
        const key = `${rate.carrier}-${rate.product}`;

        // Ajustar deliveryDays sumando los días hasta el próximo día hábil de recolección
        const adjustedDeliveryDays = (rate.deliveryDays || 0) + (daysUntilPickup - 1);

        if (!ratesByCarrier.has(key)) {
          ratesByCarrier.set(key, {
            carrier: rate.carrier,
            product: rate.product,
            deliveryType: rate.deliveryType,
            deliveryDays: adjustedDeliveryDays, // Usar días ajustados
            totalCost: 0,
            shipmentCount: 0,
            rates: [],
          });
        }

        const carrierGroup = ratesByCarrier.get(key);
        carrierGroup.totalCost += rate.total;
        carrierGroup.shipmentCount += 1;
        carrierGroup.rates.push({
          idRate: rate.idRate,
          carrier: rate.carrier,
          product: rate.product,
          boxName: quotation.box.name,
          cost: rate.total,
        });
      });
    });

    // Convertir a array y ordenar por precio
    const shippingOptions = Array.from(ratesByCarrier.values()).sort(
      (a, b) => a.totalCost - b.totalCost
    );

    return NextResponse.json({
      success: true,
      data: {
        totalShipments: boxCalculation.totalShipments,
        shippingOptions,
        shipments: validQuotations.map((q) => ({
          boxName: q.box.name,
          totalWeight: q.totalWeight,
          description: q.description,
        })),
      },
    });
  } catch (error) {
    console.error('Error al cotizar envío:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

