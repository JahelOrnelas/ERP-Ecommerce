/**
 * Validación de CFDI 4.0
 * Adaptado de invoice-api/src/utils/validation.js
 */

import type { Cfdi, CfdiConcepto, StampInvoiceRequest } from './types';

export interface ValidationError {
  field: string;
  message: string;
}

/**
 * Normaliza conceptos a un array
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
 * Valida los campos mínimos requeridos de un CFDI 4.0
 */
export function validateCfdi40Minimal(cfdi: Cfdi): ValidationError[] {
  const errors: ValidationError[] = [];
  
  if (!cfdi || typeof cfdi !== 'object') {
    errors.push({ field: 'cfdi', message: 'CFDI inválido' });
    return errors;
  }
  
  const comp = cfdi.Comprobante || {};
  
  // Campos del comprobante
  if (!comp.Version || String(comp.Version) !== '4.0') {
    errors.push({ field: 'Comprobante.Version', message: 'Version 4.0 requerida' });
  }
  if (!comp.TipoDeComprobante) {
    errors.push({ field: 'Comprobante.TipoDeComprobante', message: 'TipoDeComprobante requerido' });
  }
  if (!comp.Moneda) {
    errors.push({ field: 'Comprobante.Moneda', message: 'Moneda requerida' });
  }
  if (!comp.LugarExpedicion) {
    errors.push({ field: 'Comprobante.LugarExpedicion', message: 'LugarExpedicion requerido' });
  }

  // Emisor
  const emisor = comp.Emisor || {};
  if (!emisor.Rfc) {
    errors.push({ field: 'Emisor.Rfc', message: 'RFC del emisor requerido' });
  }
  if (!emisor.RegimenFiscal) {
    errors.push({ field: 'Emisor.RegimenFiscal', message: 'Régimen fiscal del emisor requerido' });
  }

  // Receptor
  const receptor = comp.Receptor || {};
  if (!receptor.Rfc) {
    errors.push({ field: 'Receptor.Rfc', message: 'RFC del receptor requerido' });
  }
  if (!receptor.Nombre) {
    errors.push({ field: 'Receptor.Nombre', message: 'Nombre del receptor requerido' });
  }
  if (!receptor.UsoCFDI) {
    errors.push({ field: 'Receptor.UsoCFDI', message: 'UsoCFDI requerido' });
  }
  if (!receptor.DomicilioFiscalReceptor) {
    errors.push({ field: 'Receptor.DomicilioFiscalReceptor', message: 'DomicilioFiscalReceptor requerido' });
  }
  if (!receptor.RegimenFiscalReceptor) {
    errors.push({ field: 'Receptor.RegimenFiscalReceptor', message: 'RegimenFiscalReceptor requerido' });
  }

  // Conceptos
  const conceptos = normalizeConceptos(comp.Conceptos);
  if (!conceptos.length) {
    errors.push({ field: 'Conceptos', message: 'Al menos 1 concepto requerido' });
  } else {
    conceptos.forEach((con, idx) => {
      const prefix = `Conceptos[${idx}]`;
      
      if (!con.ClaveProdServ) {
        errors.push({ field: `${prefix}.ClaveProdServ`, message: 'ClaveProdServ requerido' });
      }
      if (!con.ClaveUnidad) {
        errors.push({ field: `${prefix}.ClaveUnidad`, message: 'ClaveUnidad requerido' });
      }
      if (!con.Descripcion) {
        errors.push({ field: `${prefix}.Descripcion`, message: 'Descripcion requerida' });
      }
      if (con.Cantidad === undefined || con.Cantidad === null) {
        errors.push({ field: `${prefix}.Cantidad`, message: 'Cantidad requerida' });
      }
      if (con.ValorUnitario === undefined || con.ValorUnitario === null) {
        errors.push({ field: `${prefix}.ValorUnitario`, message: 'ValorUnitario requerido' });
      }
      if (con.Importe === undefined || con.Importe === null) {
        errors.push({ field: `${prefix}.Importe`, message: 'Importe requerido' });
      }
      if (!con.ObjetoImp) {
        errors.push({ field: `${prefix}.ObjetoImp`, message: 'ObjetoImp requerido' });
      }
    });
  }

  // Condicionales de pago para comprobantes I/E
  if (comp.TipoDeComprobante === 'I' || comp.TipoDeComprobante === 'E') {
    if (!comp.MetodoPago) {
      errors.push({ field: 'Comprobante.MetodoPago', message: 'MetodoPago requerido para comprobantes I/E' });
    }
    if (comp.MetodoPago === 'PUE' && !comp.FormaPago) {
      errors.push({ field: 'Comprobante.FormaPago', message: 'FormaPago requerido cuando MetodoPago es PUE' });
    }
  }

  return errors;
}

/**
 * Valida una request de timbrado antes de construir el CFDI
 */
export function validateStampRequest(request: StampInvoiceRequest): ValidationError[] {
  const errors: ValidationError[] = [];

  // Receptor
  if (!request.receptor) {
    errors.push({ field: 'receptor', message: 'Datos del receptor requeridos' });
    return errors;
  }

  if (!request.receptor.rfc) {
    errors.push({ field: 'receptor.rfc', message: 'RFC del receptor requerido' });
  } else if (!isValidRfc(request.receptor.rfc)) {
    errors.push({ field: 'receptor.rfc', message: 'RFC del receptor no válido' });
  }

  if (!request.receptor.nombre) {
    errors.push({ field: 'receptor.nombre', message: 'Nombre del receptor requerido' });
  }

  if (!request.receptor.domicilioFiscal) {
    errors.push({ field: 'receptor.domicilioFiscal', message: 'Código postal del receptor requerido' });
  } else if (!isValidPostalCode(request.receptor.domicilioFiscal)) {
    errors.push({ field: 'receptor.domicilioFiscal', message: 'Código postal debe ser de 5 dígitos' });
  }

  if (!request.receptor.regimenFiscal) {
    errors.push({ field: 'receptor.regimenFiscal', message: 'Régimen fiscal del receptor requerido' });
  }

  if (!request.receptor.usoCFDI) {
    errors.push({ field: 'receptor.usoCFDI', message: 'Uso de CFDI requerido' });
  }

  // Conceptos
  if (!request.conceptos || !Array.isArray(request.conceptos) || request.conceptos.length === 0) {
    errors.push({ field: 'conceptos', message: 'Al menos un concepto es requerido' });
  } else {
    request.conceptos.forEach((concepto, idx) => {
      const prefix = `conceptos[${idx}]`;

      if (!concepto.claveProdServ) {
        errors.push({ field: `${prefix}.claveProdServ`, message: 'Clave de producto/servicio requerida' });
      }

      if (!concepto.claveUnidad) {
        errors.push({ field: `${prefix}.claveUnidad`, message: 'Clave de unidad requerida' });
      }

      if (!concepto.descripcion) {
        errors.push({ field: `${prefix}.descripcion`, message: 'Descripción requerida' });
      }

      if (concepto.cantidad === undefined || concepto.cantidad === null || concepto.cantidad <= 0) {
        errors.push({ field: `${prefix}.cantidad`, message: 'Cantidad debe ser mayor a 0' });
      }

      if (concepto.valorUnitario === undefined || concepto.valorUnitario === null || concepto.valorUnitario < 0) {
        errors.push({ field: `${prefix}.valorUnitario`, message: 'Valor unitario debe ser mayor o igual a 0' });
      }

      if (!concepto.objetoImp) {
        errors.push({ field: `${prefix}.objetoImp`, message: 'ObjetoImp requerido' });
      } else if (!['01', '02', '03', '04'].includes(concepto.objetoImp)) {
        errors.push({ field: `${prefix}.objetoImp`, message: 'ObjetoImp debe ser 01, 02, 03 o 04' });
      }

      // Si es objeto de impuesto 02, debe tener impuestos
      if (concepto.objetoImp === '02') {
        if (!concepto.impuestos || 
            (!concepto.impuestos.traslados?.length && !concepto.impuestos.retenciones?.length)) {
          errors.push({ 
            field: `${prefix}.impuestos`, 
            message: 'Concepto con ObjetoImp=02 debe tener al menos un traslado o retención' 
          });
        }
      }
    });
  }

  // Tipo de comprobante
  if (request.tipoDeComprobante && !['I', 'E', 'P', 'N', 'T'].includes(request.tipoDeComprobante)) {
    errors.push({ field: 'tipoDeComprobante', message: 'TipoDeComprobante debe ser I, E, P, N o T' });
  }

  // MetodoPago para Ingreso/Egreso
  const tipo = request.tipoDeComprobante || 'I';
  if ((tipo === 'I' || tipo === 'E') && !request.metodoPago) {
    errors.push({ field: 'metodoPago', message: 'MetodoPago requerido para comprobantes de Ingreso/Egreso' });
  }

  // FormaPago requerida si MetodoPago es PUE
  if (request.metodoPago === 'PUE' && !request.formaPago) {
    errors.push({ field: 'formaPago', message: 'FormaPago requerido cuando MetodoPago es PUE' });
  }

  return errors;
}

/**
 * Valida el formato de RFC mexicano
 */
function isValidRfc(rfc: string): boolean {
  // RFC genérico para público en general
  if (rfc.toUpperCase() === 'XAXX010101000') return true;
  // RFC genérico para extranjeros
  if (rfc.toUpperCase() === 'XEXX010101000') return true;
  
  // RFC persona moral: 3 letras + 6 dígitos + 3 alfanuméricos
  // RFC persona física: 4 letras + 6 dígitos + 3 alfanuméricos
  const rfcRegex = /^[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}$/;
  return rfcRegex.test(rfc.toUpperCase());
}

/**
 * Valida el formato de código postal mexicano (5 dígitos)
 */
function isValidPostalCode(cp: string): boolean {
  return /^[0-9]{5}$/.test(cp);
}

/**
 * Valida los códigos de catálogo del SAT
 */
export function validateCatalogCodes(request: StampInvoiceRequest): ValidationError[] {
  const errors: ValidationError[] = [];

  // Validar régimen fiscal (simplificado, no incluye todos)
  const validRegimenFiscal = [
    '601', '603', '605', '606', '607', '608', '609', '610',
    '611', '612', '614', '615', '616', '620', '621', '622',
    '623', '624', '625', '626',
  ];

  if (request.receptor.regimenFiscal && !validRegimenFiscal.includes(request.receptor.regimenFiscal)) {
    errors.push({ 
      field: 'receptor.regimenFiscal', 
      message: `Régimen fiscal ${request.receptor.regimenFiscal} no válido` 
    });
  }

  // Validar uso CFDI (simplificado)
  const validUsoCFDI = [
    'G01', 'G02', 'G03', 'I01', 'I02', 'I03', 'I04', 'I05',
    'I06', 'I07', 'I08', 'D01', 'D02', 'D03', 'D04', 'D05',
    'D06', 'D07', 'D08', 'D09', 'D10', 'S01', 'CP01', 'CN01',
  ];

  if (request.receptor.usoCFDI && !validUsoCFDI.includes(request.receptor.usoCFDI)) {
    errors.push({ 
      field: 'receptor.usoCFDI', 
      message: `Uso de CFDI ${request.receptor.usoCFDI} no válido` 
    });
  }

  // Validar forma de pago (si se proporciona)
  const validFormaPago = [
    '01', '02', '03', '04', '05', '06', '08', '12', '13', '14',
    '15', '17', '23', '24', '25', '26', '27', '28', '29', '30',
    '31', '99',
  ];

  if (request.formaPago && !validFormaPago.includes(request.formaPago)) {
    errors.push({ 
      field: 'formaPago', 
      message: `Forma de pago ${request.formaPago} no válida` 
    });
  }

  // Validar método de pago (si se proporciona)
  if (request.metodoPago && !['PUE', 'PPD'].includes(request.metodoPago)) {
    errors.push({ 
      field: 'metodoPago', 
      message: `Método de pago ${request.metodoPago} no válido. Debe ser PUE o PPD` 
    });
  }

  return errors;
}

/**
 * Ejecuta todas las validaciones en una request de timbrado
 */
export function validateStampRequestFull(request: StampInvoiceRequest): ValidationError[] {
  const errors: ValidationError[] = [];

  errors.push(...validateStampRequest(request));
  
  // Solo validar catálogos si no hay errores básicos
  if (errors.length === 0) {
    errors.push(...validateCatalogCodes(request));
  }

  return errors;
}

