// Tipos compartidos para TicketsConcept

export interface TicketRow {
  id: string;
  productId: string | null;
  productIdTemporal: string | null;
  cantidad: string;
  codigo: string;
  descripcion?: string;
  kilos: string;
  precio: string;
  priceId: string | null;
  subtotal: number;
  impuesto: number;
  total: number;
  // Información de impuestos del producto
  hasTax?: boolean;
  ivaRate?: number | null;
  iepsRate?: number | null;
}

export interface Product {
  id: string;
  idTemporal?: string;
  name: string;
  sku?: string;
  codigo?: string;
  clave?: string;
  descripcion?: string;
  price: number;
  cost?: number | null;
  stock?: number;
  stockTotal?: number;
  stockApartados?: number;
  prices?: ProductPrice[];
  pricesHistorial?: PriceHistorial[];
  // Información de impuestos
  hasTax?: boolean;
  ivaRate?: number | null;
  iepsRate?: number | null;
}

export interface ProductPrice {
  id: string;
  amount: number;
  priceListId?: string;
  priceListName?: string;
}

export interface PriceHistorial {
  precio: number;
  nombre?: string;
  fecha_alta?: string;
}

export interface TicketItem {
  id?: string;
  productId?: string;
  productIdTemporal?: string;
  sku?: string;
  name?: string;
  quantity?: number;
  kilos?: number;
  unitPrice?: number;
  priceId?: string;
  subtotal?: number;
  impuesto?: number;
  total?: number;
  // Información de impuestos del producto
  hasTax?: boolean;
  ivaRate?: number | null;
  iepsRate?: number | null;
}

export interface FocusedCell {
  row: number;
  col: ColumnName;
}

export interface ActiveCell {
  row: number;
  col: string;
}

export interface StockInfo {
  available: number;
  total: number;
  apartados: number;
}

export interface ValidationResult {
  isValid: boolean;
  adjustedQuantity: number;
  message?: string;
  stockInfo?: StockInfo;
}

export interface FreeConceptValidationResult {
  isValid: boolean;
  freeConcepts: TicketRow[];
}

export interface ConsolidationResult {
  consolidated: boolean;
  existingRowIndex?: number;
  newRowIndex?: number;
}

export type OperationType = 'sale' | 'purchase';
export type ColumnName = 'codigo' | 'cantidad' | 'precio';

