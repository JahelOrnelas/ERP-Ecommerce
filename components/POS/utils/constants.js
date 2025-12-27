// Constantes para el sistema POS
export const OPERATION_TYPES = {
  SALE: 'sale',
  PURCHASE: 'purchase'
};

export const PAYMENT_METHODS = {
  CASH: 'cash',
  CARD: 'card',
  CARD_CREDIT: 'card_credit',
  CARD_DEBIT: 'card_debit',
  TRANSFER: 'transfer',
  MULTIPLE: 'multiple',
  OTHER: 'other'
};

export const PAYMENT_METHOD_LABELS = {
  [PAYMENT_METHODS.CASH]: 'Efectivo',
  [PAYMENT_METHODS.CARD]: 'Tarjeta',
  [PAYMENT_METHODS.CARD_CREDIT]: 'Tarjeta de Crédito',
  [PAYMENT_METHODS.CARD_DEBIT]: 'Tarjeta de Débito',
  [PAYMENT_METHODS.TRANSFER]: 'Transferencia',
  [PAYMENT_METHODS.MULTIPLE]: 'Múltiples métodos',
  [PAYMENT_METHODS.OTHER]: 'Otro',
  // Agregar también las claves en mayúsculas para compatibilidad con el enum de Prisma
  'CASH': 'Efectivo',
  'CARD': 'Tarjeta',
  'CARD_CREDIT': 'Tarjeta de Crédito',
  'CARD_DEBIT': 'Tarjeta de Débito',
  'TRANSFER': 'Transferencia',
  'MULTIPLE': 'Múltiples métodos',
  'OTHER': 'Otro'
};

export const CASH_MOVEMENT_TYPES = {
  INCOME: 'ingreso',
  WITHDRAWAL: 'retiro'
};

export const POINTS_TYPES = {
  CAJERO: 'cajero',
  DOCTOR: 'doctor',
  PACIENTE: 'paciente'
};

export const POINTS_ACTIONS = {
  VENTA_COMPLETADA: 'venta_completada',
  COMPRA_REALIZADA: 'compra_realizada'
};

export const PRICE_TYPES = {
  RETAIL: 'retail',
  WHOLESALE: 'mayoreo'
};

export const PRICE_LABELS = {
  [PRICE_TYPES.RETAIL]: 'Público',
  [PRICE_TYPES.WHOLESALE]: 'Mayoreo'
};

// Configuración de impuestos
export const TAX_RATE = 0.16;

// Configuración de localStorage
export const STORAGE_KEYS = {
  PENDING_TICKETS: 'pos_pending_tickets'
};

// Configuración de timeouts
export const TIMEOUTS = {
  REFRESH_CASH_SESSION: 1000,
  REFRESH_AFTER_MOVEMENT: 500,
  AUTO_FOCUS_DELAY: 500,
  PRINT_DELAY: 0
};

// Configuración de toasts
export const TOAST_CONFIG = {
  DURATION: 3000
};
