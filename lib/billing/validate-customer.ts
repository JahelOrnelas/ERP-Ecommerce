/**
 * Validación de datos del cliente para facturación electrónica
 */

import type { Customer } from '@prisma/client';

export interface ReceptorValidation {
  isValid: boolean;
  errors: string[];
  warnings: string[];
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
 * Valida que el régimen fiscal sea un código válido del SAT
 */
function isValidRegimenFiscal(regimen: string): boolean {
  const validRegimenes = [
    '601', '603', '605', '606', '607', '608', '609', '610',
    '611', '612', '614', '615', '616', '620', '621', '622',
    '623', '624', '625', '626',
  ];
  return validRegimenes.includes(regimen);
}

/**
 * Valida que el uso de CFDI sea un código válido del SAT
 */
function isValidUsoCFDI(uso: string): boolean {
  const validUsos = [
    'G01', 'G02', 'G03', 'I01', 'I02', 'I03', 'I04', 'I05',
    'I06', 'I07', 'I08', 'D01', 'D02', 'D03', 'D04', 'D05',
    'D06', 'D07', 'D08', 'D09', 'D10', 'S01', 'CP01', 'CN01',
  ];
  return validUsos.includes(uso);
}

/**
 * Valida que un cliente tenga los datos necesarios para ser receptor de una factura
 */
export function validateCustomerForInvoicing(customer: Customer | null): ReceptorValidation {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!customer) {
    errors.push('El cliente no existe');
    return { isValid: false, errors, warnings };
  }

  // Validar nombre
  if (!customer.name || customer.name.trim() === '') {
    errors.push('El cliente debe tener un nombre');
  }

  // Validar RFC (taxId)
  if (!customer.taxId || customer.taxId.trim() === '') {
    errors.push('El cliente debe tener un RFC (taxId)');
  } else if (!isValidRfc(customer.taxId)) {
    errors.push('El RFC del cliente no tiene un formato válido');
  }

  // Validar código postal
  if (!customer.postalCode || customer.postalCode.trim() === '') {
    errors.push('El cliente debe tener un código postal (domicilio fiscal)');
  } else if (!isValidPostalCode(customer.postalCode)) {
    errors.push('El código postal debe ser de 5 dígitos');
  }

  // Validar régimen fiscal
  if (!customer.regimenFiscal || customer.regimenFiscal.trim() === '') {
    errors.push('El cliente debe tener un régimen fiscal configurado');
  } else if (!isValidRegimenFiscal(customer.regimenFiscal)) {
    errors.push(`El régimen fiscal "${customer.regimenFiscal}" no es válido según el catálogo del SAT`);
  }

  // Validar uso de CFDI
  if (!customer.usoCFDI || customer.usoCFDI.trim() === '') {
    errors.push('El cliente debe tener un uso de CFDI configurado');
  } else if (!isValidUsoCFDI(customer.usoCFDI)) {
    errors.push(`El uso de CFDI "${customer.usoCFDI}" no es válido según el catálogo del SAT`);
  }

  // Advertencias opcionales
  if (!customer.email) {
    warnings.push('El cliente no tiene correo electrónico configurado');
  }

  if (!customer.street) {
    warnings.push('El cliente no tiene dirección completa');
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Obtiene un mensaje de error amigable basado en los errores de validación
 */
export function getValidationErrorMessage(validation: ReceptorValidation): string {
  if (validation.isValid) {
    return '';
  }

  if (validation.errors.length === 1) {
    return validation.errors[0];
  }

  return `El cliente tiene los siguientes problemas:\n${validation.errors.map(e => `• ${e}`).join('\n')}`;
}

