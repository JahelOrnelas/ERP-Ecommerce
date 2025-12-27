/**
 * Helper para timbrar facturas desde el POS
 * Facilita la integración del timbrado con las ventas existentes
 */

import { prisma } from '@/lib/prisma';
import { decrypt } from './encryption';
import { buildCfdiFromRequest } from './cfdi-builder';
import { validateStampRequestFull } from './cfdi-validation';
import { timbrarCfdi } from './pac-facturalo';
import type { StampInvoiceRequest, TimbradoResponse, StampConcepto } from './types';

export interface StampSaleParams {
  tenantId: string;
  saleId: string;
  receptor: {
    rfc: string;
    nombre: string;
    domicilioFiscal: string;
    regimenFiscal: string;
    usoCFDI: string;
  };
  formaPago?: string;
  metodoPago?: string;
  serie?: string;
  folio?: string;
}

export interface StampSaleResult {
  ok: boolean;
  invoiceId?: string;
  uuid?: string;
  error?: string;
  validationErrors?: Array<{ field: string; message: string }>;
}

/**
 * Timbra una factura a partir de una venta existente
 * Este helper obtiene los datos de la venta y genera el CFDI automáticamente
 */
export async function stampSale(params: StampSaleParams): Promise<StampSaleResult> {
  const { tenantId, saleId, receptor, formaPago, metodoPago, serie, folio } = params;

  try {
    // 1. Obtener configuración de billing
    const billingConfig = await prisma.tenantBillingConfig.findUnique({
      where: { tenantId },
    });

    if (!billingConfig?.isEnabled) {
      return { ok: false, error: 'La facturación no está habilitada' };
    }

    // Obtener API Key global del entorno
    const pacApiKey = process.env.FACTURALO_API_KEY;
    if (!pacApiKey) {
      return { ok: false, error: 'No hay API key del PAC configurada en el servidor' };
    }

    // 2. Obtener emisor activo
    const emitter = await prisma.tenantEmitter.findFirst({
      where: { tenantId, isActive: true },
    });

    if (!emitter) {
      return { ok: false, error: 'No hay un emisor activo configurado' };
    }

    if (!emitter.cerPem || !emitter.keyPem || !emitter.noCertificado) {
      return { ok: false, error: 'El emisor no tiene certificados CSD configurados' };
    }

    // Verificar vigencia
    if (emitter.certValidTo && new Date(emitter.certValidTo) < new Date()) {
      return { ok: false, error: 'El certificado CSD ha expirado' };
    }

    // 3. Obtener la venta con sus items y cliente
    const sale = await prisma.sale.findFirst({
      where: { id: saleId, tenantId },
      include: {
        saleItems: {
          include: {
            product: true,
          },
        },
        invoice: true,
        customer: true,
      },
    });

    if (!sale) {
      return { ok: false, error: 'Venta no encontrada' };
    }

    if (sale.invoice) {
      return { ok: false, error: `La venta ya tiene una factura (UUID: ${sale.invoice.uuid})` };
    }

    // Verificar si el cliente es Público General (isSystem === true)
    const isPublicCustomer = sale.customer?.isSystem === true;

    // 4. Construir conceptos desde los items de la venta
    const conceptos: StampConcepto[] = sale.saleItems.map((item) => {
      const cantidad = parseFloat(item.qty.toString());
      const valorUnitario = parseFloat(item.price.toString());
      const hasTax = item.product?.hasTax ?? false;
      const ivaRate = item.product?.ivaRate ? parseFloat(item.product.ivaRate.toString()) : 0.16;

      const concepto: StampConcepto = {
        claveProdServ: '01010101', // Producto genérico, debería venir del catálogo del producto
        claveUnidad: 'H87', // Pieza, debería venir del producto
        descripcion: item.name || item.product?.name || 'Producto',
        cantidad,
        valorUnitario,
        objetoImp: hasTax ? '02' : '01',
        noIdentificacion: item.sku || item.product?.sku || undefined,
      };

      // Si tiene impuestos, agregar el IVA
      if (hasTax) {
        concepto.impuestos = {
          traslados: [
            {
              impuesto: '002', // IVA
              tipoFactor: 'Tasa',
              tasaOCuota: ivaRate.toFixed(6),
            },
          ],
        };
      }

      return concepto;
    });

    // 5. Construir request de timbrado
    const stampRequest: StampInvoiceRequest = {
      saleId,
      receptor,
      conceptos,
      formaPago: formaPago || '01', // Efectivo por defecto
      metodoPago: metodoPago || 'PUE', // Pago en una sola exhibición
      serie,
      folio,
      tipoDeComprobante: 'I', // Ingreso
    };

    // 6. Validar request
    const validationErrors = validateStampRequestFull(stampRequest);
    if (validationErrors.length > 0) {
      return { ok: false, error: 'Errores de validación', validationErrors };
    }

    // 7. Construir CFDI
    const cfdi = buildCfdiFromRequest(stampRequest, {
      rfc: emitter.rfc,
      razonSocial: emitter.razonSocial,
      regimenFiscal: emitter.regimenFiscal,
      domicilioFiscal: emitter.domicilioFiscal,
    }, {
      isPublicCustomer,
    });

    // 8. Desencriptar certificados
    const cerPem = decrypt(emitter.cerPem);
    const keyPem = decrypt(emitter.keyPem);
    // pacApiKey ya obtenida del entorno arriba

    // 9. Timbrar
    const timbradoResult = await timbrarCfdi({
      apikey: pacApiKey,
      cfdi,
      keyPem,
      cerPem,
      noCertificado: emitter.noCertificado,
    });

    if (!timbradoResult.ok) {
      return { ok: false, error: timbradoResult.error || 'Error al timbrar' };
    }

    // 10. Guardar factura
    const invoice = await prisma.invoice.create({
      data: {
        tenantId,
        emitterId: emitter.id,
        saleId,
        uuid: timbradoResult.uuid!,
        serie: serie || null,
        folio: folio || null,
        tipoComprobante: 'I',
        rfcReceptor: receptor.rfc.toUpperCase(),
        nombreReceptor: receptor.nombre,
        total: parseFloat(cfdi.Comprobante.Total || '0'),
        xmlBase64: timbradoResult.xmlBase64!,
        status: 'ACTIVE',
      },
    });

    // 11. Marcar venta como facturada
    await prisma.sale.update({
      where: { id: saleId },
      data: { isInvoiced: true },
    });

    return {
      ok: true,
      invoiceId: invoice.id,
      uuid: invoice.uuid,
    };
  } catch (error) {
    console.error('Error en stampSale:', error);
    return { ok: false, error: 'Error interno al timbrar la factura' };
  }
}

/**
 * Verifica si una venta puede ser facturada
 */
export async function canStampSale(tenantId: string, saleId: string): Promise<{
  canStamp: boolean;
  reason?: string;
}> {
  // Verificar configuración de billing
  const billingConfig = await prisma.tenantBillingConfig.findUnique({
    where: { tenantId },
  });

  if (!billingConfig?.isEnabled) {
    return { canStamp: false, reason: 'La facturación no está habilitada' };
  }

  // Verificar API Key global del entorno
  const pacApiKey = process.env.FACTURALO_API_KEY;
  if (!pacApiKey) {
    return { canStamp: false, reason: 'No hay API key del PAC configurada en el servidor' };
  }

  // Verificar emisor activo
  const emitter = await prisma.tenantEmitter.findFirst({
    where: { tenantId, isActive: true },
  });

  if (!emitter) {
    return { canStamp: false, reason: 'No hay un emisor activo' };
  }

  if (!emitter.cerPem || !emitter.keyPem) {
    return { canStamp: false, reason: 'El emisor no tiene certificados' };
  }

  if (emitter.certValidTo && new Date(emitter.certValidTo) < new Date()) {
    return { canStamp: false, reason: 'El certificado ha expirado' };
  }

  // Verificar la venta
  const sale = await prisma.sale.findFirst({
    where: { id: saleId, tenantId },
    include: { invoice: true },
  });

  if (!sale) {
    return { canStamp: false, reason: 'Venta no encontrada' };
  }

  if (sale.invoice) {
    return { canStamp: false, reason: 'La venta ya está facturada' };
  }

  if (sale.status === 'CANCELED' || sale.status === 'RETURNED') {
    return { canStamp: false, reason: 'La venta está cancelada o devuelta' };
  }

  return { canStamp: true };
}

/**
 * Obtiene el estado de facturación para un tenant
 */
export async function getBillingStatus(tenantId: string): Promise<{
  isEnabled: boolean;
  hasEmitter: boolean;
  hasCertificates: boolean;
  certificateExpiry: Date | null;
  isReady: boolean;
}> {
  const billingConfig = await prisma.tenantBillingConfig.findUnique({
    where: { tenantId },
  });

  const emitter = await prisma.tenantEmitter.findFirst({
    where: { tenantId, isActive: true },
  });

  const isEnabled = billingConfig?.isEnabled ?? false;
  const hasEmitter = !!emitter;
  const hasCertificates = !!(emitter?.cerPem && emitter?.keyPem);
  const certificateExpiry = emitter?.certValidTo ?? null;
  const isNotExpired = !certificateExpiry || certificateExpiry > new Date();

  return {
    isEnabled,
    hasEmitter,
    hasCertificates,
    certificateExpiry,
    isReady: isEnabled && hasEmitter && hasCertificates && isNotExpired && !!process.env.FACTURALO_API_KEY,
  };
}

