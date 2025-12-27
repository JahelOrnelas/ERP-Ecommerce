import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, getSessionFromRequest, requirePermission } from '@/lib/auth/session';
import { getActiveBranchFromSession, getDefaultBranch } from '@/lib/auth/branch-context';
import { validateBillingAccess } from '@/lib/plan-limits/validate-module-access';
import { decrypt } from '@/lib/billing/encryption';
import { buildCfdiFromRequest } from '@/lib/billing/cfdi-builder';
import { validateStampRequestFull } from '@/lib/billing/cfdi-validation';
import { timbrarCfdi } from '@/lib/billing/pac-facturalo';
import { buildStampRequestFromSale, validateSaleForStamping } from '@/lib/billing/sale-to-cfdi';
import { validateCustomerForInvoicing } from '@/lib/billing/validate-customer';
import { validateSaleItemsForInvoicing } from '@/lib/billing/validate-sale-items';
import { extractXmlData } from '@/lib/billing/xml-parser';
import { numeroALetras, generateQRCodeBase64, generateCadenaOriginal } from '@/lib/billing/cfdi-utils';
import { getStampAvailability, consumeStamp } from '@/lib/billing/stamp-limits';
import type { StampInvoiceRequest, InvoiceResponse, ApiResponse } from '@/lib/billing/types';
import { getNextFolio } from '@/lib/folio/folio-service';

/**
 * POST /api/billing/invoices/stamp
 * Timbrar una nueva factura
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

    // Validar permiso para timbrar facturas
    const permissionError = await requirePermission(request, 'BILLING_STAMP');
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
        { ok: false, error: 'La facturaciรณn no estรก configurada. Configure primero los datos de facturaciรณn.' },
        { status: 400 }
      );
    }

    if (!billingConfig.isEnabled) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'La facturaciรณn no estรก habilitada para este negocio' },
        { status: 400 }
      );
    }

    // Obtener API Key global del entorno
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

    // Verificar vigencia del certificado
    if (emitter.certValidTo && new Date(emitter.certValidTo) < new Date()) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'El certificado CSD del emisor ha expirado. Por favor, actualice los certificados.' },
        { status: 400 }
      );
    }

    // Verificar disponibilidad de timbres
    const availability = await getStampAvailability(tenant.id);
    if (!availability.hasStamps) {
      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error: availability.message || 'No hay timbres disponibles',
          needsStamps: true
        },
        { status: 403 }
      );
    }

    // Parsear body
    const bodyRaw = await request.json();

    let body: StampInvoiceRequest;

    // Si viene saleId sin receptor/conceptos, construir automรกticamente desde la venta
    if (bodyRaw.saleId && !bodyRaw.receptor && !bodyRaw.conceptos) {
      // Validar que la venta estรฉ lista para timbrar
      const saleValidation = await validateSaleForStamping(bodyRaw.saleId, tenant.id);
      if (!saleValidation.valid) {
        return NextResponse.json<ApiResponse>(
          { ok: false, error: saleValidation.error || 'La venta no puede ser timbrada' },
          { status: 400 }
        );
      }

      // Obtener el cliente de la venta para validarlo
      const sale = await prisma.sale.findFirst({
        where: {
          id: bodyRaw.saleId,
          tenantId: tenant.id,
        },
        include: {
          customer: true,
        },
      });

      if (!sale?.customer) {
        return NextResponse.json<ApiResponse>(
          { ok: false, error: 'La venta no tiene un cliente asociado' },
          { status: 400 }
        );
      }

      // Validar datos del cliente
      const customerValidation = validateCustomerForInvoicing(sale.customer);
      if (!customerValidation.isValid) {
        return NextResponse.json<ApiResponse<{ errors: string[] }>>(
          {
            ok: false,
            error: 'El cliente no tiene datos vรกlidos de facturaciรณn',
            data: { errors: customerValidation.errors },
          },
          { status: 400 }
        );
      }

      // Validar que los productos tengan Clave SAT
      const itemsValidation = await validateSaleItemsForInvoicing(bodyRaw.saleId, tenant.id);
      if (!itemsValidation.isValid) {
        return NextResponse.json<ApiResponse>(
          {
            ok: false,
            error: itemsValidation.message || 'Algunos productos no tienen Clave SAT configurada',
            data: { missingClaveSat: itemsValidation.missingClaveSat },
          },
          { status: 400 }
        );
      }

      // Construir request desde la venta con opciones adicionales
      body = await buildStampRequestFromSale(bodyRaw.saleId, tenant.id, {
        customerId: bodyRaw.customerId,
        usoCFDI: bodyRaw.usoCFDI,
        fechaEmision: bodyRaw.fechaEmision,
      });
    } else {
      // Flujo normal: usar los datos proporcionados manualmente
      body = bodyRaw as StampInvoiceRequest;

      // Si se proporciona saleId, verificar que existe y no tiene factura
      if (body.saleId) {
        const sale = await prisma.sale.findFirst({
          where: {
            id: body.saleId,
            tenantId: tenant.id,
          },
          include: {
            invoice: true,
          },
        });

        if (!sale) {
          return NextResponse.json<ApiResponse>(
            { ok: false, error: 'La venta especificada no existe' },
            { status: 404 }
          );
        }

        if (sale.invoice) {
          return NextResponse.json<ApiResponse>(
            { ok: false, error: `La venta ya tiene una factura asociada (UUID: ${sale.invoice.uuid})` },
            { status: 409 }
          );
        }
      }
    }

    // Validar la request completa
    const validationErrors = validateStampRequestFull(body);
    if (validationErrors.length > 0) {
      return NextResponse.json<ApiResponse<{ errors: typeof validationErrors }>>(
        {
          ok: false,
          error: 'Errores de validaciรณn',
          data: { errors: validationErrors },
        },
        { status: 400 }
      );
    }

    // Agregar fecha de emisiรณn si se proporciona en el body
    if (bodyRaw.fechaEmision && !body.fecha) {
      body.fecha = bodyRaw.fechaEmision;
    }

    // Verificar si el cliente es P?blico General (isSystem === true)
    // Para esto, necesitamos obtener el cliente desde la venta o desde el receptor
    let isPublicCustomer = false;
    if (body.saleId) {
      // Si tenemos saleId, obtener el cliente de la venta
      const saleWithCustomer = await prisma.sale.findFirst({
        where: {
          id: body.saleId,
          tenantId: tenant.id,
        },
        include: {
          customer: true,
        },
      });

      if (saleWithCustomer?.customer) {
        isPublicCustomer = saleWithCustomer.customer.isSystem === true;
      }
    } else {
      // Si no hay saleId, verificar por RFC (XAXX010101000 es P?blico General)
      isPublicCustomer = body.receptor.rfc === 'XAXX010101000';
    }

    // Generar folio para la factura (usar serie específica si se proporciona, o la preferida)
    // Obtener branchId de la venta si existe, o usar la sucursal activa de la sesión
    let branchId: string;
    if (body.saleId) {
      const sale = await prisma.sale.findUnique({
        where: { id: body.saleId },
        select: { branchId: true }
      });
      branchId = sale?.branchId || '';
    } else {
      // Si no hay venta, usar la sucursal activa de la sesión
      const session = await getSessionFromRequest(request);
      let activeBranch = session ? await getActiveBranchFromSession(session) : null;
      if (!activeBranch) {
        activeBranch = await getDefaultBranch(tenant.id);
      }
      branchId = activeBranch?.id || '';
    }

    const { serie, folio } = await getNextFolio(
      tenant.id,
      branchId,
      'INVOICES',
      body.serieId // Opcional: ID de la serie específica desde el frontend
    );

    // Actualizar body con serie y folio generados
    body.serie = serie;
    body.folio = folio;

    // Construir el CFDI
    const cfdi = buildCfdiFromRequest(body, {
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
      // Log detallado para diagnรณstico
      console.error('[PAC FacturaloPlus] Timbrado fallido', {
        error: timbradoResult.error,
        errorCode: timbradoResult.errorCode,
        pacResponse: timbradoResult.pacResponse,
      });

      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error: timbradoResult.error || 'Error al timbrar el CFDI',
          message: timbradoResult.errorCode,
          data: {
            pacResponse: timbradoResult.pacResponse, // incluir respuesta del PAC para depurar
          },
        },
        { status: 400 }
      );
    }

    // Convertir la fecha del CFDI a Date
    // El formato es: "2025-12-08T11:19:45" (sin timezone)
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
        // El formato del SAT es: "2025-12-08T11:19:45"
        fechaTimbrado = new Date(xmlData.fechaTimbrado);
        if (isNaN(fechaTimbrado.getTime())) {
          fechaTimbrado = null;
        }
      } catch {
        fechaTimbrado = null;
      }
    }

    // Generar campos adicionales
    const total = parseFloat(cfdi.Comprobante.Total || '0');
    const totalConLetra = numeroALetras(total);

    // Generar QR Code
    const qrCodeBase64 = await generateQRCodeBase64(
      timbradoResult.uuid!,
      emitter.rfc,
      body.receptor.rfc.toUpperCase(),
      cfdi.Comprobante.Total || '0',
      xmlData.selloDigital || ''
    );

    // Generar cadena original usando @nodecfdi
    const cadenaOriginal = await generateCadenaOriginal(xmlString);

    // Guardar la factura en la base de datos con todos los datos extraídos del XML
    const invoice = await prisma.invoice.create({
      data: {
        tenantId: tenant.id,
        emitterId: emitter.id,
        branchId: branchId,
        saleId: body.saleId || null,
        uuid: timbradoResult.uuid!,
        serie: body.serie || null,
        folio: body.folio || null,
        tipoComprobante: body.tipoDeComprobante || 'I',
        rfcReceptor: body.receptor.rfc.toUpperCase(),
        nombreReceptor: body.receptor.nombre,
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
        // Datos extraídos del XML
        selloDigital: xmlData.selloDigital || null,
        selloSAT: xmlData.selloSAT || null,
        cadenaOriginal: cadenaOriginal,
        noCertificadoEmisor: xmlData.noCertificadoEmisor || emitter.noCertificado || null,
        noCertificadoSAT: xmlData.noCertificadoSAT || null,
        fechaTimbrado: fechaTimbrado,
        // Campos generados
        totalConLetra: totalConLetra,
        qrCodeBase64: qrCodeBase64,
        status: 'ACTIVE',
        // Crear receptor
        receptor: {
          create: {
            rfc: body.receptor.rfc.toUpperCase(),
            nombre: body.receptor.nombre,
            regimenFiscal: body.receptor.regimenFiscal,
            usoCFDI: body.receptor.usoCFDI,
            domicilioFiscal: body.receptor.domicilioFiscal,
          },
        },
        // Crear conceptos con sus impuestos
        concepts: {
          create: body.conceptos.map((concepto, index) => ({
            position: index,
            claveProdServ: concepto.claveProdServ,
            noIdentificacion: concepto.noIdentificacion || null,
            cantidad: concepto.cantidad,
            claveUnidad: concepto.claveUnidad,
            unidad: concepto.unidad || null,
            descripcion: concepto.descripcion,
            valorUnitario: concepto.valorUnitario,
            importe: concepto.cantidad * concepto.valorUnitario - (concepto.descuento || 0),
            descuento: concepto.descuento || null,
            objetoImp: concepto.objetoImp,
            // Crear impuestos del concepto
            taxes: {
              create: [
                // Traslados
                ...(concepto.impuestos?.traslados || []).map(traslado => {
                  const base = concepto.cantidad * concepto.valorUnitario - (concepto.descuento || 0);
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
                    base,
                    impuesto: traslado.impuesto,
                    tipoFactor: traslado.tipoFactor,
                    tasaOCuota: traslado.tasaOCuota || null,
                    importe,
                  };
                }),
                // Retenciones
                ...(concepto.impuestos?.retenciones || []).map(retencion => {
                  const base = concepto.cantidad * concepto.valorUnitario - (concepto.descuento || 0);
                  let importe: number | null = null;

                  // Calcular importe según tipoFactor
                  if (retencion.tipoFactor === 'Tasa' && retencion.tasaOCuota) {
                    const tasa = parseFloat(retencion.tasaOCuota);
                    importe = base * tasa;
                  } else if (retencion.tipoFactor === 'Cuota' && retencion.tasaOCuota) {
                    importe = parseFloat(retencion.tasaOCuota);
                  }

                  return {
                    tipo: 'RETENCION' as const,
                    base,
                    impuesto: retencion.impuesto,
                    tipoFactor: retencion.tipoFactor,
                    tasaOCuota: retencion.tasaOCuota || null,
                    importe,
                  };
                }),
              ],
            },
          })),
        },
      },
    });

    // Si hay venta asociada, marcarla como facturada
    if (body.saleId) {
      await prisma.sale.update({
        where: { id: body.saleId },
        data: { isInvoiced: true },
      });
    }

    // Consumir el timbre
    const consumeResult = await consumeStamp(tenant.id, invoice.id);
    if (!consumeResult.ok) {
      console.error('Error consuming stamp:', consumeResult.error);
      // No bloquear, solo loggear - la factura ya fue timbrada exitosamente
    }

    const response: InvoiceResponse = {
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
    };

    return NextResponse.json<ApiResponse<InvoiceResponse>>(
      {
        ok: true,
        data: response,
        message: 'Factura timbrada correctamente',
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error timbrando factura:', error);
    return NextResponse.json<ApiResponse>(
      { ok: false, error: 'Error al timbrar la factura' },
      { status: 500 }
    );
  }
}

