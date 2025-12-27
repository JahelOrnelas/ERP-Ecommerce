import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, getSessionFromRequest, requirePermission } from '@/lib/auth/session';
import { getActiveBranchFromSession, getDefaultBranch } from '@/lib/auth/branch-context';
import { validateBillingAccess } from '@/lib/plan-limits/validate-module-access';
import { getNextFolio } from '@/lib/folio/folio-service';
import { validateCustomerForInvoicing } from '@/lib/billing/validate-customer';
import { buildStampRequestFromSale, validateSaleForStamping } from '@/lib/billing/sale-to-cfdi';
import { validateSaleItemsForInvoicing } from '@/lib/billing/validate-sale-items';
import { decrypt } from '@/lib/billing/encryption';
import { buildCfdiFromRequest } from '@/lib/billing/cfdi-builder';
import { validateStampRequestFull } from '@/lib/billing/cfdi-validation';
import { timbrarCfdi } from '@/lib/billing/pac-facturalo';
import { extractXmlData } from '@/lib/billing/xml-parser';
import { numeroALetras, generateQRCodeBase64, generateCadenaOriginal } from '@/lib/billing/cfdi-utils';
import { getStampAvailability, consumeStamp } from '@/lib/billing/stamp-limits';
import type { ApiResponse, InvoiceResponse, StampInvoiceRequest } from '@/lib/billing/types';

/**
 * Parsea una fecha de creación interpretándola como medianoche local del servidor
 * Si viene solo fecha (YYYY-MM-DD), se interpreta como 00:00:00 en zona local del servidor
 * Esto evita problemas de desplazamiento de fecha por zonas horarias.
 * 
 * El problema: cuando se crea un Date con "YYYY-MM-DD", JavaScript lo interpreta como UTC medianoche,
 * lo que causa que al mostrarse en zonas horarias negativas (como CST UTC-6) aparezca como el día anterior.
 * 
 * Solución: usar Date constructor con componentes de fecha para que se interprete en zona local del servidor.
 */
function parseFechaCreacion(fechaStr: string | undefined): Date {
  if (!fechaStr) {
    // Si no hay fecha, usar fecha/hora actual del servidor
    return new Date();
  }

  // Si viene solo fecha (YYYY-MM-DD), parsearla como medianoche local del servidor
  // usando componentes de fecha para evitar interpretación UTC
  if (/^\d{4}-\d{2}-\d{2}$/.test(fechaStr)) {
    const [year, month, day] = fechaStr.split('-').map(Number);
    // Mes en Date constructor es 0-indexed (0 = enero, 11 = diciembre)
    const fecha = new Date(year, month - 1, day, 0, 0, 0, 0);
    return fecha;
  }

  // Si ya viene con hora, usar directamente (ya viene en formato ISO completo)
  return new Date(fechaStr);
}

/**
 * Transforma una factura de Prisma a InvoiceResponse
 */
function toInvoiceResponse(invoice: any): InvoiceResponse {
  return {
    id: invoice.id,
    uuid: invoice.uuid,
    serie: invoice.serie,
    folio: invoice.folio,
    tipoComprobante: invoice.tipoComprobante,
    rfcReceptor: invoice.rfcReceptor,
    nombreReceptor: invoice.nombreReceptor,
    total: invoice.total.toString(),
    status: invoice.status,
    createdAt: invoice.createdAt,
    cancelledAt: invoice.cancelledAt,
    cancelMotivo: invoice.cancelMotivo,
    saleId: invoice.saleId,
    sale: invoice.sale ? {
      id: invoice.sale.id,
      serie: invoice.sale.serie,
      folio: invoice.sale.folio,
    } : null,
    globalData: invoice.globalData ? {
      periodicidad: invoice.globalData.periodicidad,
      meses: invoice.globalData.meses,
      anio: invoice.globalData.anio,
    } : null,
  };
}

/**
 * POST /api/billing/invoices/create-manual
 * Crear una factura manualmente (crea venta y timbra factura)
 */
export async function POST(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      );
    }

    // Validar acceso al módulo de facturación
    try {
      await validateBillingAccess(tenant.id);
    } catch (error: any) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: error.message || 'El módulo de facturación no está disponible en tu plan actual' },
        { status: 403 }
      );
    }

    // Validar permiso para crear facturas
    const permissionError = await requirePermission(request, 'BILLING_CREATE');
    if (permissionError) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: permissionError.error },
        { status: permissionError.status }
      );
    }

    // Obtener configuración de billing
    const billingConfig = await prisma.tenantBillingConfig.findUnique({
      where: { tenantId: tenant.id },
    });

    if (!billingConfig) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'La facturación no está configurada. Configure primero los datos de facturación.' },
        { status: 400 }
      );
    }

    if (!billingConfig.isEnabled) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'La facturación no está habilitada para este negocio' },
        { status: 400 }
      );
    }

    const session = await getSessionFromRequest(request);
    const tenantUserId = session?.tenantUserId;

    if (!tenantUserId) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'Usuario no autenticado' },
        { status: 401 }
      );
    }

    // Obtener sucursal activa de la sesión
    let activeBranch = session ? await getActiveBranchFromSession(session) : null;
    if (!activeBranch) {
      activeBranch = await getDefaultBranch(tenant.id);
    }

    // Parsear body
    const body = await request.json();
    const {
      saleId, // Opcional: ID de venta existente para reintentar timbrado
      customerId,
      branchId,
      fechaCreacion,
      fechaEmision,
      usoCFDI,
      metodoPago,
      formaPago,
      serieId,
      items = [],
    } = body;

    // Usar sucursal activa si no se proporciona branchId
    const effectiveBranchId = branchId || activeBranch?.id;

    // Si viene saleId, es un reintento de timbrado
    let sale;
    let existingInvoice = null;
    if (saleId) {
      // Buscar la venta existente
      sale = await prisma.sale.findFirst({
        where: {
          id: saleId,
          tenantId: tenant.id,
        },
        include: {
          saleItems: {
            include: {
              product: true,
            },
          },
          customer: true,
          branch: true,
        },
      });

      if (!sale) {
        return NextResponse.json<ApiResponse>(
          { ok: false, error: 'La venta especificada no existe' },
          { status: 404 }
        );
      }

      // Buscar factura pendiente asociada a esta venta
      existingInvoice = await prisma.invoice.findFirst({
        where: {
          saleId: saleId,
          tenantId: tenant.id,
          status: 'PENDING_STAMP',
        },
      });

      // Si ya tiene una factura timbrada (ACTIVE), no permitir reintento
      const activeInvoice = await prisma.invoice.findFirst({
        where: {
          saleId: saleId,
          tenantId: tenant.id,
          status: 'ACTIVE',
        },
      });

      if (activeInvoice) {
        return NextResponse.json<ApiResponse>(
          { ok: false, error: 'Esta venta ya tiene una factura timbrada asociada' },
          { status: 400 }
        );
      }

      // Validar que el cliente de la venta coincide (si se proporciona customerId)
      if (customerId && sale.customerId !== customerId) {
        return NextResponse.json<ApiResponse>(
          { ok: false, error: 'El cliente no coincide con el de la venta existente' },
          { status: 400 }
        );
      }

      // Usar datos de la venta existente si no se proporcionan
      const effectiveCustomerId = customerId || sale.customerId;
      // Para reintento, la venta ya existe y tiene su sucursal asignada
      // No necesitamos redefinir effectiveBranchId, se usará sale.branchId en finalBranchId

      // Si hay una factura pendiente, usarla; si no, será null
      if (existingInvoice) {
        // Validar que la factura pendiente pertenece a este tenant
        if (existingInvoice.tenantId !== tenant.id) {
          return NextResponse.json<ApiResponse>(
            { ok: false, error: 'La factura pendiente no pertenece a este tenant' },
            { status: 403 }
          );
        }
      }

      if (!effectiveCustomerId) {
        return NextResponse.json<ApiResponse>(
          { ok: false, error: 'La venta no tiene un cliente asociado' },
          { status: 400 }
        );
      }

      // Validaciones de CFDI aún son necesarias
      if (!usoCFDI) {
        return NextResponse.json<ApiResponse>(
          { ok: false, error: 'El Uso CFDI es requerido' },
          { status: 400 }
        );
      }

      if (!metodoPago) {
        return NextResponse.json<ApiResponse>(
          { ok: false, error: 'El Método de Pago es requerido' },
          { status: 400 }
        );
      }

      if (metodoPago === 'PUE' && !formaPago) {
        return NextResponse.json<ApiResponse>(
          { ok: false, error: 'La Forma de Pago es requerida cuando el Método de Pago es PUE' },
          { status: 400 }
        );
      }
    } else {
      // Validaciones básicas para nueva venta
      if (!customerId) {
        return NextResponse.json<ApiResponse>(
          { ok: false, error: 'El cliente es requerido' },
          { status: 400 }
        );
      }

      if (!effectiveBranchId) {
        return NextResponse.json<ApiResponse>(
          { ok: false, error: 'La sucursal es requerida' },
          { status: 400 }
        );
      }

      if (!items || items.length === 0) {
        return NextResponse.json<ApiResponse>(
          { ok: false, error: 'Debe agregar al menos un concepto' },
          { status: 400 }
        );
      }

      if (!usoCFDI) {
        return NextResponse.json<ApiResponse>(
          { ok: false, error: 'El Uso CFDI es requerido' },
          { status: 400 }
        );
      }

      if (!metodoPago) {
        return NextResponse.json<ApiResponse>(
          { ok: false, error: 'El Método de Pago es requerido' },
          { status: 400 }
        );
      }

      if (metodoPago === 'PUE' && !formaPago) {
        return NextResponse.json<ApiResponse>(
          { ok: false, error: 'La Forma de Pago es requerida cuando el Método de Pago es PUE' },
          { status: 400 }
        );
      }
    }

    // Si no hay venta existente, crear una nueva
    if (!sale) {
      // Verificar que la sucursal existe
      const branch = await prisma.branch.findFirst({
        where: {
          id: effectiveBranchId,
          tenantId: tenant.id,
        },
      });

      if (!branch) {
        return NextResponse.json<ApiResponse>(
          { ok: false, error: 'La sucursal no existe' },
          { status: 404 }
        );
      }

      // Verificar que el cliente existe
      const customer = await prisma.customer.findFirst({
        where: {
          id: customerId,
          tenantId: tenant.id,
          deletedAt: null,
        },
      });

      if (!customer) {
        return NextResponse.json<ApiResponse>(
          { ok: false, error: 'El cliente no existe o no está activo' },
          { status: 404 }
        );
      }

      // Validar cliente para facturación
      const customerValidation = validateCustomerForInvoicing(customer);
      if (!customerValidation.isValid) {
        return NextResponse.json<ApiResponse>(
          {
            ok: false,
            error: `El cliente no tiene datos válidos de facturación: ${customerValidation.errors.join(', ')}`,
          },
          { status: 400 }
        );
      }

      // Validar stock y calcular totales
      let subtotal = 0;
      let tax = 0;
      const stockErrors: string[] = [];

      for (const item of items) {
        // Solo validar stock si es un producto (no concepto libre)
        if (item.productId) {
          const productStock = await prisma.productStock.findFirst({
            where: {
              productId: item.productId,
              branchId: effectiveBranchId,
              tenantId: tenant.id,
            },
          });

          const availableStock = productStock ? parseFloat(productStock.stock.toString()) : 0;
          const requestedQty = parseFloat(item.qty?.toString() || '0');

          if (requestedQty > availableStock) {
            const product = await prisma.product.findFirst({
              where: { id: item.productId, tenantId: tenant.id },
              select: { name: true, sku: true },
            });
            const productName = product?.name || item.name || 'Producto';
            stockErrors.push(
              `${productName}${product?.sku ? ` (${product.sku})` : ''}: cantidad solicitada ${requestedQty}, disponible ${availableStock}`
            );
          }
        }

        const itemSubtotal = parseFloat(item.subtotal?.toString() || '0');
        const itemTax = parseFloat(item.tax?.toString() || '0');
        subtotal += itemSubtotal;
        tax += itemTax;
      }

      // Si hay errores de stock, retornar error
      if (stockErrors.length > 0) {
        return NextResponse.json<ApiResponse>(
          {
            ok: false,
            error: `Stock insuficiente:\n${stockErrors.join('\n')}`,
          },
          { status: 400 }
        );
      }

      const total = subtotal + tax;
      const finalTotal = Number(total.toFixed(2));

      // Generar folio para la venta
      const { serie: saleSerie, folio: saleFolio } = await getNextFolio(
        tenant.id,
        effectiveBranchId,
        'SALES'
      );

      // Crear la venta en una transacción
      sale = await prisma.$transaction(async (tx) => {
        // Crear la venta
        const newSale = await tx.sale.create({
          data: {
            tenantId: tenant.id,
            branchId: effectiveBranchId,
            customerId,
            userId: tenantUserId,
            cashboxSessionId: null, // No requerir caja activa para facturas manuales
            serie: saleSerie,
            folio: saleFolio,
            status: 'CLOSED',
            subtotal,
            tax,
            discount: 0,
            total: finalTotal,
            createdAt: parseFechaCreacion(fechaCreacion),
            saleItems: {
              create: items.map((item: any) => ({
                tenantId: tenant.id,
                productId: item.productId || null,
                sku: item.sku || null,
                name: item.name || null,
                qty: item.qty || 0,
                price: item.price || 0,
                total: item.subtotal || 0,
              })),
            },
            payments: {
              create: [
                {
                  tenantId: tenant.id,
                  method: 'TRANSFER', // Método por defecto para facturas manuales
                  amount: finalTotal,
                },
              ],
            },
          },
          include: {
            saleItems: {
              include: {
                product: true,
              },
            },
            customer: true,
            branch: true,
          },
        });

        // Descontar stock de productos (solo si es un producto con ID, no un concepto libre)
        for (const item of items) {
          if (item.productId) {
            // Buscar el stock del producto en la sucursal
            const stock = await tx.productStock.findFirst({
              where: {
                productId: item.productId,
                branchId: effectiveBranchId,
                tenantId: tenant.id,
              },
            });

            if (stock) {
              // Actualizar el stock existente
              await tx.productStock.update({
                where: {
                  id: stock.id,
                },
                data: {
                  stock: {
                    decrement: parseFloat(item.qty?.toString() || '0'),
                  },
                },
              });
            }
          }
        }

        return newSale;
      });
    }

    // Obtener cliente y sucursal de la venta (ya sea nueva o existente)
    const customer = sale.customer;
    const branch = sale.branch;
    const effectiveCustomerId = customerId || sale.customerId!;
    // Usar branchId de la venta si existe, o el effectiveBranchId calculado anteriormente
    const finalBranchId = sale.branchId || effectiveBranchId;

    if (!customer) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'La venta no tiene un cliente asociado' },
        { status: 400 }
      );
    }

    // Validar cliente para facturación
    const customerValidation = validateCustomerForInvoicing(customer);
    if (!customerValidation.isValid) {
      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error: `El cliente no tiene datos válidos de facturación: ${customerValidation.errors.join(', ')}`,
        },
        { status: 400 }
      );
    }

    // Ahora timbrar la factura reutilizando la lógica del endpoint de stamp
    // Obtener configuración de billing (ya validada arriba)
    const pacApiKey = process.env.FACTURALO_API_KEY;
    if (!pacApiKey) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'No hay API key del PAC configurada en el servidor' },
        { status: 500 }
      );
    }

    // Obtener emisor activo
    const emitter = await prisma.tenantEmitter.findFirst({
      where: {
        tenantId: tenant.id,
        isActive: true,
      },
    });

    if (!emitter) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'No hay un emisor activo configurado' },
        { status: 400 }
      );
    }

    if (!emitter.cerPem || !emitter.keyPem || !emitter.noCertificado) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'El emisor activo no tiene certificados CSD configurados' },
        { status: 400 }
      );
    }

    // Verificar disponibilidad de timbres antes de proceder
    const availability = await getStampAvailability(tenant.id);
    if (!availability.hasStamps) {
      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error: availability.message || 'No hay timbres disponibles para timbrar la factura',
          needsStamps: true
        },
        { status: 403 }
      );
    }

    // Validar que la venta esté lista para timbrar
    const saleValidation = await validateSaleForStamping(sale.id, tenant.id);
    if (!saleValidation.valid) {
      // La venta ya está creada, retornar saleId para permitir reintento
      return NextResponse.json<ApiResponse<{ saleId: string; canRetry: boolean }>>(
        {
          ok: false,
          error: saleValidation.error || 'La venta no puede ser timbrada',
          data: {
            saleId: sale.id,
            canRetry: true,
          },
        },
        { status: 400 }
      );
    }

    // Validar que los productos tengan Clave SAT
    const itemsValidation = await validateSaleItemsForInvoicing(sale.id, tenant.id);
    if (!itemsValidation.isValid) {
      // La venta ya está creada, retornar saleId para permitir reintento después de corregir productos
      return NextResponse.json<ApiResponse<{ saleId: string; canRetry: boolean }>>(
        {
          ok: false,
          error: itemsValidation.message || 'Algunos productos no tienen Clave SAT configurada',
          data: {
            saleId: sale.id,
            canRetry: true,
          },
        },
        { status: 400 }
      );
    }

    // Construir request desde la venta
    const stampBody = await buildStampRequestFromSale(sale.id, tenant.id, {
      customerId: effectiveCustomerId,
      usoCFDI: usoCFDI,
      fechaEmision: fechaEmision,
    });

    // Sobrescribir metodoPago y formaPago con los valores del formulario
    stampBody.metodoPago = metodoPago;
    if (formaPago) {
      stampBody.formaPago = formaPago;
    }

    // Validar la request completa
    const validationErrors = validateStampRequestFull(stampBody);
    if (validationErrors.length > 0) {
      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error: 'Errores de validación',
          data: { errors: validationErrors },
        },
        { status: 400 }
      );
    }

    // Agregar fecha de emisión si se proporciona
    if (fechaEmision && !stampBody.fecha) {
      stampBody.fecha = fechaEmision;
    }

    // Verificar si el cliente es Público General
    const isPublicCustomer = customer.isSystem === true || customer.taxId?.toUpperCase() === 'XAXX010101000';

    // Generar folio para la factura
    const { serie, folio } = await getNextFolio(
      tenant.id,
      finalBranchId,
      'INVOICES',
      serieId // Opcional: ID de la serie específica desde el frontend
    );

    // Actualizar body con serie y folio generados
    stampBody.serie = serie;
    stampBody.folio = folio;

    // Construir el CFDI
    const cfdi = buildCfdiFromRequest(stampBody, {
      rfc: emitter.rfc,
      razonSocial: emitter.razonSocial,
      regimenFiscal: emitter.regimenFiscal,
      domicilioFiscal: emitter.domicilioFiscal,
    }, {
      isPublicCustomer,
    });

    // Desencriptar certificados
    const cerPem = decrypt(emitter.cerPem);
    const keyPem = decrypt(emitter.keyPem);

    // Timbrar el CFDI
    const timbradoResult = await timbrarCfdi({
      apikey: pacApiKey,
      cfdi,
      keyPem,
      cerPem,
      noCertificado: emitter.noCertificado,
    });

    if (!timbradoResult.ok) {
      console.error('[PAC FacturaloPlus] Timbrado fallido', {
        error: timbradoResult.error,
        errorCode: timbradoResult.errorCode,
        pacResponse: timbradoResult.pacResponse,
        saleId: sale.id,
      });

      // Crear factura con estado PENDING_STAMP cuando falla el timbrado
      const pendingInvoice = await prisma.invoice.create({
        data: {
          tenantId: tenant.id,
          emitterId: emitter.id,
          branchId: finalBranchId,
          saleId: sale.id,
          uuid: null, // Sin UUID hasta que se timbre
          serie: stampBody.serie || null,
          folio: stampBody.folio || null,
          tipoComprobante: stampBody.tipoDeComprobante || 'I',
          rfcReceptor: stampBody.receptor.rfc.toUpperCase(),
          nombreReceptor: stampBody.receptor.nombre,
          fecha: fechaEmision ? new Date(fechaEmision) : new Date(),
          lugarExpedicion: emitter.domicilioFiscal,
          subtotal: parseFloat(cfdi.Comprobante.SubTotal || '0'),
          descuento: cfdi.Comprobante.Descuento ? parseFloat(cfdi.Comprobante.Descuento) : null,
          total: parseFloat(cfdi.Comprobante.Total || '0'),
          moneda: cfdi.Comprobante.Moneda || 'MXN',
          metodoPago: stampBody.metodoPago || null,
          formaPago: stampBody.formaPago || null,
          condicionesPago: cfdi.Comprobante.CondicionesDePago || null,
          exportacion: cfdi.Comprobante.Exportacion || null,
          xmlBase64: null, // Sin XML hasta que se timbre
          selloDigital: null,
          selloSAT: null,
          cadenaOriginal: null,
          noCertificadoEmisor: emitter.noCertificado || null,
          noCertificadoSAT: null,
          fechaTimbrado: null,
          status: 'PENDING_STAMP',
          receptor: {
            create: {
              rfc: stampBody.receptor.rfc.toUpperCase(),
              nombre: stampBody.receptor.nombre,
              regimenFiscal: stampBody.receptor.regimenFiscal,
              usoCFDI: stampBody.receptor.usoCFDI,
              domicilioFiscal: stampBody.receptor.domicilioFiscal,
            },
          },
          concepts: {
            create: stampBody.conceptos.map((concepto, index) => {
              const base = concepto.cantidad * concepto.valorUnitario - (concepto.descuento || 0);

              return {
                position: index,
                claveProdServ: concepto.claveProdServ,
                noIdentificacion: concepto.noIdentificacion || null,
                cantidad: concepto.cantidad,
                claveUnidad: concepto.claveUnidad,
                unidad: concepto.unidad || null,
                descripcion: concepto.descripcion,
                valorUnitario: concepto.valorUnitario,
                importe: base,
                descuento: concepto.descuento || null,
                objetoImp: concepto.objetoImp || '02', // Por defecto '02' (gravado) si no se especifica
                taxes: concepto.impuestos ? {
                  create: [
                    // Traslados
                    ...(concepto.impuestos.traslados || []).map(traslado => {
                      let importe: number | null = null;

                      // Calcular importe según tipoFactor
                      if (traslado.tipoFactor === 'Tasa' && traslado.tasaOCuota) {
                        const tasa = parseFloat(traslado.tasaOCuota);
                        importe = base * tasa;
                      } else if (traslado.tipoFactor === 'Cuota' && traslado.tasaOCuota) {
                        importe = parseFloat(traslado.tasaOCuota);
                      } else if (traslado.tipoFactor === 'Exento') {
                        importe = 0;
                      }

                      return {
                        tipo: 'TRASLADO' as const,
                        base: base,
                        impuesto: traslado.impuesto,
                        tipoFactor: traslado.tipoFactor,
                        tasaOCuota: traslado.tasaOCuota || null,
                        importe: importe,
                      };
                    }),
                    // Retenciones
                    ...(concepto.impuestos.retenciones || []).map(retencion => {
                      let importe: number | null = null;

                      if (retencion.tipoFactor === 'Tasa' && retencion.tasaOCuota) {
                        const tasa = parseFloat(retencion.tasaOCuota);
                        importe = base * tasa;
                      } else if (retencion.tipoFactor === 'Cuota' && retencion.tasaOCuota) {
                        importe = parseFloat(retencion.tasaOCuota);
                      } else if (retencion.tipoFactor === 'Exento') {
                        importe = 0;
                      }

                      return {
                        tipo: 'RETENCION' as const,
                        base: base,
                        impuesto: retencion.impuesto,
                        tipoFactor: retencion.tipoFactor,
                        tasaOCuota: retencion.tasaOCuota || null,
                        importe: importe,
                      };
                    }),
                  ],
                } : undefined,
              };
            }),
          },
        },
        include: {
          sale: {
            select: {
              id: true,
              serie: true,
              folio: true,
            }
          },
        },
      });

      // Retornar error con invoiceId y saleId para permitir reintento
      return NextResponse.json<ApiResponse<{ invoiceId: string; saleId: string; canRetry: boolean }>>(
        {
          ok: false,
          error: timbradoResult.error || 'Error al timbrar el CFDI',
          message: timbradoResult.errorCode,
          data: {
            invoiceId: pendingInvoice.id,
            saleId: sale.id,
            canRetry: true,
            pacResponse: timbradoResult.pacResponse,
          },
        },
        { status: 400 }
      );
    }

    // Convertir la fecha del CFDI a Date
    const fechaStr = cfdi.Comprobante.Fecha || new Date().toISOString();
    const fecha = new Date(fechaStr);

    // Extraer datos adicionales del XML timbrado
    const xmlString = timbradoResult.xmlString ||
      (timbradoResult.xmlBase64
        ? Buffer.from(timbradoResult.xmlBase64, 'base64').toString('utf-8')
        : '');

    const xmlData = extractXmlData(xmlString);

    // Convertir fechaTimbrado a Date si existe
    let fechaTimbrado: Date | null = null;
    if (xmlData.fechaTimbrado) {
      try {
        fechaTimbrado = new Date(xmlData.fechaTimbrado);
        if (isNaN(fechaTimbrado.getTime())) {
          fechaTimbrado = null;
        }
      } catch {
        fechaTimbrado = null;
      }
    }

    // Generar campos adicionales
    const cfdiTotal = parseFloat(cfdi.Comprobante.Total || '0');
    const totalConLetra = numeroALetras(cfdiTotal);

    // Generar QR Code
    const qrCodeBase64 = await generateQRCodeBase64(
      timbradoResult.uuid!,
      emitter.rfc,
      stampBody.receptor.rfc.toUpperCase(),
      cfdi.Comprobante.Total || '0',
      xmlData.selloDigital || ''
    );

    // Generar cadena original
    const cadenaOriginal = await generateCadenaOriginal(xmlString);

    // Si hay una factura pendiente, actualizarla; si no, crear una nueva
    let invoice;
    if (existingInvoice) {
      // Actualizar factura pendiente con datos del timbrado
      invoice = await prisma.invoice.update({
        where: { id: existingInvoice.id },
        data: {
          uuid: timbradoResult.uuid!,
          xmlBase64: timbradoResult.xmlBase64!,
          selloDigital: xmlData.selloDigital || null,
          selloSAT: xmlData.selloSAT || null,
          cadenaOriginal: cadenaOriginal,
          noCertificadoSAT: xmlData.noCertificadoSAT || null,
          fechaTimbrado: fechaTimbrado,
          totalConLetra: totalConLetra,
          qrCodeBase64: qrCodeBase64,
          status: 'ACTIVE',
        },
        include: {
          sale: {
            select: {
              id: true,
              serie: true,
              folio: true,
            }
          },
        },
      });
    } else {
      // Crear nueva factura timbrada
      invoice = await prisma.invoice.create({
        data: {
          tenantId: tenant.id,
          emitterId: emitter.id,
          branchId: finalBranchId,
          saleId: sale.id,
          uuid: timbradoResult.uuid!,
          serie: stampBody.serie || null,
          folio: stampBody.folio || null,
          tipoComprobante: stampBody.tipoDeComprobante || 'I',
          rfcReceptor: stampBody.receptor.rfc.toUpperCase(),
          nombreReceptor: stampBody.receptor.nombre,
          fecha: fecha,
          lugarExpedicion: cfdi.Comprobante.LugarExpedicion || emitter.domicilioFiscal,
          subtotal: parseFloat(cfdi.Comprobante.SubTotal || '0'),
          descuento: cfdi.Comprobante.Descuento ? parseFloat(cfdi.Comprobante.Descuento) : null,
          total: parseFloat(cfdi.Comprobante.Total || '0'),
          moneda: cfdi.Comprobante.Moneda || 'MXN',
          metodoPago: cfdi.Comprobante.MetodoPago || null,
          formaPago: cfdi.Comprobante.FormaPago || null,
          condicionesPago: cfdi.Comprobante.CondicionesDePago || null,
          exportacion: cfdi.Comprobante.Exportacion || null,
          xmlBase64: timbradoResult.xmlBase64!,
          selloDigital: xmlData.selloDigital || null,
          selloSAT: xmlData.selloSAT || null,
          cadenaOriginal: cadenaOriginal,
          noCertificadoEmisor: xmlData.noCertificadoEmisor || emitter.noCertificado || null,
          noCertificadoSAT: xmlData.noCertificadoSAT || null,
          fechaTimbrado: fechaTimbrado,
          totalConLetra: totalConLetra,
          qrCodeBase64: qrCodeBase64,
          status: 'ACTIVE',
          receptor: {
            create: {
              rfc: stampBody.receptor.rfc.toUpperCase(),
              nombre: stampBody.receptor.nombre,
              regimenFiscal: stampBody.receptor.regimenFiscal,
              usoCFDI: stampBody.receptor.usoCFDI,
              domicilioFiscal: stampBody.receptor.domicilioFiscal,
            },
          },
          concepts: {
            create: stampBody.conceptos.map((concepto, index) => {
              const base = concepto.cantidad * concepto.valorUnitario - (concepto.descuento || 0);

              return {
                position: index,
                claveProdServ: concepto.claveProdServ,
                noIdentificacion: concepto.noIdentificacion || null,
                cantidad: concepto.cantidad,
                claveUnidad: concepto.claveUnidad,
                unidad: concepto.unidad || null,
                descripcion: concepto.descripcion,
                valorUnitario: concepto.valorUnitario,
                importe: base,
                descuento: concepto.descuento || null,
                objetoImp: concepto.objetoImp || '02', // Por defecto '02' (gravado) si no se especifica
                taxes: concepto.impuestos ? {
                  create: [
                    // Traslados
                    ...(concepto.impuestos.traslados || []).map(traslado => {
                      let importe: number | null = null;

                      // Calcular importe según tipoFactor
                      if (traslado.tipoFactor === 'Tasa' && traslado.tasaOCuota) {
                        const tasa = parseFloat(traslado.tasaOCuota);
                        importe = base * tasa;
                      } else if (traslado.tipoFactor === 'Cuota' && traslado.tasaOCuota) {
                        importe = parseFloat(traslado.tasaOCuota);
                      } else if (traslado.tipoFactor === 'Exento') {
                        importe = 0;
                      }

                      return {
                        tipo: 'TRASLADO' as const,
                        base: base,
                        impuesto: traslado.impuesto,
                        tipoFactor: traslado.tipoFactor,
                        tasaOCuota: traslado.tasaOCuota || null,
                        importe: importe,
                      };
                    }),
                    // Retenciones
                    ...(concepto.impuestos.retenciones || []).map(retencion => {
                      let importe: number | null = null;

                      if (retencion.tipoFactor === 'Tasa' && retencion.tasaOCuota) {
                        const tasa = parseFloat(retencion.tasaOCuota);
                        importe = base * tasa;
                      } else if (retencion.tipoFactor === 'Cuota' && retencion.tasaOCuota) {
                        importe = parseFloat(retencion.tasaOCuota);
                      } else if (retencion.tipoFactor === 'Exento') {
                        importe = 0;
                      }

                      return {
                        tipo: 'RETENCION' as const,
                        base: base,
                        impuesto: retencion.impuesto,
                        tipoFactor: retencion.tipoFactor,
                        tasaOCuota: retencion.tasaOCuota || null,
                        importe: importe,
                      };
                    }),
                  ],
                } : undefined,
              };
            }),
          },
        },
        include: {
          sale: {
            select: {
              id: true,
              serie: true,
              folio: true,
            }
          },
        },
      });
    }

    // Marcar la venta como facturada después de crear/actualizar factura exitosamente
    await prisma.sale.update({
      where: { id: sale.id },
      data: { isInvoiced: true },
    });

    // Consumir el timbre después de timbrar exitosamente
    const consumeResult = await consumeStamp(tenant.id, invoice.id);
    if (!consumeResult.ok) {
      console.error('[CREATE_MANUAL] Error consuming stamp:', consumeResult.error);
      // No bloquear, solo loggear - la factura ya fue timbrada exitosamente
      // Pero es importante registrar el error para debugging
    }

    // Retornar la factura timbrada (tanto si se actualizó como si se creó)
    return NextResponse.json<ApiResponse<{ invoice: InvoiceResponse; sale: any }>>(
      {
        ok: true,
        data: {
          invoice: toInvoiceResponse(invoice),
          sale: {
            id: sale.id,
            serie: sale.serie,
            folio: sale.folio,
            total: sale.total.toString(),
          },
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Error creando factura manual:', error);
    return NextResponse.json<ApiResponse>(
      {
        ok: false,
        error: error.message || 'Error interno del servidor',
      },
      { status: 500 }
    );
  }
}
