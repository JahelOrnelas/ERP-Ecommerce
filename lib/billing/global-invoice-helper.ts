/**
 * Helper para construir conceptos de facturas globales desde múltiples ventas
 * Cada venta completa se convierte en un concepto único
 */

import { prisma } from '@/lib/prisma';
import type { StampConcepto } from './types';

/**
 * Construye un concepto único desde una venta completa para factura global
 * Cada venta se representa como un concepto con su total, IVA y descuentos consolidados
 */
export async function buildGlobalConceptFromSale(
  sale: {
    id: string;
    serie?: string | null;
    folio?: string | null;
    subtotal: any;
    tax: any;
    discount: any;
    total: any;
    saleItems: Array<{
      qty: any;
      price: any;
      product?: {
        claveSat?: string | null;
        hasTax?: boolean | null;
        ivaRate?: any;
        iepsRate?: any;
      } | null;
    }>;
  }
): Promise<StampConcepto> {
  const saleSubtotal = parseFloat(sale.subtotal.toString());
  const saleTax = parseFloat(sale.tax.toString());
  const saleDiscount = parseFloat(sale.discount.toString());
  const saleTotal = parseFloat(sale.total.toString());

  // En facturas globales, la lógica debe ser:
  // 1. Si la venta tiene tax > 0, usar esa información
  // 2. Si no tiene tax pero tiene productos con hasTax, calcular desde los productos
  // 3. Si no tiene tax ni productos con hasTax, aún así incluir IVA (16% por defecto)
  //    porque en facturas siempre debe haber IVA
  
  let hasTax = saleTax > 0;
  let ivaRate = 0.16; // Por defecto 16%
  let iepsRate = 0;

  // Intentar determinar las tasas de impuestos desde los productos
  if (sale.saleItems.length > 0) {
    // Calcular promedio ponderado de tasas IVA e IEPS desde los productos
    let totalConIVA = 0;
    let totalConIEPS = 0;
    let sumaIVA = 0;
    let sumaIEPS = 0;

    for (const item of sale.saleItems) {
      const cantidad = parseFloat(item.qty.toString());
      const precio = parseFloat(item.price.toString());
      const itemSubtotal = cantidad * precio;
      
      // Si el producto tiene hasTax, usar sus tasas
      if (item.product?.hasTax) {
        totalConIVA += itemSubtotal;
        const tasaIVA = item.product.ivaRate 
          ? parseFloat(item.product.ivaRate.toString()) 
          : 0.16;
        sumaIVA += itemSubtotal * tasaIVA;
        
        // IEPS si existe
        if (item.product.iepsRate) {
          totalConIEPS += itemSubtotal;
          const tasaIEPS = parseFloat(item.product.iepsRate.toString());
          sumaIEPS += itemSubtotal * tasaIEPS;
        }
      } else {
        // Si el producto NO tiene hasTax, aún así incluir IVA (16% por defecto)
        // porque en facturas siempre debe haber IVA
        totalConIVA += itemSubtotal;
        sumaIVA += itemSubtotal * 0.16; // IVA por defecto
      }
    }

    // Calcular tasa promedio ponderada de IVA
    if (totalConIVA > 0) {
      ivaRate = sumaIVA / totalConIVA;
      // Redondear a máximo 6 decimales
      ivaRate = Math.round(ivaRate * 1000000) / 1000000;
      hasTax = true; // Marcar como que tiene impuestos
    }
    
    // Calcular tasa promedio ponderada de IEPS
    if (totalConIEPS > 0) {
      iepsRate = sumaIEPS / totalConIEPS;
      iepsRate = Math.round(iepsRate * 1000000) / 1000000;
    }
    
    // Si no hay productos con impuestos pero la venta tiene tax, usar esa información
    if (!hasTax && saleTax > 0 && saleSubtotal > 0) {
      ivaRate = saleTax / saleSubtotal;
      ivaRate = Math.round(ivaRate * 1000000) / 1000000;
      hasTax = true;
    }
  } else {
    // Si no hay items pero la venta tiene tax, calcular desde el tax total
    if (saleTax > 0 && saleSubtotal > 0) {
      ivaRate = saleTax / saleSubtotal;
      ivaRate = Math.round(ivaRate * 1000000) / 1000000;
      hasTax = true;
    }
  }
  
  // En facturas globales, SIEMPRE incluir IVA aunque no haya tax calculado
  // porque en facturas siempre debe haber IVA
  if (!hasTax) {
    hasTax = true; // Forzar a true para incluir IVA
    ivaRate = 0.16; // Usar 16% por defecto
  }

  // Construir descripción del concepto
  let descripcion = 'Venta';
  if (sale.serie && sale.folio) {
    descripcion += ` Folio ${sale.serie}-${sale.folio}`;
  } else if (sale.folio) {
    descripcion += ` Folio ${sale.folio}`;
  }
  descripcion += `, Total: $${saleTotal.toLocaleString('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

  // El concepto tiene cantidad 1 y valor unitario = subtotal de la venta (antes de descuentos)
  // El importe será el subtotal menos el descuento
  const valorUnitario = saleSubtotal;
  const importe = saleSubtotal - saleDiscount;

  // Clave SAT: Para facturas globales usar clave genérica de servicio
  // Según el SAT, para ventas al mostrador se usa 84111505 (Servicios de venta al público)
  let claveProdServ = '84111505'; // Servicio de venta al público

  // Alternativamente, si todos los productos de la venta tienen la misma clave SAT, usarla
  if (sale.saleItems.length > 0 && sale.saleItems[0].product?.claveSat) {
    const primeraClave = sale.saleItems[0].product.claveSat;
    const todasMismasClave = sale.saleItems.every(
      item => item.product?.claveSat === primeraClave
    );
    
    if (todasMismasClave) {
      claveProdServ = primeraClave;
    }
  }

  const concepto: StampConcepto = {
    claveProdServ,
    claveUnidad: 'XUN', // Unidad de servicio (para facturas globales)
    unidad: 'Unidad', // Nombre de la unidad
    descripcion,
    cantidad: 1,
    valorUnitario,
    objetoImp: '02', // Siempre gravado en facturas (tanto globales como individuales)
  };

  // Agregar descuento si existe
  if (saleDiscount > 0) {
    concepto.descuento = saleDiscount;
  }

  // Agregar impuestos: siempre incluir IVA en facturas globales
  // También incluir IEPS si existe
  concepto.impuestos = {
    traslados: [],
    retenciones: [],
  };

  // IVA: siempre incluirlo en facturas globales
  if (hasTax && ivaRate > 0) {
    concepto.impuestos.traslados!.push({
      impuesto: '002', // IVA
      tipoFactor: 'Tasa',
      tasaOCuota: ivaRate.toFixed(6),
    });
  }

  // IEPS: solo si existe
  if (iepsRate > 0) {
    concepto.impuestos.traslados!.push({
      impuesto: '003', // IEPS
      tipoFactor: 'Tasa',
      tasaOCuota: iepsRate.toFixed(6),
    });
  }

  return concepto;
}

/**
 * Construye un array de conceptos desde múltiples ventas para factura global
 */
export async function buildGlobalConceptsFromSales(
  sales: Array<{
    id: string;
    serie?: string | null;
    folio?: string | null;
    subtotal: any;
    tax: any;
    discount: any;
    total: any;
    saleItems: Array<{
      qty: any;
      price: any;
      product?: {
        claveSat?: string | null;
        hasTax?: boolean | null;
        ivaRate?: any;
        iepsRate?: any;
      } | null;
    }>;
  }>
): Promise<StampConcepto[]> {
  const conceptos: StampConcepto[] = [];

  for (const sale of sales) {
    const concepto = await buildGlobalConceptFromSale(sale);
    conceptos.push(concepto);
  }

  return conceptos;
}

/**
 * Valida que múltiples ventas sean facturables para factura global
 */
export async function validateSalesForGlobalInvoicing(
  saleIds: string[],
  tenantId: string
): Promise<{
  valid: boolean;
  error?: string;
  invalidSales?: Array<{ id: string; error: string }>;
}> {
  if (saleIds.length === 0) {
    return { valid: false, error: 'No se proporcionaron ventas para facturar' };
  }

  if (saleIds.length === 1) {
    return { valid: false, error: 'Para factura individual use el endpoint de facturación normal' };
  }

  const invalidSales: Array<{ id: string; error: string }> = [];

  // Validar cada venta
  for (const saleId of saleIds) {
    const sale = await prisma.sale.findFirst({
      where: {
        id: saleId,
        tenantId,
      },
      include: {
        invoice: true,
      },
    });

    if (!sale) {
      invalidSales.push({ id: saleId, error: 'Venta no encontrada' });
      continue;
    }

    if (sale.invoice) {
      invalidSales.push({
        id: saleId,
        error: `La venta ya tiene una factura asociada (UUID: ${sale.invoice.uuid})`,
      });
      continue;
    }

    if (sale.isInvoiced) {
      invalidSales.push({
        id: saleId,
        error: 'La venta ya está marcada como facturada',
      });
      continue;
    }

    if (sale.status !== 'CLOSED') {
      invalidSales.push({
        id: saleId,
        error: 'Solo se pueden facturar ventas cerradas',
      });
      continue;
    }

    if (sale.status === 'CANCELED' || sale.status === 'RETURNED') {
      invalidSales.push({
        id: saleId,
        error: 'No se pueden facturar ventas canceladas o devueltas',
      });
      continue;
    }
  }

  if (invalidSales.length > 0) {
    return {
      valid: false,
      error: `${invalidSales.length} venta(s) no pueden ser facturadas`,
      invalidSales,
    };
  }

  return { valid: true };
}
