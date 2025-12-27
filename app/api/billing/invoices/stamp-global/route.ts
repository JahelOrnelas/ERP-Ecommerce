import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, getSessionFromRequest } from '@/lib/auth/session';
import { getActiveBranchFromSession, getDefaultBranch } from '@/lib/auth/branch-context';
import { decrypt } from '@/lib/billing/encryption';
import { buildCfdiFromRequest } from '@/lib/billing/cfdi-builder';
import { validateStampRequestFull } from '@/lib/billing/cfdi-validation';
import { timbrarCfdi } from '@/lib/billing/pac-facturalo';
import {
  buildGlobalConceptsFromSales,
  validateSalesForGlobalInvoicing,
} from '@/lib/billing/global-invoice-helper';
import { validateSaleItemsForInvoicing } from '@/lib/billing/validate-sale-items';
import { extractXmlData } from '@/lib/billing/xml-parser';
import {
  numeroALetras,
  generateQRCodeBase64,
  generateCadenaOriginal,
} from '@/lib/billing/cfdi-utils';
import { getStampAvailability, consumeStamp } from '@/lib/billing/stamp-limits';
import type { StampInvoiceRequest, InvoiceResponse, ApiResponse } from '@/lib/billing/types';
import { getNextFolio } from '@/lib/folio/folio-service';

/**
 * POST /api/billing/invoices/stamp-global
 * Timbrar una factura global con múltiples ventas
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

    // Obtener configuración de billing
    const billingConfig = await prisma.tenantBillingConfig.findUnique({
      where: { tenantId: tenant.id },
    });

    if (!billingConfig) {
      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error: 'La facturación no está configurada. Configure primero los datos de facturación.',
        },
        { status: 400 }
      );
    }

    if (!billingConfig.isEnabled) {
      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error: 'La facturación no está habilitada para este negocio',
        },
        { status: 400 }
      );
    }

    // Obtener API Key global del entorno
    const pacApiKey = process.env.FACTURALO_API_KEY;
    if (!pacApiKey) {
      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error: 'No hay API key del PAC configurada en el servidor',
        },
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
        {
          ok: false,
          error: 'No hay un emisor activo configurado',
        },
        { status: 400 }
      );
    }

    if (!emitter.cerPem || !emitter.keyPem || !emitter.noCertificado) {
      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error: 'El emisor activo no tiene certificados CSD configurados',
        },
        { status: 400 }
      );
    }

    // Verificar vigencia del certificado
    if (emitter.certValidTo && new Date(emitter.certValidTo) < new Date()) {
      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error:
            'El certificado CSD del emisor ha expirado. Por favor, actualice los certificados.',
        },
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
    const { saleIds, fechaEmision, serieId, periodicidad, meses, anio: anioRaw } = bodyRaw;

    // Asegurar que anio sea string
    const anio = anioRaw ? String(anioRaw) : new Date().getFullYear().toString();

    if (!saleIds || !Array.isArray(saleIds) || saleIds.length === 0) {
      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error: 'Debe proporcionar al menos una venta para facturar',
        },
        { status: 400 }
      );
    }

    if (saleIds.length === 1) {
      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error: 'Para facturar una sola venta use el endpoint de facturación individual',
        },
        { status: 400 }
      );
    }

    // Validar que todas las ventas sean facturables
    const validation = await validateSalesForGlobalInvoicing(saleIds, tenant.id);
    if (!validation.valid) {
      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error: validation.error || 'Error al validar las ventas',
          data: { invalidSales: validation.invalidSales },
        },
        { status: 400 }
      );
    }

    // Obtener todas las ventas con sus items y productos
    const sales = await prisma.sale.findMany({
      where: {
        id: { in: saleIds },
        tenantId: tenant.id,
      },
      include: {
        saleItems: {
          include: {
            product: {
              select: {
                id: true,
                sku: true,
                name: true,
                claveSat: true,
                hasTax: true,
                ivaRate: true,
                iepsRate: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: 'asc', // Ordenar por fecha de creación
      },
    });

    if (sales.length !== saleIds.length) {
      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error: 'Algunas ventas no fueron encontradas',
        },
        { status: 404 }
      );
    }

    // NO validar Claves SAT de productos individuales en facturas globales
    // porque cada venta completa se convierte en un concepto con clave SAT genérica
    // (84111505 - Servicio de venta al público)

    // Obtener o crear cliente Público General
    let publicCustomer = await prisma.customer.findFirst({
      where: {
        tenantId: tenant.id,
        isSystem: true,
        name: 'PÚBLICO GENERAL',
      },
    });

    if (!publicCustomer) {
      publicCustomer = await prisma.customer.create({
        data: {
          tenantId: tenant.id,
          name: 'PÚBLICO GENERAL',
          email: null,
          phone: null,
          taxId: 'XAXX010101000',
          isSystem: true,
          usoCFDI: 'S01',
          regimenFiscal: '616',
          postalCode: '00000', // Código postal genérico para público general
        },
      });
    }

    // Asegurar que el cliente público general tenga código postal válido
    if (!publicCustomer.postalCode) {
      publicCustomer = await prisma.customer.update({
        where: { id: publicCustomer.id },
        data: { postalCode: '00000' },
      });
    }

    // Obtener sucursal activa de la sesión
    const session = await getSessionFromRequest(request);
    let activeBranch = session ? await getActiveBranchFromSession(session) : null;
    if (!activeBranch) {
      activeBranch = await getDefaultBranch(tenant.id);
    }

    if (!activeBranch) {
      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error: 'No se pudo determinar la sucursal activa',
        },
        { status: 400 }
      );
    }

    // Validar que todas las ventas sean de la sucursal activa
    const salesFromDifferentBranch = sales.filter(sale => sale.branchId !== activeBranch!.id);
    if (salesFromDifferentBranch.length > 0) {
      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error: 'Todas las ventas deben ser de la sucursal activa',
          data: { invalidSales: salesFromDifferentBranch.map(s => s.id) },
        },
        { status: 400 }
      );
    }

    // Construir conceptos desde las ventas
    const conceptos = await buildGlobalConceptsFromSales(sales);

    // Usar la sucursal activa
    const branchId = activeBranch.id;

    // Generar folio para la factura
    const { serie, folio } = await getNextFolio(
      tenant.id,
      branchId,
      'INVOICES',
      serieId
    );

    // Construir receptor (siempre Público General)
    const receptor = {
      rfc: publicCustomer.taxId || 'XAXX010101000',
      nombre: publicCustomer.name,
      domicilioFiscal: publicCustomer.postalCode || '00000',
      regimenFiscal: publicCustomer.regimenFiscal || '616',
      usoCFDI: 'S01', // Sin efectos fiscales
    };

    // Determinar forma de pago (usar efectivo por defecto para facturas globales)
    const formaPago = '01'; // Efectivo
    const metodoPago = 'PUE'; // Pago en Una Exhibición

    // Construir request de timbrado
    const stampRequest: StampInvoiceRequest = {
      receptor,
      conceptos,
      formaPago,
      metodoPago,
      tipoDeComprobante: 'I', // Ingreso
      serie,
      folio,
    };

    // Agregar fecha de emisión si se proporciona
    if (fechaEmision) {
      stampRequest.fecha = fechaEmision;
    }

    // Validar la request completa
    const validationErrors = validateStampRequestFull(stampRequest);
    if (validationErrors.length > 0) {
      return NextResponse.json<ApiResponse<{ errors: typeof validationErrors }>>(
        {
          ok: false,
          error: 'Errores de validación',
          data: { errors: validationErrors },
        },
        { status: 400 }
      );
    }

    // Construir el CFDI
    const cfdi = buildCfdiFromRequest(
      stampRequest,
      {
        rfc: emitter.rfc,
        razonSocial: emitter.razonSocial,
        regimenFiscal: emitter.regimenFiscal,
        domicilioFiscal: emitter.domicilioFiscal,
      },
      {
        isPublicCustomer: true, // Siempre es público general
      }
    );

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
      });

      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error: timbradoResult.error || 'Error al timbrar el CFDI',
          message: timbradoResult.errorCode,
          data: {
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
    const xmlString =
      timbradoResult.xmlString ||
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
    const total = parseFloat(cfdi.Comprobante.Total || '0');
    const totalConLetra = numeroALetras(total);

    // Generar QR Code
    const qrCodeBase64 = await generateQRCodeBase64(
      timbradoResult.uuid!,
      emitter.rfc,
      receptor.rfc.toUpperCase(),
      cfdi.Comprobante.Total || '0',
      xmlData.selloDigital || ''
    );

    // Generar cadena original
    const cadenaOriginal = await generateCadenaOriginal(xmlString);

    // Guardar la factura en la base de datos con InvoiceGlobalData
    const invoice = await prisma.invoice.create({
      data: {
        tenantId: tenant.id,
        emitterId: emitter.id,
        branchId: branchId,
        saleId: null, // Factura global no tiene una venta específica
        uuid: timbradoResult.uuid!,
        serie: stampRequest.serie || null,
        folio: stampRequest.folio || null,
        tipoComprobante: 'I',
        rfcReceptor: receptor.rfc.toUpperCase(),
        nombreReceptor: receptor.nombre,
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
        // Crear receptor
        receptor: {
          create: {
            rfc: receptor.rfc.toUpperCase(),
            nombre: receptor.nombre,
            regimenFiscal: receptor.regimenFiscal,
            usoCFDI: receptor.usoCFDI,
            domicilioFiscal: receptor.domicilioFiscal,
          },
        },
        // Crear conceptos con sus impuestos
        concepts: {
          create: conceptos.map((concepto, index) => ({
            position: index,
            claveProdServ: concepto.claveProdServ,
            noIdentificacion: concepto.noIdentificacion || null,
            cantidad: concepto.cantidad,
            claveUnidad: concepto.claveUnidad,
            unidad: concepto.unidad || null,
            descripcion: concepto.descripcion,
            valorUnitario: concepto.valorUnitario,
            importe:
              concepto.cantidad * concepto.valorUnitario - (concepto.descuento || 0),
            descuento: concepto.descuento || null,
            objetoImp: concepto.objetoImp,
            // Crear impuestos del concepto
            taxes: {
              create: [
                // Traslados
                ...(concepto.impuestos?.traslados || []).map((traslado) => {
                  const base =
                    concepto.cantidad * concepto.valorUnitario - (concepto.descuento || 0);
                  let importe: number | null = null;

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
                ...(concepto.impuestos?.retenciones || []).map((retencion) => {
                  const base =
                    concepto.cantidad * concepto.valorUnitario - (concepto.descuento || 0);
                  let importe: number | null = null;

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
        // Crear InvoiceGlobalData
        globalData: {
          create: {
            periodicidad: periodicidad || 'Mensual',
            meses: meses || '',
            anio: anio, // Ya está garantizado como string arriba
          },
        },
      },
    });

    // Marcar todas las ventas como facturadas
    await prisma.sale.updateMany({
      where: {
        id: { in: saleIds },
        tenantId: tenant.id,
      },
      data: {
        isInvoiced: true,
      },
    });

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
        message: 'Factura global timbrada correctamente',
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error timbrando factura global:', error);
    return NextResponse.json<ApiResponse>(
      {
        ok: false,
        error: 'Error al timbrar la factura global',
      },
      { status: 500 }
    );
  }
}
