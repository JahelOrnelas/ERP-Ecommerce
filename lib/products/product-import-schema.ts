/**
 * Esquema de campos importables para productos
 * Define la estructura, validaciones y metadatos de cada campo
 */

export type FieldType = 'string' | 'number' | 'boolean' | 'decimal';

export interface ProductImportField {
  /** Clave interna del campo (ej: 'sku', 'name') */
  key: string;
  /** Etiqueta amigable para la UI */
  label: string;
  /** Si el campo es requerido */
  required: boolean;
  /** Tipo de dato esperado */
  type: FieldType;
  /** Descripción del campo para ayuda al usuario */
  description?: string;
  /** Valor mínimo (para números) */
  min?: number;
  /** Valor máximo (para números) */
  max?: number;
  /** Longitud máxima (para strings) */
  maxLength?: number;
  /** Valor por defecto si no se proporciona */
  defaultValue?: any;
}

/**
 * Esquema de campos importables del producto (Fase 1 - Campos básicos)
 */
export const PRODUCT_IMPORT_SCHEMA: ProductImportField[] = [
  {
    key: 'sku',
    label: 'SKU',
    required: true,
    type: 'string',
    description: 'Código único del producto',
    maxLength: 50,
  },
  {
    key: 'name',
    label: 'Nombre',
    required: true,
    type: 'string',
    description: 'Nombre del producto',
    maxLength: 255,
  },
  {
    key: 'description',
    label: 'Descripción',
    required: false,
    type: 'string',
    description: 'Descripción detallada del producto',
    maxLength: 1000,
  },
  {
    key: 'cost',
    label: 'Costo',
    required: true,
    type: 'decimal',
    description: 'Costo de adquisición del producto',
    min: 0.01,
  },
  {
    key: 'barcode',
    label: 'Código de Barras',
    required: false,
    type: 'string',
    description: 'Código de barras o EAN del producto',
    maxLength: 50,
  },
  {
    key: 'isActive',
    label: 'Activo',
    required: false,
    type: 'boolean',
    description: 'Si el producto está activo para venta',
    defaultValue: true,
  },
  {
    key: 'hasTax',
    label: 'Aplica IVA',
    required: false,
    type: 'boolean',
    description: 'Si el producto tiene impuestos',
    defaultValue: false,
  },
  {
    key: 'weight',
    label: 'Peso (kg)',
    required: false,
    type: 'decimal',
    description: 'Peso del producto en kilogramos',
    min: 0,
  },
  {
    key: 'claveSat',
    label: 'Clave SAT',
    required: false,
    type: 'string',
    description: 'Clave de producto o servicio SAT (ej: 01010101)',
    maxLength: 20,
  },
  {
    key: 'claveUnidad',
    label: 'Unidad SAT',
    required: false,
    type: 'string',
    description: 'Clave de unidad SAT (ej: H87 para Pieza, MTR para Metro, KGM para Kilogramo)',
    maxLength: 20,
  },
  {
    key: 'ivaRate',
    label: 'Tasa IVA (%)',
    required: false,
    type: 'decimal',
    description: 'Porcentaje de IVA si aplica',
    min: 0,
    max: 100,
  },
  {
    key: 'iepsRate',
    label: 'Tasa IEPS (%)',
    required: false,
    type: 'decimal',
    description: 'Porcentaje de IEPS si aplica',
    min: 0,
    max: 100,
  },
  {
    key: 'category',
    label: 'Categoría',
    required: false,
    type: 'string',
    description: 'Nombre de la categoría del producto',
    maxLength: 255,
  },
  {
    key: 'brand',
    label: 'Marca',
    required: false,
    type: 'string',
    description: 'Nombre de la marca (separar múltiples con coma)',
    maxLength: 255,
  },
  {
    key: 'model',
    label: 'Modelo',
    required: false,
    type: 'string',
    description: 'Nombre del modelo (separar múltiples con coma)',
    maxLength: 255,
  },
  {
    key: 'year',
    label: 'Año',
    required: false,
    type: 'string',
    description: 'Año del producto (separar múltiples con coma)',
    maxLength: 50,
  },
  {
    key: 'color',
    label: 'Color',
    required: false,
    type: 'string',
    description: 'Color del producto (separar múltiples con coma)',
    maxLength: 255,
  },
  {
    key: 'size',
    label: 'Talla/Tamaño',
    required: false,
    type: 'string',
    description: 'Talla o tamaño (separar múltiples con coma)',
    maxLength: 255,
  },
  {
    key: 'includeOnline',
    label: 'Incluir en Catálogo Online',
    required: false,
    type: 'boolean',
    description: 'Si el producto se incluye en el catálogo online',
    defaultValue: false,
  },
  {
    key: 'images',
    label: 'Imágenes',
    required: false,
    type: 'string',
    description: 'URLs de imágenes separadas por comas (ej: https://ejemplo.com/img1.jpg,https://ejemplo.com/img2.jpg)',
  },
];

/**
 * Obtiene los campos requeridos del esquema
 */
export function getRequiredFields(): ProductImportField[] {
  return PRODUCT_IMPORT_SCHEMA.filter(field => field.required);
}

/**
 * Obtiene los campos opcionales del esquema
 */
export function getOptionalFields(): ProductImportField[] {
  return PRODUCT_IMPORT_SCHEMA.filter(field => !field.required);
}

/**
 * Obtiene un campo por su clave
 */
export function getFieldByKey(key: string): ProductImportField | undefined {
  return PRODUCT_IMPORT_SCHEMA.find(field => field.key === key);
}

/**
 * Obtiene todas las claves de campos del esquema
 */
export function getAllFieldKeys(): string[] {
  return PRODUCT_IMPORT_SCHEMA.map(field => field.key);
}

/**
 * Tipo para el mapeo de columnas del archivo a campos internos
 * Clave: nombre de columna del archivo
 * Valor: clave del campo interno
 */
export type ColumnMapping = Record<string, string>;

/**
 * Tipo para un producto parseado del archivo
 */
export interface ParsedProduct {
  sku: string;
  name: string;
  description?: string;
  cost: number;
  price?: number; // Precio de lista por defecto (opcional si hay precios dinámicos)
  barcode?: string;
  isActive?: boolean;
  hasTax?: boolean;
  weight?: number;
  claveSat?: string; // Clave SAT (ej: 01010101)
  claveUnidad?: string; // Clave de unidad SAT (ej: H87, MTR, KGM)
  ivaRate?: number;
  iepsRate?: number;
  includeOnline?: boolean;
  // Características (nombres que se buscarán por ID)
  category?: string; // Nombre de categoría
  brand?: string; // Nombres de marcas separados por coma
  model?: string; // Nombres de modelos separados por coma
  year?: string; // Años separados por coma
  color?: string; // Nombres de colores separados por coma
  size?: string; // Nombres de tallas/tamaños separados por coma
  images?: string; // URLs de imágenes separadas por comas
  // Campos dinámicos
  prices?: Array<{ priceListId: string; price: number }>; // Precios por lista
  stocks?: Array<{ branchId: string; stock: number }>; // Stocks por sucursal
}

/**
 * Tipo para el resultado de validación de una fila
 */
export interface RowValidationResult {
  isValid: boolean;
  errors: string[];
  rowIndex: number;
  data?: ParsedProduct;
}

/**
 * Tipo para el resultado de la importación
 */
export interface ImportResult {
  total: number;
  successful: number;
  failed: number;
  errors: Array<{
    rowIndex: number;
    sku?: string;
    errors: string[];
  }>;
  createdProducts: Array<{
    id: string;
    sku: string;
    name: string;
  }>;
  updatedProducts: Array<{
    id: string;
    sku: string;
    name: string;
  }>;
  createdFeatures: {
    categories: number;
    brands: number;
    models: number;
    years: number;
    colors: number;
    sizes: number;
  };
}

