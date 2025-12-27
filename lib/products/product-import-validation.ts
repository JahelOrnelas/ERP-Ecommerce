/**
 * Validación y transformación de filas importadas de productos
 */

import {
  PRODUCT_IMPORT_SCHEMA,
  ProductImportField,
  ParsedProduct,
  RowValidationResult,
} from './product-import-schema';

/**
 * Parsea un valor booleano desde diferentes formatos de texto
 */
export function parseBoolean(value: any): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') {
    const normalized = value.toLowerCase().trim();
    const trueValues = ['true', 'si', 'sí', 'yes', '1', 'activo', 'active', 'enabled', 'habilitado'];
    return trueValues.includes(normalized);
  }
  return false;
}

/**
 * Parsea un valor numérico desde texto
 * Maneja formatos con comas como separador decimal
 */
export function parseNumber(value: any): number | null {
  if (typeof value === 'number') {
    return isNaN(value) ? null : value;
  }
  if (typeof value === 'string') {
    // Remover símbolos de moneda y espacios
    let cleaned = value.replace(/[$€£¥\s]/g, '').trim();
    
    // Si tiene coma como separador decimal (formato europeo/latino)
    if (cleaned.includes(',') && !cleaned.includes('.')) {
      cleaned = cleaned.replace(',', '.');
    } else if (cleaned.includes(',') && cleaned.includes('.')) {
      // Formato con miles (1,234.56 o 1.234,56)
      // Determinar cuál es el separador decimal basado en posición
      const commaPos = cleaned.lastIndexOf(',');
      const dotPos = cleaned.lastIndexOf('.');
      
      if (commaPos > dotPos) {
        // La coma es el separador decimal (1.234,56)
        cleaned = cleaned.replace(/\./g, '').replace(',', '.');
      } else {
        // El punto es el separador decimal (1,234.56)
        cleaned = cleaned.replace(/,/g, '');
      }
    }
    
    const parsed = parseFloat(cleaned);
    return isNaN(parsed) ? null : parsed;
  }
  return null;
}

/**
 * Limpia y normaliza un valor string
 */
export function cleanString(value: any): string {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

/**
 * Valida el formato de una URL
 * Solo valida el formato, no hace peticiones HTTP
 */
export function validateUrlFormat(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  
  const trimmed = url.trim();
  if (trimmed.length === 0) return false;
  
  // Regex para validar formato básico de URL (http/https)
  // Permite URLs con o sin protocolo, pero preferimos con protocolo
  const urlPattern = /^(https?:\/\/)?([\da-z\.-]+)\.([a-z\.]{2,6})([\/\w \.-]*)*\/?(\?[&#]*[\w\=]*)?$/i;
  
  // Validación más estricta: debe tener protocolo http o https
  const strictUrlPattern = /^https?:\/\/[^\s]+$/i;
  
  return strictUrlPattern.test(trimmed);
}

/**
 * Parsea y valida URLs de imágenes separadas por comas
 * Retorna array de URLs válidas y array de errores para URLs inválidas
 */
export function parseImageUrls(value: string): { 
  validUrls: string[]; 
  invalidUrls: string[];
  errors: string[];
} {
  const result = {
    validUrls: [] as string[],
    invalidUrls: [] as string[],
    errors: [] as string[]
  };
  
  if (!value || typeof value !== 'string') {
    return result;
  }
  
  // Separar por comas y limpiar espacios
  const urls = value
    .split(',')
    .map(url => url.trim())
    .filter(url => url.length > 0);
  
  // Validar cada URL
  urls.forEach((url, index) => {
    if (validateUrlFormat(url)) {
      result.validUrls.push(url);
    } else {
      result.invalidUrls.push(url);
      result.errors.push(`URL de imagen ${index + 1} inválida: "${url}"`);
    }
  });
  
  return result;
}

/**
 * Valida un valor contra un campo del esquema
 */
export function validateFieldValue(
  value: any,
  field: ProductImportField
): { isValid: boolean; error?: string; parsedValue?: any } {
  const cleanedValue = value === null || value === undefined || value === '' ? null : value;
  
  // Validar campo requerido
  if (field.required && cleanedValue === null) {
    return {
      isValid: false,
      error: `El campo "${field.label}" es requerido`,
    };
  }
  
  // Si no hay valor y no es requerido, usar valor por defecto
  if (cleanedValue === null) {
    return {
      isValid: true,
      parsedValue: field.defaultValue !== undefined ? field.defaultValue : null,
    };
  }
  
  // Validar según tipo
  switch (field.type) {
    case 'string': {
      // Manejo especial para el campo 'images'
      if (field.key === 'images') {
        const strValue = cleanString(cleanedValue);
        if (!strValue) {
          return { isValid: true, parsedValue: null };
        }
        
        const { validUrls, invalidUrls, errors } = parseImageUrls(strValue);
        
        // Si hay URLs inválidas, agregar advertencias pero permitir continuar con las válidas
        if (invalidUrls.length > 0) {
          return {
            isValid: true, // No bloqueamos la importación, solo omitimos URLs inválidas
            parsedValue: validUrls.length > 0 ? validUrls.join(',') : null,
            error: errors.length > 0 ? errors.join('; ') : undefined, // Advertencia opcional
          };
        }
        
        // Validar máximo de imágenes (8 según el código existente)
        if (validUrls.length > 8) {
          return {
            isValid: false,
            error: `El campo "${field.label}" no puede tener más de 8 imágenes`,
          };
        }
        
        return { 
          isValid: true, 
          parsedValue: validUrls.length > 0 ? validUrls.join(',') : null 
        };
      }
      
      // Validación normal para otros campos string
      const strValue = cleanString(cleanedValue);
      if (field.maxLength && strValue.length > field.maxLength) {
        return {
          isValid: false,
          error: `El campo "${field.label}" excede la longitud máxima de ${field.maxLength} caracteres`,
        };
      }
      return { isValid: true, parsedValue: strValue };
    }
    
    case 'number':
    case 'decimal': {
      const numValue = parseNumber(cleanedValue);
      if (numValue === null) {
        return {
          isValid: false,
          error: `El campo "${field.label}" debe ser un número válido`,
        };
      }
      if (field.min !== undefined && numValue < field.min) {
        return {
          isValid: false,
          error: `El campo "${field.label}" debe ser mayor o igual a ${field.min}`,
        };
      }
      if (field.max !== undefined && numValue > field.max) {
        return {
          isValid: false,
          error: `El campo "${field.label}" debe ser menor o igual a ${field.max}`,
        };
      }
      return { isValid: true, parsedValue: numValue };
    }
    
    case 'boolean': {
      return { isValid: true, parsedValue: parseBoolean(cleanedValue) };
    }
    
    default:
      return { isValid: true, parsedValue: cleanedValue };
  }
}

/**
 * Transforma una fila del archivo a un objeto de producto según el mapeo
 * 
 * @param row Array de valores de la fila
 * @param mapping Mapeo de índice de columna a clave de campo
 * @returns Objeto con los valores mapeados (sin validar)
 */
export function transformRowToRawProduct(
  row: any[],
  mapping: Record<number, string>
): Record<string, any> {
  const product: Record<string, any> = {};
  const prices: Array<{ priceListId: string; price: number }> = [];
  const stocks: Array<{ branchId: string; stock: number }> = [];
  
  for (const [columnIndexStr, fieldKey] of Object.entries(mapping)) {
    const columnIndex = parseInt(columnIndexStr, 10);
    if (isNaN(columnIndex) || columnIndex >= row.length) continue;
    
    const value = row[columnIndex];
    
    // Manejar campos dinámicos de precio
    if (fieldKey.startsWith('price_')) {
      const priceListId = fieldKey.replace('price_', '');
      const priceValue = parseNumber(value);
      if (priceValue !== null && priceValue > 0) {
        prices.push({ priceListId, price: priceValue });
      }
    }
    // Manejar campos dinámicos de stock
    else if (fieldKey.startsWith('stock_')) {
      const branchId = fieldKey.replace('stock_', '');
      const stockValue = parseNumber(value);
      if (stockValue !== null && stockValue >= 0) {
        stocks.push({ branchId, stock: stockValue });
      }
    }
    // Campos básicos
    else {
      product[fieldKey] = value;
    }
  }
  
  // Agregar precios y stocks si existen
  if (prices.length > 0) {
    product.prices = prices;
  }
  if (stocks.length > 0) {
    product.stocks = stocks;
  }
  
  return product;
}

/**
 * Valida y transforma una fila del archivo a un producto válido
 * 
 * @param row Array de valores de la fila
 * @param rowIndex Índice de la fila (para reportes de error)
 * @param mapping Mapeo de índice de columna a clave de campo
 * @param dynamicSchema Esquema dinámico con precios y stocks (opcional)
 * @returns Resultado de la validación con datos parseados si es válido
 */
export function validateProductRow(
  row: any[],
  rowIndex: number,
  mapping: Record<number, string>,
  dynamicSchema?: {
    priceFields?: Array<{ key: string; priceListId: string; required?: boolean }>;
    stockFields?: Array<{ key: string; branchId: string }>;
  }
): RowValidationResult {
  const errors: string[] = [];
  const parsedProduct: Record<string, any> = {};
  
  // Obtener los valores mapeados
  const rawProduct = transformRowToRawProduct(row, mapping);
  
  // Validar cada campo del esquema básico
  for (const field of PRODUCT_IMPORT_SCHEMA) {
    const rawValue = rawProduct[field.key];
    const validation = validateFieldValue(rawValue, field);
    
    if (!validation.isValid && validation.error) {
      errors.push(validation.error);
    } else {
      parsedProduct[field.key] = validation.parsedValue;
    }
  }
  
  // Validar precios dinámicos
  if (rawProduct.prices && Array.isArray(rawProduct.prices)) {
    parsedProduct.prices = rawProduct.prices;
    
    // Verificar que haya al menos un precio válido
    if (!parsedProduct.prices || parsedProduct.prices.length === 0) {
      // Verificar si hay un precio requerido (lista por defecto)
      const defaultPriceField = dynamicSchema?.priceFields?.find(pf => pf.required);
      if (defaultPriceField) {
        errors.push(`El precio en "${defaultPriceField.key}" es requerido`);
      } else {
        errors.push('Se requiere al menos un precio válido en alguna lista de precios');
      }
    } else {
      // Verificar que al menos un precio sea válido
      const hasValidPrice = parsedProduct.prices.some((p: any) => p.price > 0);
      if (!hasValidPrice) {
        errors.push('Se requiere al menos un precio válido mayor a 0');
      }
    }
  } else {
    // No hay precios mapeados
    const defaultPriceField = dynamicSchema?.priceFields?.find(pf => pf.required);
    if (defaultPriceField) {
      errors.push(`El precio en "${defaultPriceField.key}" es requerido`);
    } else {
      errors.push('Se requiere al menos un precio válido en alguna lista de precios');
    }
  }
  
  // Validar stocks dinámicos
  if (rawProduct.stocks && Array.isArray(rawProduct.stocks)) {
    parsedProduct.stocks = rawProduct.stocks.map((s: any) => ({
      branchId: s.branchId,
      stock: s.stock >= 0 ? s.stock : 0
    }));
  }
  
  // Validaciones adicionales de negocio
  const finalPrice = parsedProduct.prices?.[0]?.price;
  if (finalPrice && parsedProduct.cost) {
    if (finalPrice < parsedProduct.cost) {
      // Solo advertencia, no error - permitir pero informar
      // errors.push('El precio de venta es menor al costo');
    }
  }
  
  if (errors.length > 0) {
    return {
      isValid: false,
      errors,
      rowIndex,
    };
  }
  
  return {
    isValid: true,
    errors: [],
    rowIndex,
    data: parsedProduct as ParsedProduct,
  };
}

/**
 * Valida múltiples filas y retorna un resumen de validación
 */
export function validateAllRows(
  rows: any[][],
  mapping: Record<number, string>
): {
  validRows: RowValidationResult[];
  invalidRows: RowValidationResult[];
  totalValid: number;
  totalInvalid: number;
} {
  const validRows: RowValidationResult[] = [];
  const invalidRows: RowValidationResult[] = [];
  
  for (let i = 0; i < rows.length; i++) {
    const result = validateProductRow(rows[i], i, mapping);
    if (result.isValid) {
      validRows.push(result);
    } else {
      invalidRows.push(result);
    }
  }
  
  return {
    validRows,
    invalidRows,
    totalValid: validRows.length,
    totalInvalid: invalidRows.length,
  };
}

/**
 * Transforma una fila validada a un objeto de producto listo para el backend
 * Incluye valores por defecto para campos no mapeados
 */
export function transformRowToProduct(
  row: any[],
  mapping: Record<number, string>
): ParsedProduct | null {
  const result = validateProductRow(row, 0, mapping);
  
  if (!result.isValid || !result.data) {
    return null;
  }
  
  // Aplicar valores por defecto
  const product = result.data;
  
  if (product.isActive === undefined || product.isActive === null) {
    product.isActive = true;
  }
  
  if (product.hasTax === undefined || product.hasTax === null) {
    product.hasTax = false;
  }
  
  return product;
}

/**
 * Genera un preview de los datos transformados para mostrar al usuario
 * Solo procesa las primeras N filas
 */
export function generatePreview(
  rows: any[][],
  mapping: Record<number, string>,
  limit: number = 10
): Array<{
  rowIndex: number;
  isValid: boolean;
  errors: string[];
  data: Record<string, any>;
}> {
  const preview: Array<{
    rowIndex: number;
    isValid: boolean;
    errors: string[];
    data: Record<string, any>;
  }> = [];
  
  const rowsToProcess = rows.slice(0, limit);
  
  for (let i = 0; i < rowsToProcess.length; i++) {
    const row = rowsToProcess[i];
    const rawProduct = transformRowToRawProduct(row, mapping);
    const validation = validateProductRow(row, i, mapping);
    
    preview.push({
      rowIndex: i,
      isValid: validation.isValid,
      errors: validation.errors,
      data: validation.isValid && validation.data ? validation.data : rawProduct,
    });
  }
  
  return preview;
}

/**
 * Prepara los productos validados para envío al backend
 */
export function prepareProductsForImport(
  rows: any[][],
  mapping: Record<number, string>,
  dynamicSchema?: {
    priceFields?: Array<{ key: string; priceListId: string; required?: boolean }>;
    stockFields?: Array<{ key: string; branchId: string }>;
  }
): {
  products: ParsedProduct[];
  errors: Array<{
    rowIndex: number;
    errors: string[];
  }>;
} {
  const products: ParsedProduct[] = [];
  const errors: Array<{ rowIndex: number; errors: string[] }> = [];
  
  for (let i = 0; i < rows.length; i++) {
    const validation = validateProductRow(rows[i], i, mapping, dynamicSchema);
    
    if (validation.isValid && validation.data) {
      // Aplicar valores por defecto
      if (validation.data.isActive === undefined || validation.data.isActive === null) {
        validation.data.isActive = true;
      }
      if (validation.data.hasTax === undefined || validation.data.hasTax === null) {
        validation.data.hasTax = false;
      }
      products.push(validation.data);
    } else {
      errors.push({
        rowIndex: i,
        errors: validation.errors,
      });
    }
  }
  
  return { products, errors };
}

