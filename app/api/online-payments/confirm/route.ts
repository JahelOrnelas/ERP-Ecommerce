import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { confirmPayment } from '@/lib/stripe/connect'
import { stripe } from '@/lib/stripe/client'
import { getNextFolio } from '@/lib/folio/folio-service'

/**
 * POST /api/online-payments/confirm
 * Confirma un pago completado y crea el registro en la base de datos
 * 
 * Validaciones de seguridad:
 * - Verifica que el PaymentIntent pertenece al tenant correcto
 * - Verifica que el PaymentIntent corresponde a la orden correcta
 * - Verifica que el subdomain es válido
 * - Verifica el estado del pago antes de confirmar
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { paymentIntentId, orderId, orderData, subdomain, selectedShippingRates } = body
    
    if (!paymentIntentId) {
      return NextResponse.json(
        { error: 'paymentIntentId es requerido' },
        { status: 400 }
      )
    }
    
    // Debe tener orderId O orderData
    if (!orderId && !orderData) {
      return NextResponse.json(
        { error: 'Se requiere orderId o orderData' },
        { status: 400 }
      )
    }
    
    if (!subdomain) {
      return NextResponse.json(
        { error: 'subdomain es requerido' },
        { status: 400 }
      )
    }
    
    // Obtener el catálogo y tenant por subdomain
    const catalog = await prisma.onlineCatalog.findUnique({
      where: { subdomain },
      include: { tenant: true },
    })
    
    if (!catalog || !catalog.tenant) {
      return NextResponse.json(
        { error: 'Catálogo no encontrado' },
        { status: 404 }
      )
    }
    
    const tenantId = catalog.tenant.id
    
    // Obtener el PaymentIntent de Stripe para validaciones de seguridad
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId)
    
    // Verificar que el PaymentIntent pertenece al tenant correcto
    if (paymentIntent.metadata?.tenantId !== tenantId) {
      return NextResponse.json(
        { error: 'El pago no pertenece a este comercio' },
        { status: 403 }
      )
    }
    
    // Verificar que el pago fue exitoso
    if (paymentIntent.status !== 'succeeded') {
      return NextResponse.json(
        {
          error: 'El pago no ha sido completado',
          status: paymentIntent.status,
        },
        { status: 400 }
      )
    }
    
    // PASO 1: Guardar el pago INMEDIATAMENTE (antes de crear el pedido)
    // Esto garantiza que siempre tengamos registro del pago exitoso
    let onlinePayment = await prisma.onlinePayment.findUnique({
      where: { stripePaymentIntentId: paymentIntentId },
    })
    
    if (!onlinePayment) {
      // Crear el registro de pago ANTES de crear el pedido
      // Si el pedido falla, al menos tenemos el pago registrado
      const confirmResult = await confirmPayment(
        paymentIntentId,
        undefined,
        orderData // Guardar orderData para recuperación
      )
      
      if (!confirmResult.success) {
        return NextResponse.json(
          { error: confirmResult.error || 'Error al guardar el pago' },
          { status: 500 }
        )
      }
      
      onlinePayment = await prisma.onlinePayment.findUnique({
        where: { id: confirmResult.onlinePaymentId! },
      })
      
      if (!onlinePayment) {
        return NextResponse.json(
          { error: 'No se pudo obtener el pago guardado' },
          { status: 500 }
        )
      }
    } else {
      // Ya existe el pago, verificar si tiene pedido
      if (onlinePayment.orderId) {
        const existingOrder = await prisma.order.findUnique({
          where: { id: onlinePayment.orderId },
          select: { orderNumber: true },
        })
        
        return NextResponse.json({
          success: true,
          onlinePaymentId: onlinePayment.id,
          orderNumber: existingOrder?.orderNumber || 'N/A',
          alreadyProcessed: true,
        })
      }
      // Si el pago existe pero no tiene pedido, continuar para crearlo
    }
    
    // Crear el pedido si no existe (SOLO cuando el pago es exitoso)
    let finalOrderId = orderId
    let order
    
    if (!finalOrderId && orderData) {
      // Importar funciones necesarias
      const { getTenantFromRequest } = await import('@/lib/auth/session')
      const { getNextFolio } = await import('@/lib/folio/folio-service')
      
      // Obtener la sucursal
      let finalBranchId: string | undefined
      let stockBranchId: string | undefined
      
      const catalogWithBranch = await prisma.onlineCatalog.findUnique({
        where: { subdomain },
        include: {
          stockBranch: {
            select: { id: true }
          }
        }
      })
      
      stockBranchId = catalogWithBranch?.stockBranchId || catalogWithBranch?.stockBranch?.id || undefined
      
      if (!stockBranchId) {
        const { getDefaultBranch } = await import('@/lib/auth/branch-context')
        const defaultBranch = await getDefaultBranch(tenantId)
        stockBranchId = defaultBranch?.id
      }
      finalBranchId = stockBranchId
      
      if (!finalBranchId) {
        return NextResponse.json(
          { error: 'No se pudo determinar la sucursal para el pedido' },
          { status: 400 }
        )
      }
      
      // Generar folio para el pedido
      const { serie, folio, fullFolio } = await getNextFolio(
        tenantId,
        finalBranchId,
        'ORDERS'
      )
      const nextOrderNumber = fullFolio
      
      // Calcular totales
      const subtotal = orderData.items.reduce((sum: number, item: any) => sum + (item.price * item.qty), 0)
      const tax = subtotal * 0.16
      const total = subtotal + tax
      
      // Crear el pedido en una transacción
      const now = new Date()
      order = await prisma.order.create({
        data: {
          tenantId,
          orderNumber: nextOrderNumber,
          serie,
          folio,
          source: 'ONLINE',
          status: 'PENDING',
          pendingAt: now, // Establecer fecha de PENDING
          customerName: orderData.customerName,
          customerEmail: orderData.customerEmail,
          customerPhone: orderData.customerPhone,
          customerAddress: orderData.customerAddress,
          customerId: orderData.customerId,
          notes: orderData.notes,
          branchId: finalBranchId,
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
      
      // Crear registro de auditoría para la creación del pedido
      const { createOrderAuditLog } = await import('@/lib/audit/order-audit')
      await createOrderAuditLog({
        tenantId,
        orderId: order.id,
        action: 'CREAR_PEDIDO',
        newData: order,
        notes: 'Pedido creado automáticamente al confirmar pago online',
      })
      
      finalOrderId = order.id
      
      // Crear los items del pedido e incrementar apartados
      await Promise.all(
        orderData.items.map(async (item: any) => {
          // Crear el item del pedido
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

          // Incrementar apartado en la sucursal de stock (solo para pedidos ONLINE)
          if (stockBranchId) {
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
          }
        })
      )
      
      // Actualizar el PaymentIntent con el orderId real
      await stripe.paymentIntents.update(paymentIntentId, {
        metadata: {
          ...paymentIntent.metadata,
          orderId: finalOrderId,
        },
      })
      
      // Actualizar el pago con el orderId
      await prisma.onlinePayment.update({
        where: { id: onlinePayment.id },
        data: { orderId: finalOrderId },
      })
    } else if (finalOrderId) {
      // Verificar que la orden existe y pertenece al tenant
      order = await prisma.order.findFirst({
        where: {
          id: finalOrderId,
          tenantId,
        },
      })
      
      if (!order) {
        return NextResponse.json(
          { error: 'Orden no encontrada o no pertenece a este comercio' },
          { status: 404 }
        )
      }
      
      // Verificar que el PaymentIntent corresponde a la orden correcta (si no es "pending")
      if (paymentIntent.metadata?.orderId && paymentIntent.metadata.orderId !== 'pending' && paymentIntent.metadata.orderId !== finalOrderId) {
        return NextResponse.json(
          { error: 'El pago no corresponde a esta orden' },
          { status: 400 }
        )
      }
    } else {
      return NextResponse.json(
        { error: 'No se pudo determinar el ID del pedido' },
        { status: 400 }
      )
    }
    
    // El pago ya fue guardado antes, solo necesitamos obtenerlo con la orden
    // Si el pedido se creó, actualizar el pago con el orderId
    if (order && !onlinePayment.orderId) {
      await prisma.onlinePayment.update({
        where: { id: onlinePayment.id },
        data: { orderId: order.id },
      })
    }
    
    // Obtener el pago con la orden y sus items
    const onlinePaymentWithOrder = await prisma.onlinePayment.findUnique({
      where: { id: onlinePayment.id },
      include: {
        order: {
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
                  },
                },
              },
            },
          },
        },
      },
    })
    
    if (!onlinePaymentWithOrder) {
      return NextResponse.json(
        { error: 'No se pudo obtener el pago confirmado' },
        { status: 500 }
      )
    }
    
    // Si no hay pedido pero hay orderData, el pedido falló pero el pago está guardado
    if (!onlinePaymentWithOrder.order && onlinePaymentWithOrder.orderDataJson) {
      console.error(`Pago ${paymentIntentId} guardado pero pedido falló. Datos guardados en orderDataJson.`)
      return NextResponse.json({
        success: true,
        onlinePaymentId: onlinePaymentWithOrder.id,
        orderNumber: null,
        paymentSaved: true,
        orderFailed: true,
        message: 'El pago fue procesado exitosamente pero hubo un error al crear el pedido. El pago está registrado y puede ser recuperado.',
      })
    }
    
    // Reasignar con los datos completos (incluyendo order)
    onlinePayment = onlinePaymentWithOrder
    
    // Si no hay pedido, no podemos continuar con las operaciones que lo requieren
    if (!onlinePayment.order) {
      return NextResponse.json({
        success: false,
        error: 'El pedido no pudo ser creado',
        onlinePaymentId: onlinePayment.id,
        paymentSaved: true,
        orderFailed: true,
        message: 'El pago fue procesado exitosamente pero hubo un error al crear el pedido. El pago está registrado y puede ser recuperado usando el endpoint de recuperación.',
      })
    }
    
    // Actualizar el estado de la orden a CONFIRMED si estaba PENDING
    if (onlinePayment.order.status === 'PENDING') {
      const confirmedAt = new Date()
      const oldOrderData = { ...onlinePayment.order }
      
      await prisma.order.update({
        where: { id: onlinePayment.order!.id },
        data: { 
          status: 'CONFIRMED',
          confirmedAt, // Establecer fecha de CONFIRMED
        },
      })
      
      // Crear registro de auditoría para el cambio de estatus
      const { createOrderAuditLog } = await import('@/lib/audit/order-audit')
      await createOrderAuditLog({
        tenantId: onlinePayment.tenantId,
        orderId: onlinePayment.order!.id,
        action: 'CAMBIAR_ESTADO',
        oldData: oldOrderData,
        newData: { ...oldOrderData, status: 'CONFIRMED', confirmedAt },
        notes: 'Pedido confirmado automáticamente al completar pago online',
      })
    }

    // Crear la venta si no existe (para pedidos con pagos online, la venta se crea cuando el pago es exitoso)
    let saleId: string | undefined;
    if (onlinePayment.order && !onlinePayment.order.saleId && onlinePayment.order.customerId && onlinePayment.order.branchId) {
      // Generar folio para la venta
      const { serie: saleSerie, folio: saleFolio } = await getNextFolio(
        onlinePayment.tenantId,
        onlinePayment.order.branchId,
        'SALES'
      );

      // Obtener los items de la orden para crear los items de la venta
      const orderItems = await prisma.orderItem.findMany({
        where: { orderId: onlinePayment.order.id },
      });

      // Calcular totales desde la orden
      const subtotal = Number(onlinePayment.order.subtotal);
      const tax = Number(onlinePayment.order.tax);
      const total = Number(onlinePayment.order.total);

      const sale = await prisma.sale.create({
        data: {
          tenantId: onlinePayment.tenantId,
          branchId: onlinePayment.order.branchId,
          customerId: onlinePayment.order.customerId,
          serie: saleSerie,
          folio: saleFolio,
          status: 'CLOSED', // Status CLOSED porque el pago fue exitoso
          subtotal,
          tax,
          discount: 0,
          total,
        },
      });

      saleId = sale.id;

      // Crear items de la venta
      await Promise.all(
        orderItems.map((item) =>
          prisma.saleItem.create({
            data: {
              tenantId: onlinePayment.tenantId,
              saleId: sale.id,
              productId: item.productId,
              qty: item.qty,
              price: item.price,
              total: item.total,
            },
          })
        )
      );

      // Vincular orden con venta
      await prisma.order.update({
        where: { id: onlinePayment.order.id },
        data: { saleId: sale.id },
      });
    } else {
      // Si ya existe la venta, obtener su ID
      saleId = onlinePayment.order.saleId || undefined;
    }

    // Crear o actualizar OrderPayment
    const orderPayment = await prisma.orderPayment.upsert({
      where: { orderId: onlinePayment.order.id },
      create: {
        tenantId: onlinePayment.tenantId,
        orderId: onlinePayment.order.id,
        customerId: onlinePayment.order.customerId!,
        saleId,
        amount: onlinePayment.amountCharged,
        currency: onlinePayment.currency,
        status: 'SUCCEEDED',
        paymentMethod: 'CARD',
        stripePaymentIntentId: paymentIntentId,
        stripeChargeId: onlinePayment.stripeChargeId,
        paidAt: onlinePayment.paidAt,
      },
      update: {
        status: 'SUCCEEDED',
        stripePaymentIntentId: paymentIntentId,
        stripeChargeId: onlinePayment.stripeChargeId,
        paidAt: onlinePayment.paidAt,
        saleId: saleId || undefined,
      },
    })

    // Vincular OrderPayment con OnlinePayment
    await prisma.onlinePayment.update({
      where: { id: onlinePayment.id },
      data: { orderPaymentId: orderPayment.id },
    })

    // Crear guías de envío si hay selectedShippingRates
    if (selectedShippingRates && selectedShippingRates.length > 0) {
      console.log(`[EnvioClick] Iniciando creación de guías para pedido ${onlinePayment.order?.id}, rates: ${selectedShippingRates.length}`);
      try {
        // Importar y llamar directamente a la función de creación de guías
        const { createEnvioClickClient } = await import('@/lib/envioclick/client');
        const { calculateBoxesForShipment } = await import('@/lib/envioclick/box-calculator');
        const { ShipmentRequest, ShipmentAddress } = await import('@/lib/envioclick/types');

        // Obtener catálogo con configuración de envíos
        const catalogWithShipping = await prisma.onlineCatalog.findUnique({
          where: { subdomain },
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

        if (!catalogWithShipping?.shippingConfig?.isEnabled) {
          console.warn('[EnvioClick] Configuración de envíos no habilitada para este catálogo');
        } else if (!process.env.ENVIOCLICK_API_KEY) {
          console.warn('[EnvioClick] ENVIOCLICK_API_KEY no configurada en el servidor');
        }
        
        if (catalogWithShipping?.shippingConfig?.isEnabled && process.env.ENVIOCLICK_API_KEY) {
          const shippingConfig = catalogWithShipping.shippingConfig;
          // Usar sandbox en desarrollo (o si está configurado en .env)
          const useSandbox = process.env.NODE_ENV === 'development' || process.env.ENVIOCLICK_USE_SANDBOX === 'true';
          const envioClickClient = createEnvioClickClient(useSandbox);

          // Obtener productos del pedido
          const productsWithQuantity = onlinePayment.order.orderItems.map((item) => ({
            id: item.productId,
            name: item.product?.name || 'Producto',
            sku: item.product?.sku || '',
            weight: item.product?.weight ? parseFloat(item.product.weight.toString()) : 0,
            quantity: parseFloat(item.qty.toString()),
            requiresOwnBox: item.product?.requiresOwnBox || false,
          }));

          // Calcular cajas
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

          if (boxCalculation.canBeShipped) {
            // Función auxiliar para limpiar teléfono (quitar espacios, guiones, paréntesis, código de país)
            // EnvioClick requiere teléfono entre 3 y 10 caracteres
            const cleanPhone = (phone: string | null | undefined): string => {
              if (!phone) return '';
              // Quitar espacios, guiones, paréntesis, símbolo +
              let cleaned = phone.replace(/[\s\-\(\)\+]/g, '').trim();
              // Si empieza con 52 (código de país México), quitarlo
              if (cleaned.startsWith('52') && cleaned.length > 10) {
                cleaned = cleaned.substring(2);
              }
              // Asegurar que tenga máximo 10 caracteres
              return cleaned.substring(0, 10);
            };

            // Función auxiliar para truncar texto a máximo N caracteres
            const truncate = (text: string | null | undefined, maxLength: number): string => {
              if (!text) return '';
              return text.trim().substring(0, maxLength);
            };

            // Función auxiliar para limpiar campos opcionales (no enviar si están vacíos)
            const optionalField = (value: string | null | undefined): string | undefined => {
              const cleaned = value?.trim();
              return cleaned && cleaned.length > 0 ? cleaned : undefined;
            };

            // Preparar direcciones
            // Nota: crossStreet es obligatorio según EnvioClick, enviar string vacío si no hay valor
            const originAddress: ShipmentAddress = {
              company: optionalField(shippingConfig.pickupCompany),
              rfc: optionalField(shippingConfig.pickupRfc),
              firstName: truncate(shippingConfig.pickupFirstName, 50) || '',
              lastName: truncate(shippingConfig.pickupLastName, 14) || '', // Máximo 14 caracteres
              email: shippingConfig.pickupEmail || '',
              phone: cleanPhone(shippingConfig.pickupPhone),
              street: shippingConfig.pickupStreet || '',
              number: shippingConfig.pickupNumber || '',
              intNumber: optionalField(shippingConfig.pickupIntNumber),
              suburb: shippingConfig.pickupSuburb || '',
              crossStreet: shippingConfig.pickupCrossStreet || '', // Obligatorio, enviar string vacío si no hay
              zipCode: shippingConfig.pickupZipCode || '',
              reference: optionalField(shippingConfig.pickupReferences),
            };

            // Usar firstName y lastName del pedido, con fallback al nombre del cliente si no están disponibles
            const destFirstName = onlinePayment.order.shippingFirstName || 
              (onlinePayment.order.customerName?.trim().split(' ')[0] || '');
            const destLastName = onlinePayment.order.shippingLastName || 
              (onlinePayment.order.customerName?.trim().split(' ').slice(1).join(' ') || '');

            const destinationAddress: ShipmentAddress = {
              firstName: truncate(destFirstName, 50) || '',
              lastName: truncate(destLastName, 14) || '', // Máximo 14 caracteres
              email: onlinePayment.order.customerEmail || '',
              phone: cleanPhone(onlinePayment.order.shippingPhone || onlinePayment.order.customerPhone),
              street: onlinePayment.order.shippingStreet || '',
              number: onlinePayment.order.shippingNumberExterior || 'S/N',
              intNumber: optionalField(onlinePayment.order.shippingNumberInterior),
              suburb: onlinePayment.order.shippingColony || '',
              crossStreet: '', // Obligatorio, enviar string vacío si no hay
              zipCode: onlinePayment.order.shippingPostalCode || '',
              reference: optionalField(onlinePayment.order.shippingReferences),
            };

            // Validar que hay suficientes rates para todas las cajas
            if (selectedShippingRates.length < boxCalculation.shipments.length) {
              console.error(`Error: Se requieren ${boxCalculation.shipments.length} rates pero solo hay ${selectedShippingRates.length}`);
              throw new Error(`Error: Se requieren ${boxCalculation.shipments.length} rates de envío pero solo se proporcionaron ${selectedShippingRates.length}`);
            }

            // Crear guías en transacción
            // IMPORTANTE: Crear registros incluso si falla la API de EnvioClick
            await prisma.$transaction(async (tx) => {
              console.log(`[EnvioClick] selectedShippingRates recibidos:`, JSON.stringify(selectedShippingRates, null, 2));
              console.log(`[EnvioClick] boxCalculation.shipments.length:`, boxCalculation.shipments.length);
              
              const createdShipments: string[] = [];
              const failedShipments: Array<{ boxIndex: number; error: string }> = [];
              
              for (let i = 0; i < boxCalculation.shipments.length; i++) {
                const shipmentBox = boxCalculation.shipments[i];
                const selectedRate = selectedShippingRates[i];

                console.log(`[EnvioClick] Procesando guía ${i + 1}, selectedRate:`, JSON.stringify(selectedRate, null, 2));

                if (!selectedRate) {
                  failedShipments.push({ boxIndex: i, error: `No se encontró rate de envío para la caja ${i + 1}` });
                  continue;
                }

                if (!selectedRate.idRate) {
                  failedShipments.push({ boxIndex: i, error: `selectedRate no tiene idRate para la caja ${i + 1}` });
                  continue;
                }

                const contentValue = shipmentBox.products.reduce((sum, product) => {
                  const orderItem = onlinePayment.order.orderItems.find(oi => oi.productId === product.productId);
                  const price = orderItem ? parseFloat(orderItem.price.toString()) : 0;
                  return sum + (price * product.quantity);
                }, 0);

                // Validar que idRate sea un número
                const idRate = typeof selectedRate.idRate === 'number' 
                  ? selectedRate.idRate 
                  : parseInt(selectedRate.idRate.toString(), 10);
                
                if (isNaN(idRate)) {
                  failedShipments.push({ boxIndex: i, error: `idRate inválido: ${selectedRate.idRate}` });
                  continue;
                }

                // Validar campos requeridos
                if (!originAddress.zipCode || !destinationAddress.zipCode) {
                  failedShipments.push({ boxIndex: i, error: 'Código postal de origen o destino faltante' });
                  continue;
                }

                if (!originAddress.street || !destinationAddress.street) {
                  failedShipments.push({ boxIndex: i, error: 'Calle de origen o destino faltante' });
                  continue;
                }

                if (!originAddress.number || !destinationAddress.number) {
                  failedShipments.push({ boxIndex: i, error: 'Número de origen o destino faltante' });
                  continue;
                }

                // Calcular fecha de recolección basada en días disponibles configurados
                const { calculateNextPickupDate } = await import('@/lib/envioclick/pickup-date-calculator');
                const availableDays = shippingConfig.pickupAvailableDays || [1, 2, 3, 4, 5]; // Por defecto: Lunes a Viernes
                const pickupDate = calculateNextPickupDate(availableDays);

                const shipmentRequest: ShipmentRequest = {
                  idRate,
                  myShipmentReference: `${onlinePayment.order.orderNumber}-${i + 1}`,
                  requestPickup: true,
                  pickupDate, // Obligatorio cuando requestPickup es true
                  insurance: contentValue > 1000,
                  package: {
                    description: shipmentBox.description,
                    contentValue,
                    weight: shipmentBox.totalWeight,
                    length: shipmentBox.box.length,
                    height: shipmentBox.box.height,
                    width: shipmentBox.box.width,
                    items: shipmentBox.products.map((product) => {
                      const orderItem = onlinePayment.order.orderItems.find(oi => oi.productId === product.productId);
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

                console.log(`[EnvioClick] Request completo para guía ${i + 1}:`, JSON.stringify(shipmentRequest, null, 2));

                // Intentar crear la guía en EnvioClick
                let shipmentData: any = {
                  orderId: onlinePayment.order!.id,
                  boxId: shipmentBox.box.id,
                  idRate: selectedRate.idRate.toString(),
                  myShipmentRef: shipmentRequest.myShipmentReference,
                  carrier: selectedRate.carrier,
                  carrierProduct: selectedRate.product,
                  shippingCost: selectedRate.cost,
                  retryCount: 0,
                };

                try {
                  const shipmentResponse = await envioClickClient.createShipment(shipmentRequest);
                  
                  // Éxito: crear shipment con datos completos
                  shipmentData = {
                    ...shipmentData,
                    envioClickOrderId: shipmentResponse.data.idOrder.toString(),
                    trackingCode: shipmentResponse.data.tracker,
                    status: 'PENDING_PICKUP',
                    guideUrl: shipmentResponse.data.url,
                    guidePdf: shipmentResponse.data.guide,
                    deliveryDays: shipmentResponse.data.deliveryDays,
                    scheduledPickupDate: shipmentResponse.data.pickupDate ? new Date(shipmentResponse.data.pickupDate) : null,
                    events: [],
                  };
                  
                  createdShipments.push(`Guía ${i + 1} creada exitosamente`);
                } catch (shipmentError) {
                  // Error: crear shipment con estado FAILED
                  const errorMessage = shipmentError instanceof Error 
                    ? shipmentError.message 
                    : String(shipmentError);
                  
                  console.error(`[EnvioClick] Error creando guía ${i + 1}:`, errorMessage);
                  
                  shipmentData = {
                    ...shipmentData,
                    status: 'FAILED',
                    errorMessage: errorMessage.substring(0, 500), // Limitar longitud
                    retryCount: 0,
                    lastRetryAt: new Date(),
                  };
                  
                  failedShipments.push({ boxIndex: i, error: errorMessage });
                }

                // Crear el registro de shipment SIEMPRE (éxito o fallo)
                await tx.orderShipment.create({
                  data: shipmentData,
                });
              }

              // Marcar el pedido como que tiene shipments (aunque algunos hayan fallado)
              if (createdShipments.length > 0 || failedShipments.length > 0) {
                await tx.order.update({
                  where: { id: onlinePayment.order!.id },
                  data: { hasEnvioClickShipment: true },
                });
              }

              // Log de resultados
              if (createdShipments.length > 0) {
                console.log(`[EnvioClick] Guías creadas exitosamente:`, createdShipments);
              }
              if (failedShipments.length > 0) {
                console.warn(`[EnvioClick] Guías que fallaron:`, failedShipments);
              }
            });
            
            console.log(`[EnvioClick] Guías creadas exitosamente para pedido ${onlinePayment.order!.id}`);
          } else {
            console.warn(`[EnvioClick] No se pueden enviar estos productos:`, boxCalculation.errors);
          }
        } else {
          console.warn('[EnvioClick] Condiciones no cumplidas para crear guías');
        }
      } catch (shipmentError) {
        console.error('Error al crear guías de envío:', shipmentError);
        console.error('Detalles del error:', {
          error: shipmentError instanceof Error ? shipmentError.message : String(shipmentError),
          stack: shipmentError instanceof Error ? shipmentError.stack : undefined,
          selectedShippingRates: selectedShippingRates?.length || 0,
          orderId: onlinePayment.order?.id,
        });
        // No fallamos el pago si falla la creación de guías, solo lo registramos
      }
    }
    
    return NextResponse.json({
      success: true,
      onlinePaymentId: onlinePayment.id,
      orderPaymentId: orderPayment.id,
      orderId: onlinePayment.orderId,
      orderNumber: onlinePayment.order.orderNumber,
    })
  } catch (error) {
    console.error('Error confirmando pago:', error)
    const message = error instanceof Error ? error.message : 'Error al confirmar el pago'
    return NextResponse.json(
      { error: message },
      { status: 500 }
    )
  }
}

