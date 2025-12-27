/**
 * Módulo de facturación electrónica CFDI 4.0
 * 
 * Este módulo exporta todas las funciones y tipos necesarios para
 * la facturación electrónica en Eureka POS.
 */

// Tipos
export * from './types';

// Encriptación
export { encrypt, decrypt, isEncrypted, maskSensitiveData } from './encryption';

// Certificados
export {
  convertCertToPem,
  convertKeyToPkcs8Pem,
  verifyKeyCertMatch,
  getNoCertificado,
  getCertValidity,
  getRfcFromCert,
  validateCertificates,
  isOpenSSLAvailable,
  getOpenSSLVersion,
} from './certificates';

// CFDI Builder
export {
  ensureTotals,
  aggregateImpuestos,
  normalizeCfdiWithDefaults,
  buildCfdiFromRequest,
} from './cfdi-builder';

// CFDI Validation
export {
  validateCfdi40Minimal,
  validateStampRequest,
  validateCatalogCodes,
  validateStampRequestFull,
} from './cfdi-validation';

// PAC Service
export {
  timbrarCfdi,
  cancelarCfdi,
  verifyPacConnection,
} from './pac-facturalo';

