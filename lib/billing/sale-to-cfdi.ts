/**
 * Transformación de Sale a StampInvoiceRequest para timbrado
 */

import { prisma } from '@/lib/prisma';
import type { StampInvoiceRequest, StampConcepto } from './types';
import { PaymentMethod } from '@prisma/client';
import { getUnidadNombre } from './unidad-utils';

/**
 * Mapea el método de pago de la venta a la forma de pago del SAT
 */
function mapPaymentMethodToFormaPago(method: PaymentMethod): string {
  const mapping: Record<PaymentMethod, string> = {
    CASH: '01',      // Efectivo
    CARD: '04',      // Tarjeta de crédito
    TRANSFER: '03',  // Transferencia electrónica de fondos
    OTHER: '99',     // Por definir
  };

  return mapping[method] || '99';
}

/**
 * Determina si es pago en una exhibición (PUE) o pago en parcialidades o diferido (PPD)
 * Por ahora asumimos que todas las ventas son PUE (pago inmediato)
 */
function determineMetodoPago(): string {
  return 'PUE'; // Pago en Una Exhibición
}

/**
 * Calcula el descuento proporcional para un concepto
 */
function calculateProportionalDiscount(
  itemTotal: number,
  saleSubtotal: number,
  saleDiscount: number
): number {
  if (saleDiscount <= 0 || saleSubtotal <= 0) {
    return 0;
  }

  const proportion = itemTotal / saleSubtotal;
  return saleDiscount * proportion;
}

/**
 * Construye un concepto de factura desde un SaleItem
 */
function buildConceptoFromSaleItem(
  saleItem: any,
  saleSubtotal: number,
  saleDiscount: number
): StampConcepto {
  const product = saleItem.product;
  const cantidad = parseFloat(saleItem.qty.toString());
  const valorUnitario = parseFloat(saleItem.price.toString());
  const itemTotal = cantidad * valorUnitario;

  // Calcular descuento proporcional
  const descuento = calculateProportionalDiscount(
    itemTotal,
    saleSubtotal,
    saleDiscount
  );

  // En facturas, SIEMPRE se debe incluir IVA aunque el producto no lo tenga
  // El usuario indicó que en facturas por ventas, todos los conceptos deben tener IVA
  const hasTax = product?.hasTax || false;
  const ivaRate = product?.ivaRate ? parseFloat(product.ivaRate.toString()) : 0.16; // Por defecto 16%
  const iepsRate = product?.iepsRate ? parseFloat(product.iepsRate.toString()) : 0;

  // Objeto de impuesto: '02' si tiene impuestos (siempre en facturas)
  // En facturas, todos los conceptos deben tener objetoImp = '02' (gravado)
  const objetoImp = '02'; // Siempre gravado en facturas

  // Obtener clave de unidad del producto o usar default
  const claveUnidad = product?.claveUnidad || 'H87'; // H87 = Pieza (unidad genérica)
  // Obtener el nombre de la unidad para enviarlo al PAC
  const unidadNombre = getUnidadNombre(claveUnidad);

  // Construir concepto base
  const concepto: StampConcepto = {
    claveProdServ: product?.claveSat || '01010101', // Clave genérica si no existe
    claveUnidad, // Usar unidad del producto o H87 = Pieza (unidad genérica)
    unidad: unidadNombre || undefined, // Nombre de la unidad para el CFDI
    descripcion: saleItem.name || product?.name || 'Producto sin descripción',
    cantidad,
    valorUnitario,
    objetoImp,
  };

  // Agregar identificación si existe SKU
  if (saleItem.sku || product?.sku) {
    concepto.noIdentificacion = saleItem.sku || product.sku;
  }

  // Agregar descuento si existe
  if (descuento > 0) {
    concepto.descuento = descuento;
  }

  // En facturas, SIEMPRE agregar impuestos (IVA mínimo)
  // Si el producto tiene hasTax, usar su tasa; si no, usar 16% por defecto
  concepto.impuestos = {
    traslados: [],
    retenciones: [],
  };

  // IVA: siempre incluirlo en facturas
  // Si el producto tiene hasTax, usar su tasa; si no, usar 16% por defecto
  const ivaRateFinal = hasTax ? ivaRate : 0.16; // Por defecto 16% si no tiene impuesto configurado
  if (ivaRateFinal > 0) {
    concepto.impuestos.traslados!.push({
      impuesto: '002', // IVA
      tipoFactor: 'Tasa',
      tasaOCuota: ivaRateFinal.toFixed(6),
    });
  }

  // IEPS: solo si el producto lo tiene configurado
  if (hasTax && iepsRate > 0) {
    concepto.impuestos.traslados!.push({
      impuesto: '003', // IEPS
      tipoFactor: 'Tasa',
      tasaOCuota: iepsRate.toFixed(6),
    });
  }

  return concepto;
}

/**
 * Construye un StampInvoiceRequest completo desde una venta
 */
export async function buildStampRequestFromSale(
  saleId: string,
  tenantId: string,
  options?: {
    customerId?: string;
    usoCFDI?: string;
    fechaEmision?: string;
  }
): Promise<StampInvoiceRequest> {
  // Obtener la venta completa con todas sus relaciones
  const sale = await prisma.sale.findFirst({
    where: {
      id: saleId,
      tenantId,
    },
    include: {
      customer: true,
      saleItems: {
        include: {
          product: {
            select: {
              id: true,
              sku: true,
              name: true,
              claveSat: true,
              claveUnidad: true,
              hasTax: true,
              ivaRate: true,
              iepsRate: true,
            },
          },
        },
      },
      payments: true,
    },
  });

  if (!sale) {
    throw new Error('Venta no encontrada');
  }

  // Obtener el cliente a usar: el proporcionado en options o el de la venta
  let customer = sale.customer;
  if (options?.customerId && options.customerId !== sale.customerId) {
    const customCustomer = await prisma.customer.findFirst({
      where: {
        id: options.customerId,
        tenantId,
      },
    });
    if (!customCustomer) {
      throw new Error('El cliente especificado no existe');
    }
    customer = customCustomer;
  }

  if (!customer) {
    throw new Error('La venta no tiene un cliente asociado');
  }

  if (sale.saleItems.length === 0) {
    throw new Error('La venta no tiene productos');
  }

  if (sale.payments.length === 0) {
    throw new Error('La venta no tiene pagos registrados');
  }

  // Usar el usoCFDI proporcionado o el del cliente, o un default
  const usoCFDI = options?.usoCFDI || customer.usoCFDI || 'G03';

  // Construir datos del receptor
  const receptor = {
    rfc: customer.taxId || 'XAXX010101000',
    nombre: customer.name,
    domicilioFiscal: customer.postalCode || '00000',
    regimenFiscal: customer.regimenFiscal || '616',
    usoCFDI: usoCFDI,
  };

  // Construir conceptos desde los items
  const saleSubtotal = parseFloat(sale.subtotal.toString());
  const saleDiscount = parseFloat(sale.discount.toString());

  const conceptos: StampConcepto[] = sale.saleItems.map(item =>
    buildConceptoFromSaleItem(item, saleSubtotal, saleDiscount)
  );

  // Determinar forma de pago (usar el primer pago como referencia)
  const primaryPayment = sale.payments[0];
  const formaPago = mapPaymentMethodToFormaPago(primaryPayment.method);
  const metodoPago = determineMetodoPago();

  // Construir request de timbrado
  const stampRequest: StampInvoiceRequest = {
    saleId: sale.id,
    receptor,
    conceptos,
    formaPago,
    metodoPago,
    tipoDeComprobante: 'I', // Ingreso
  };

  return stampRequest;
}

/**
 * Valida que una venta esté lista para ser timbrada
 */
export async function validateSaleForStamping(
  saleId: string,
  tenantId: string
): Promise<{ valid: boolean; error?: string }> {
  const sale = await prisma.sale.findFirst({
    where: {
      id: saleId,
      tenantId,
    },
    include: {
      invoice: true,
      customer: true,
    },
  });

  if (!sale) {
    return { valid: false, error: 'Venta no encontrada' };
  }

  if (sale.invoice) {
    return {
      valid: false,
      error: `La venta ya tiene una factura asociada (UUID: ${sale.invoice.uuid})`,
    };
  }

  if (sale.isInvoiced) {
    return {
      valid: false,
      error: 'La venta ya está marcada como facturada',
    };
  }

  if (!sale.customer) {
    return {
      valid: false,
      error: 'La venta no tiene un cliente asociado',
    };
  }

  if (sale.status !== 'CLOSED') {
    return {
      valid: false,
      error: 'Solo se pueden facturar ventas cerradas',
    };
  }

  return { valid: true };
}

