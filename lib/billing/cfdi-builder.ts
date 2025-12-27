/**
 * Constructor y normalizador de CFDI 4.0
 * Adaptado de invoice-api/src/utils/cfdi.js
 */

import type {
  Cfdi,
  CfdiComprobante,
  CfdiConcepto,
  CfdiTraslado,
  CfdiRetencion,
  CfdiImpuestosComprobante,
  StampInvoiceRequest,
  StampConcepto,
} from './types';

/**
 * Formatea un número a string con 2 decimales
 */
function toAmountString(num: number | string | undefined): string {
  const n = Number(num || 0);
  return n.toFixed(2);
}

/**
 * Formatea un número a string con 6 decimales (para tasas/cuotas)
 */
function toRateString(num: number | string | undefined): string {
  const n = Number(num || 0);
  return n.toFixed(6);
}

/**
 * Genera un timestamp en formato ISO para CFDI (sin timezone)
 */
function nowStamp(): string {
  const d = new Date();
  const pad2 = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

/**
 * Normaliza un array de conceptos
 */
function normalizeConceptos(conceptos: unknown): CfdiConcepto[] {
  if (!conceptos) return [];
  if (Array.isArray(conceptos)) return conceptos as CfdiConcepto[];

  const c = conceptos as { Concepto?: unknown };
  if (Array.isArray(c.Concepto)) return c.Concepto as CfdiConcepto[];
  if (c.Concepto) return [c.Concepto as CfdiConcepto];

  return [];
}

/**
 * Calcula y asegura los totales del comprobante
 */
export function ensureTotals(cfdi: Cfdi): Cfdi {
  if (!cfdi || !cfdi.Comprobante) return cfdi;

  const comp = cfdi.Comprobante;

  // Pagos: SubTotal/Total = 0.00
  if (comp.TipoDeComprobante === 'P') {
    comp.SubTotal = comp.SubTotal || '0.00';
    comp.Total = comp.Total || '0.00';
    return cfdi;
  }

  const conceptos = normalizeConceptos(comp.Conceptos);
  let subTotal = 0;
  let traslados = 0;
  let retenciones = 0;
  let descuentos = 0;

  for (const con of conceptos) {
    subTotal += Number(con.Importe || 0);
    descuentos += Number(con.Descuento || 0);

    const imp = con.Impuestos || {};

    // Traslados
    const trs = imp.Traslados || [];
    for (const t of trs) {
      if (String(t.TipoFactor).toLowerCase() !== 'exento') {
        traslados += Number(t.Importe || 0);
      }
    }

    // Retenciones
    const rts = imp.Retenciones || [];
    for (const r of rts) {
      retenciones += Number(r.Importe || 0);
    }
  }

  // Si no estaban presentes, calcular
  if (!comp.SubTotal) {
    comp.SubTotal = toAmountString(subTotal);
  }

  if (descuentos > 0 && !comp.Descuento) {
    comp.Descuento = toAmountString(descuentos);
  }

  if (!comp.Total) {
    const total = subTotal - descuentos + traslados - retenciones;
    comp.Total = toAmountString(total);
  }

  return cfdi;
}

/**
 * Agrega los impuestos a nivel comprobante basándose en los impuestos a nivel concepto
 */
export function aggregateImpuestos(cfdi: Cfdi): Cfdi {
  if (!cfdi || !cfdi.Comprobante) return cfdi;

  const comp = cfdi.Comprobante;
  const conceptos = Array.isArray(comp.Conceptos) ? comp.Conceptos : [];

  const sum = {
    traslados: {} as Record<string, { Base: number; Importe: number; Impuesto: string; TipoFactor: string; TasaOCuota?: string }>,
    retenciones: {} as Record<string, { Importe: number; Impuesto: string }>,
    totalTraslados: 0,
    totalRetenciones: 0,
  };

  for (const con of conceptos) {
    const imp = con.Impuestos || {};

    // Traslados
    const trs = imp.Traslados || [];
    for (const t of trs) {
      // Ignorar exentos en la suma
      if (String(t.TipoFactor).toLowerCase() === 'exento') continue;

      const key = `${t.Impuesto}|${t.TipoFactor}|${t.TasaOCuota || ''}`;
      const base = Number(t.Base || 0);
      const importe = Number(t.Importe || 0);

      if (!sum.traslados[key]) {
        sum.traslados[key] = {
          Base: 0,
          Importe: 0,
          Impuesto: t.Impuesto,
          TipoFactor: t.TipoFactor,
          TasaOCuota: t.TasaOCuota,
        };
      }
      sum.traslados[key].Base += base;
      sum.traslados[key].Importe += importe;
      sum.totalTraslados += importe;
    }

    // Retenciones
    const rts = imp.Retenciones || [];
    for (const r of rts) {
      const key = r.Impuesto;
      const importe = Number(r.Importe || 0);

      if (!sum.retenciones[key]) {
        sum.retenciones[key] = { Importe: 0, Impuesto: r.Impuesto };
      }
      sum.retenciones[key].Importe += importe;
      sum.totalRetenciones += importe;
    }
  }

  // Construir nodo de Comprobante.Impuestos si corresponde
  const tieneTraslados = sum.totalTraslados > 0 || Object.keys(sum.traslados).length > 0;
  const tieneRetenciones = sum.totalRetenciones > 0 || Object.keys(sum.retenciones).length > 0;

  if (tieneTraslados || tieneRetenciones) {
    const compImp: CfdiImpuestosComprobante = {};

    if (sum.totalTraslados > 0) {
      compImp.TotalImpuestosTrasladados = toAmountString(sum.totalTraslados);
    }
    if (sum.totalRetenciones > 0) {
      compImp.TotalImpuestosRetenidos = toAmountString(sum.totalRetenciones);
    }

    if (tieneRetenciones) {
      compImp.Retenciones = Object.values(sum.retenciones).map((r) => ({
        Impuesto: r.Impuesto,
        Importe: toAmountString(r.Importe),
      }));
    }

    if (tieneTraslados) {
      compImp.Traslados = Object.values(sum.traslados).map((t) => ({
        Base: toAmountString(t.Base),
        Impuesto: t.Impuesto,
        TipoFactor: t.TipoFactor,
        TasaOCuota: t.TasaOCuota,
        Importe: toAmountString(t.Importe),
      }));
    }

    comp.Impuestos = compImp;
  }

  return cfdi;
}

export interface EmitterData {
  rfc: string;
  razonSocial: string;
  regimenFiscal: string;
  domicilioFiscal: string;
}

/**
 * Normaliza un CFDI con valores por defecto
 */
export function normalizeCfdiWithDefaults(cfdi: Cfdi, emisor: EmitterData): Cfdi {
  if (!cfdi.Comprobante) {
    cfdi.Comprobante = {} as CfdiComprobante;
  }

  const comp = cfdi.Comprobante;

  // Defaults básicos
  if (!comp.Version) comp.Version = '4.0';
  if (!comp.Exportacion) comp.Exportacion = '01';
  if (!comp.Moneda) comp.Moneda = 'MXN';

  // Fecha
  if (!comp.Fecha) {
    comp.Fecha = nowStamp();
  } else {
    // Validar que la fecha no esté en el futuro
    try {
      const provided = new Date(comp.Fecha);
      const now = new Date();

      if (isNaN(provided.getTime()) || comp.Fecha === 'NaN-NaN-NaNTNaN:NaN:NaN') {
        console.warn('[CFDI] Fecha inválida recibida:', comp.Fecha, 'usando fecha actual');
        comp.Fecha = nowStamp();
      } else if (provided.getTime() > now.getTime() + 120000) {
        // Tolerancia de 120 segundos
        comp.Fecha = nowStamp();
      }
    } catch {
      comp.Fecha = nowStamp();
    }
  }

  // Emisor desde datos fiscales
  comp.Emisor = comp.Emisor || {} as any;
  if (!comp.Emisor.Rfc) comp.Emisor.Rfc = emisor.rfc;
  if (!comp.Emisor.RegimenFiscal) comp.Emisor.RegimenFiscal = emisor.regimenFiscal;
  if (!comp.Emisor.Nombre) comp.Emisor.Nombre = emisor.razonSocial;

  // LugarExpedicion
  if (!comp.LugarExpedicion) comp.LugarExpedicion = emisor.domicilioFiscal;

  // Normalizar conceptos a arreglo
  if (comp.Conceptos && !Array.isArray(comp.Conceptos)) {
    comp.Conceptos = normalizeConceptos(comp.Conceptos);
  }

  // Calcular SubTotal/Total si faltan
  ensureTotals(cfdi);

  // Agregar impuestos a nivel Comprobante
  aggregateImpuestos(cfdi);

  return cfdi;
}

/**
 * Construye un concepto CFDI a partir de un concepto de la request
 */
function buildConcepto(concepto: StampConcepto): CfdiConcepto {
  const cantidad = Number(concepto.cantidad);
  const valorUnitario = Number(concepto.valorUnitario);
  const descuento = concepto.descuento ? Number(concepto.descuento) : undefined;
  const importe = cantidad * valorUnitario;

  const cfdiConcepto: CfdiConcepto = {
    ClaveProdServ: concepto.claveProdServ,
    ClaveUnidad: concepto.claveUnidad,
    Descripcion: concepto.descripcion,
    Cantidad: toAmountString(cantidad),
    ValorUnitario: toAmountString(valorUnitario),
    Importe: toAmountString(importe),
    ObjetoImp: concepto.objetoImp,
  };

  if (concepto.noIdentificacion) {
    cfdiConcepto.NoIdentificacion = concepto.noIdentificacion;
  }

  if (concepto.unidad) {
    cfdiConcepto.Unidad = concepto.unidad;
  }

  if (descuento !== undefined && descuento > 0) {
    cfdiConcepto.Descuento = toAmountString(descuento);
  }

  // Calcular impuestos si aplica
  if (concepto.objetoImp === '02' && concepto.impuestos) {
    const traslados: CfdiTraslado[] = [];
    const retenciones: CfdiRetencion[] = [];

    // Procesar traslados
    if (concepto.impuestos.traslados) {
      for (const t of concepto.impuestos.traslados) {
        const base = importe - (descuento || 0);
        const tasaOCuota = t.tasaOCuota || '0.160000';
        const importeImpuesto = t.tipoFactor === 'Exento'
          ? 0
          : base * parseFloat(tasaOCuota);

        const traslado: CfdiTraslado = {
          Base: toAmountString(base),
          Impuesto: t.impuesto,
          TipoFactor: t.tipoFactor,
        };

        if (t.tipoFactor !== 'Exento') {
          traslado.TasaOCuota = toRateString(tasaOCuota);
          traslado.Importe = toAmountString(importeImpuesto);
        }

        traslados.push(traslado);
      }
    }

    // Procesar retenciones
    if (concepto.impuestos.retenciones) {
      for (const r of concepto.impuestos.retenciones) {
        const base = importe - (descuento || 0);
        const tasaOCuota = r.tasaOCuota;
        const importeImpuesto = base * parseFloat(tasaOCuota);

        retenciones.push({
          Base: toAmountString(base),
          Impuesto: r.impuesto,
          TipoFactor: r.tipoFactor,
          TasaOCuota: toRateString(tasaOCuota),
          Importe: toAmountString(importeImpuesto),
        });
      }
    }

    if (traslados.length > 0 || retenciones.length > 0) {
      cfdiConcepto.Impuestos = {};
      if (traslados.length > 0) {
        cfdiConcepto.Impuestos.Traslados = traslados;
      }
      if (retenciones.length > 0) {
        cfdiConcepto.Impuestos.Retenciones = retenciones;
      }
    }
  }

  return cfdiConcepto;
}

/**
 * Construye un CFDI completo a partir de una request de timbrado
 */
export function buildCfdiFromRequest(
  request: StampInvoiceRequest,
  emisor: EmitterData,
  options?: {
    isPublicCustomer?: boolean; // Si el receptor es Público General (isSystem === true)
  }
): Cfdi {
  const tipoComprobante = request.tipoDeComprobante || 'I';

  // Formatear fecha de emisión si se proporciona
  let fechaEmision: string | undefined;
  if (request.fecha) {
    try {
      const fechaDate = new Date(request.fecha);
      if (!isNaN(fechaDate.getTime())) {
        const pad2 = (n: number) => String(n).padStart(2, '0');
        const hours = fechaDate.getHours();
        const minutes = fechaDate.getMinutes();
        const seconds = fechaDate.getSeconds();
        // Si solo viene fecha sin hora, usar hora actual, sino usar la hora proporcionada
        if (request.fecha.includes('T')) {
          fechaEmision = `${fechaDate.getFullYear()}-${pad2(fechaDate.getMonth() + 1)}-${pad2(fechaDate.getDate())}T${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
        } else {
          // Solo fecha, usar hora actual
          const now = new Date();
          fechaEmision = `${fechaDate.getFullYear()}-${pad2(fechaDate.getMonth() + 1)}-${pad2(fechaDate.getDate())}T${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;
        }
      }
    } catch {
      // Si hay error, se usará la fecha actual por defecto
    }
  }

  /**
   * IMPORTANTE: Manejo de LugarExpedicion y DomicilioFiscalReceptor
   * 
   * - LugarExpedicion: SIEMPRE es el código postal del emisor (donde se emite la factura)
   * 
   * - DomicilioFiscalReceptor: 
   *   * Para clientes normales (RFC propio): código postal del receptor/cliente
   *   * Para Público General (RFC genérico XAXX010101000): DEBE ser igual a LugarExpedicion (código postal del emisor)
   * 
   * Esta es una regla del SAT: cuando el receptor es público general, ambos campos deben coincidir.
   */
  const domicilioFiscalReceptor = options?.isPublicCustomer
    ? emisor.domicilioFiscal  // Público General: usar código postal del emisor
    : request.receptor.domicilioFiscal;  // Cliente normal: usar código postal del cliente

  const cfdi: Cfdi = {
    Comprobante: {
      Version: '4.0',
      TipoDeComprobante: tipoComprobante,
      Exportacion: '01',
      Moneda: 'MXN',
      LugarExpedicion: emisor.domicilioFiscal, // Siempre código postal del emisor
      Emisor: {
        Rfc: emisor.rfc,
        Nombre: emisor.razonSocial,
        RegimenFiscal: emisor.regimenFiscal,
      },
      Receptor: {
        Rfc: request.receptor.rfc,
        Nombre: request.receptor.nombre,
        DomicilioFiscalReceptor: domicilioFiscalReceptor,
        RegimenFiscalReceptor: request.receptor.regimenFiscal,
        UsoCFDI: request.receptor.usoCFDI,
      },
      Conceptos: request.conceptos.map(buildConcepto),
    },
  };

  // Establecer fecha si se proporcionó
  if (fechaEmision) {
    cfdi.Comprobante.Fecha = fechaEmision;
  }

  // Campos opcionales
  if (request.serie) {
    cfdi.Comprobante.Serie = request.serie;
  }
  if (request.folio) {
    cfdi.Comprobante.Folio = request.folio;
  }
  if (request.formaPago) {
    cfdi.Comprobante.FormaPago = request.formaPago;
  }
  if (request.metodoPago) {
    cfdi.Comprobante.MetodoPago = request.metodoPago;
  }
  if (request.condicionesDePago) {
    cfdi.Comprobante.CondicionesDePago = request.condicionesDePago;
  }

  // Normalizar con defaults y calcular totales
  // Si es público general, forzar LugarExpedicion y DomicilioFiscalReceptor al del emisor
  const normalized = normalizeCfdiWithDefaults(cfdi, emisor);
  if (options?.isPublicCustomer) {
    normalized.Comprobante.LugarExpedicion = emisor.domicilioFiscal;
    normalized.Comprobante.Receptor.DomicilioFiscalReceptor = emisor.domicilioFiscal;
  }
  return normalized;
}

