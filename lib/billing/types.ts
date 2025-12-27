/**
 * Tipos TypeScript para CFDI 4.0 y facturación electrónica
 */

// ============================================================================
// CFDI 4.0 TYPES
// ============================================================================

export interface CfdiComprobante {
  Version?: string;
  Serie?: string;
  Folio?: string;
  Fecha?: string;
  Sello?: string;
  FormaPago?: string;
  NoCertificado?: string;
  Certificado?: string;
  CondicionesDePago?: string;
  SubTotal?: string;
  Descuento?: string;
  Moneda?: string;
  TipoCambio?: string;
  Total?: string;
  TipoDeComprobante: 'I' | 'E' | 'P' | 'N' | 'T';
  Exportacion?: string;
  MetodoPago?: string;
  LugarExpedicion: string;
  Confirmacion?: string;
  Emisor: CfdiEmisor;
  Receptor: CfdiReceptor;
  Conceptos: CfdiConcepto[];
  Impuestos?: CfdiImpuestosComprobante;
  Complemento?: unknown;
}

export interface CfdiEmisor {
  Rfc: string;
  Nombre?: string;
  RegimenFiscal: string;
  FacAtrAdquirente?: string;
}

export interface CfdiReceptor {
  Rfc: string;
  Nombre: string;
  DomicilioFiscalReceptor: string;
  ResidenciaFiscal?: string;
  NumRegIdTrib?: string;
  RegimenFiscalReceptor: string;
  UsoCFDI: string;
}

export interface CfdiConcepto {
  ClaveProdServ: string;
  NoIdentificacion?: string;
  Cantidad: number | string;
  ClaveUnidad: string;
  Unidad?: string;
  Descripcion: string;
  ValorUnitario: number | string;
  Importe: number | string;
  Descuento?: number | string;
  ObjetoImp: '01' | '02' | '03' | '04';
  Impuestos?: CfdiImpuestosConcepto;
  ACuentaTerceros?: unknown;
  InformacionAduanera?: unknown[];
  CuentaPredial?: unknown[];
  ComplementoConcepto?: unknown;
  Parte?: unknown[];
}

export interface CfdiImpuestosConcepto {
  Traslados?: CfdiTraslado[];
  Retenciones?: CfdiRetencion[];
}

export interface CfdiTraslado {
  Base: number | string;
  Impuesto: '001' | '002' | '003'; // ISR, IVA, IEPS
  TipoFactor: 'Tasa' | 'Cuota' | 'Exento';
  TasaOCuota?: string;
  Importe?: number | string;
}

export interface CfdiRetencion {
  Base: number | string;
  Impuesto: '001' | '002' | '003';
  TipoFactor: 'Tasa' | 'Cuota';
  TasaOCuota: string;
  Importe: number | string;
}

export interface CfdiImpuestosComprobante {
  TotalImpuestosTrasladados?: string;
  TotalImpuestosRetenidos?: string;
  Retenciones?: CfdiRetencionComprobante[];
  Traslados?: CfdiTrasladoComprobante[];
}

export interface CfdiTrasladoComprobante {
  Base: string;
  Impuesto: string;
  TipoFactor: string;
  TasaOCuota?: string;
  Importe?: string;
}

export interface CfdiRetencionComprobante {
  Impuesto: string;
  Importe: string;
}

export interface Cfdi {
  Comprobante: CfdiComprobante;
}

// ============================================================================
// CERTIFICATE TYPES
// ============================================================================

export interface CertificateInfo {
  noCertificado: string;
  validFrom: Date;
  validTo: Date;
  isValidNow: boolean;
  rfc?: string;
}

export interface CertificateValidationResult {
  isValid: boolean;
  cerPem?: string;
  keyPem?: string;
  certificateInfo?: CertificateInfo;
  error?: string;
  errorCode?: CertificateErrorCode;
}

export type CertificateErrorCode =
  | 'CERT_INVALID'
  | 'CERT_EXPIRED'
  | 'KEY_INVALID'
  | 'KEY_PASSWORD_WRONG'
  | 'CERT_KEY_MISMATCH'
  | 'OPENSSL_ERROR';

// ============================================================================
// PAC / TIMBRADO TYPES
// ============================================================================

export interface TimbradoRequest {
  cfdi: Cfdi;
  emitterId: string;
  tenantId: string;
}

export interface TimbradoResponse {
  ok: boolean;
  uuid?: string;
  xmlBase64?: string;
  xmlString?: string;
  timbreFiscalDigital?: TimbreFiscalDigital;
  error?: string;
  errorCode?: string;
  pacResponse?: unknown;
}

export interface TimbreFiscalDigital {
  Version: string;
  UUID: string;
  FechaTimbrado: string;
  RfcProvCertif: string;
  SelloCFD: string;
  NoCertificadoSAT: string;
  SelloSAT: string;
}

export interface CancelacionRequest {
  invoiceId: string;
  motivo: CancelacionMotivo;
  folioSustitucion?: string; // Requerido si motivo = '01'
  tenantId: string;
}

export type CancelacionMotivo =
  | '01' // Comprobante emitido con errores con relación
  | '02' // Comprobante emitido con errores sin relación
  | '03' // No se llevó a cabo la operación
  | '04'; // Operación nominativa relacionada en la factura global

export interface CancelacionResponse {
  ok: boolean;
  uuid?: string;
  status?: string;
  acuse?: string;
  error?: string;
  errorCode?: string;
  pacResponse?: unknown;
}

// ============================================================================
// API REQUEST/RESPONSE TYPES
// ============================================================================

export interface CreateEmitterRequest {
  rfc: string;
  razonSocial: string;
  regimenFiscal: string;
  domicilioFiscal: string;
  isActive?: boolean;
}

export interface UpdateEmitterRequest {
  rfc?: string;
  razonSocial?: string;
  regimenFiscal?: string;
  domicilioFiscal?: string;
  isActive?: boolean;
}

export interface UploadCertificatesRequest {
  cerFile: Buffer;
  keyFile: Buffer;
  password: string;
}

export interface StampInvoiceRequest {
  saleId?: string;
  receptor: {
    rfc: string;
    nombre: string;
    domicilioFiscal: string;
    regimenFiscal: string;
    usoCFDI: string;
  };
  conceptos: StampConcepto[];
  serie?: string;
  folio?: string;
  formaPago?: string;
  metodoPago?: string;
  condicionesDePago?: string;
  tipoDeComprobante?: 'I' | 'E' | 'P' | 'N' | 'T';
  fecha?: string; // Fecha de emisión en formato ISO (YYYY-MM-DD o YYYY-MM-DDTHH:mm:ss)
}

export interface StampConcepto {
  claveProdServ: string;
  claveUnidad: string;
  descripcion: string;
  cantidad: number;
  valorUnitario: number;
  objetoImp: '01' | '02' | '03' | '04';
  noIdentificacion?: string;
  unidad?: string;
  descuento?: number;
  impuestos?: {
    traslados?: Array<{
      impuesto: '001' | '002' | '003';
      tipoFactor: 'Tasa' | 'Cuota' | 'Exento';
      tasaOCuota?: string;
    }>;
    retenciones?: Array<{
      impuesto: '001' | '002' | '003';
      tipoFactor: 'Tasa' | 'Cuota';
      tasaOCuota: string;
    }>;
  };
}

export interface CancelInvoiceRequest {
  motivo: CancelacionMotivo;
  folioSustitucion?: string;
}

export interface BillingConfigRequest {
  isEnabled?: boolean;
  pacProvider?: string;
  pacApiKey?: string;
}

// ============================================================================
// API RESPONSE TYPES
// ============================================================================

export interface ApiResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface EmitterResponse {
  id: string;
  rfc: string;
  razonSocial: string;
  regimenFiscal: string;
  domicilioFiscal: string;
  noCertificado: string | null;
  certValidFrom: Date | null;
  certValidTo: Date | null;
  hasCertificates: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface InvoiceResponse {
  id: string;
  uuid: string;
  serie: string | null;
  folio: string | null;
  tipoComprobante: string;
  rfcReceptor: string;
  nombreReceptor: string;
  total: string;
  status: string;
  createdAt: Date;
  cancelledAt: Date | null;
  cancelMotivo: string | null;
  cancelAcuse: string | null;
  saleId: string | null;
  sale: {
    id: string;
    serie: string | null;
    folio: string | null;
  } | null;
  globalData: {
    periodicidad: string;
    meses: string;
    anio: string;
  } | null;
}

export interface BillingConfigResponse {
  id: string;
  isEnabled: boolean;
  pacProvider: string;
  hasPacApiKey: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// ============================================================================
// SAT CATALOG TYPES
// ============================================================================

export interface CatalogoRegimenFiscal {
  clave: string;
  descripcion: string;
  fisica: boolean;
  moral: boolean;
}

export interface CatalogoUsoCFDI {
  clave: string;
  descripcion: string;
  fisica: boolean;
  moral: boolean;
}

export interface CatalogoFormaPago {
  clave: string;
  descripcion: string;
}

export interface CatalogoMetodoPago {
  clave: string;
  descripcion: string;
}

// Common regimen fiscal codes for quick reference
export const REGIMEN_FISCAL = {
  GENERAL_PERSONAS_MORALES: '601',
  PERSONAS_MORALES_FINES_NO_LUCRATIVOS: '603',
  SUELDOS_SALARIOS: '605',
  ARRENDAMIENTO: '606',
  REGIMEN_DEMÁS_INGRESOS: '608',
  CONSOLIDACIÓN: '609',
  RESIDENTES_EXTRANJERO: '610',
  INGRESOS_DIVIDENDOS: '611',
  ACTIVIDADES_AGRICOLAS: '612',
  OPCIONAL_GRUPOS_SOCIEDADES: '614',
  COORDINADOS: '615',
  REGIMEN_SIMPLIFICADO_CONFIANZA: '626',
  SIN_OBLIGACIONES_FISCALES: '616',
} as const;

// Common uso CFDI codes
export const USO_CFDI = {
  ADQUISICION_MERCANCIAS: 'G01',
  DEVOLUCIONES_DESCUENTOS: 'G02',
  GASTOS_GENERAL: 'G03',
  CONSTRUCCIONES: 'I01',
  MOBILIARIO_EQUIPO_OFICINA: 'I02',
  EQUIPO_TRANSPORTE: 'I03',
  EQUIPO_COMPUTO: 'I04',
  DADOS_TROQUELES: 'I05',
  COMUNICACIONES_TELEFÓNICAS: 'I06',
  COMUNICACIONES_SATELITALES: 'I07',
  OTRA_MAQUINARIA: 'I08',
  HONORARIOS_MEDICOS: 'D01',
  GASTOS_MEDICOS_INCAPACIDAD: 'D02',
  GASTOS_FUNERALES: 'D03',
  DONATIVOS: 'D04',
  INTERESES_CREDITOS_HIPOTECARIOS: 'D05',
  APORTACIONES_VOLUNTARIAS_SAR: 'D06',
  PRIMAS_SEGUROS_GASTOS_MEDICOS: 'D07',
  GASTOS_TRANSPORTACION_ESCOLAR: 'D08',
  CUENTAS_AHORRO_PENSIONES: 'D09',
  PAGOS_SERVICIOS_EDUCATIVOS: 'D10',
  SIN_EFECTOS_FISCALES: 'S01',
  PAGOS: 'CP01',
  NOMINA: 'CN01',
} as const;

// Forma de pago codes
export const FORMA_PAGO = {
  EFECTIVO: '01',
  CHEQUE_NOMINATIVO: '02',
  TRANSFERENCIA_ELECTRONICA: '03',
  TARJETA_CREDITO: '04',
  MONEDERO_ELECTRONICO: '05',
  DINERO_ELECTRONICO: '06',
  VALES_DESPENSA: '08',
  DACION_PAGO: '12',
  SUBROGACION: '13',
  CONSIGNACION: '14',
  CONDONACION: '15',
  COMPENSACION: '17',
  NOVACION: '23',
  CONFUSION: '24',
  REMISION_DEUDA: '25',
  PRESCRIPCION_CADUCIDAD: '26',
  SATISFACCION_ACREEDOR: '27',
  TARJETA_DEBITO: '28',
  TARJETA_SERVICIOS: '29',
  APLICACION_ANTICIPO: '30',
  INTERMEDIARIO_PAGOS: '31',
  POR_DEFINIR: '99',
} as const;

// Metodo de pago codes
export const METODO_PAGO = {
  PAGO_UNA_EXHIBICION: 'PUE',
  PAGO_PARCIALIDADES_DIFERIDO: 'PPD',
} as const;

// ============================================================================
// EXTENDED INVOICE DATA TYPES FOR TEMPLATES
// ============================================================================

export interface InvoiceReceptorData {
  rfc: string;
  nombre: string;
  regimenFiscal: string;
  usoCFDI: string;
  domicilioFiscal: string;
  calle?: string | null;
  numeroExterior?: string | null;
  numeroInterior?: string | null;
  colonia?: string | null;
  municipio?: string | null;
  estado?: string | null;
  codigoPostal?: string | null;
  pais?: string | null;
  correo?: string | null;
  telefono?: string | null;
}

export interface InvoiceConceptTaxData {
  tipo: 'TRASLADO' | 'RETENCION';
  base: number;
  impuesto: string;
  tipoFactor: string;
  tasaOCuota?: string | null;
  importe?: number | null;
}

export interface InvoiceConceptData {
  position: number;
  claveProdServ: string;
  noIdentificacion?: string | null;
  cantidad: number;
  claveUnidad: string;
  unidad?: string | null;
  descripcion: string;
  valorUnitario: number;
  importe: number;
  descuento?: number | null;
  objetoImp: string;
  taxes: InvoiceConceptTaxData[];
}

export interface InvoiceRelatedCfdiData {
  tipoRelacion: string;
  uuid: string;
}

export interface InvoiceGlobalDataInfo {
  periodicidad: string;
  meses: string;
  anio: string;
}

export interface CompleteInvoiceData {
  // Datos básicos de la factura
  uuid: string;
  serie?: string | null;
  folio?: string | null;
  tipoComprobante: string;
  fecha: string;
  lugarExpedicion: string;

  // Moneda y tipo de cambio
  moneda: string;
  tipoCambio?: number | null;

  // Método y forma de pago
  metodoPago?: string | null;
  formaPago?: string | null;
  condicionesPago?: string | null;
  exportacion?: string | null;

  // Totales
  subtotal: number;
  descuento?: number | null;
  total: number;
  totalConLetra?: string | null;

  // Emisor
  emisor: {
    rfc: string;
    razonSocial: string;
    nombreComercial?: string | null;
    regimenFiscal: string;
    domicilioFiscal: string;
    correo?: string | null;
    telefono?: string | null;
  };

  // Receptor
  receptor: InvoiceReceptorData;

  // Conceptos con impuestos
  conceptos: InvoiceConceptData[];

  // CFDI relacionados
  relatedCfdis: InvoiceRelatedCfdiData[];

  // Datos de factura global (opcional)
  globalData?: InvoiceGlobalDataInfo | null;

  // Certificados y sellos
  noCertificadoEmisor?: string | null;
  noCertificadoSAT?: string | null;
  fechaTimbrado?: string | null;
  selloDigital?: string | null;
  selloSAT?: string | null;
  cadenaOriginal?: string | null;
  qrCodeBase64?: string | null;

  // Totales de impuestos calculados
  impuestos: {
    traslados: Array<{
      impuesto: string;
      tipoFactor: string;
      tasaOCuota: string;
      importe: number;
    }>;
    retenciones: Array<{
      impuesto: string;
      importe: number;
    }>;
    totalTraslados: number;
    totalRetenciones: number;
  };
}

