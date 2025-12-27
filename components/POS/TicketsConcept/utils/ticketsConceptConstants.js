// Columnas de navegación en la tabla
export const NAVIGATION_COLUMNS = ['codigo', 'descripcion', 'cantidad', 'precio'];

// Timeouts para operaciones asíncronas
export const TIMEOUTS = {
  AUTO_FOCUS_DELAY: 100,
  EXACT_CODE_SEARCH_DELAY: 50,
  ROW_UPDATE_DELAY: 100,
  KEYBOARD_NAVIGATION_DELAY: 50,
  MODAL_FOCUS_DELAY: 100,
  TABLE_CLEAR_DELAY: 100,
  ROW_CONSOLIDATION_DELAY: 150
};

// Tipos de alertas de stock
export const STOCK_ALERT_TYPES = {
  QUANTITY_EXCEEDED: 'quantity_exceeded',
  QUANTITY_ADJUSTED: 'quantity_adjusted',
  NO_STOCK: 'no_stock',
  PRODUCT_RESERVED: 'product_reserved'
};

// Tipos de operación
export const OPERATION_TYPES = {
  SALE: 'sale',
  PURCHASE: 'purchase'
};

// Configuración por defecto para filas
export const DEFAULT_ROW_CONFIG = {
  DEFAULT_QUANTITY: '1',
  DEFAULT_PRICE: '',
  DEFAULT_SUBTOTAL: 0,
  DEFAULT_TOTAL: 0
};

// Configuración de búsqueda
export const SEARCH_CONFIG = {
  MIN_SEARCH_LENGTH: 1,
  MAX_SEARCH_RESULTS: 10,
  SEARCH_FIELDS: ['name', 'sku', 'codigo', 'clave']
};

// Configuración de navegación por teclado
export const KEYBOARD_CONFIG = {
  NAVIGATION_KEYS: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'],
  ACTION_KEYS: ['Enter', 'Tab', 'Delete', 'Escape'],
  SHORTCUT_KEYS: {
    NEW_ROW: 'Ctrl+Enter',
    DELETE_ROW: 'Ctrl+Delete',
    SEARCH_PRODUCT: 'F2',
    GOTO_CHECKOUT: 'F8'
  }
};

// Mensajes de validación
export const VALIDATION_MESSAGES = {
  NO_PERMISSIONS_PURCHASE: 'No tienes permiso para realizar compras.',
  NO_STOCK_AVAILABLE: 'Este producto no tiene stock disponible.',
  QUANTITY_EXCEEDED: 'Cantidad excedida',
  QUANTITY_ADJUSTED: 'Cantidad ajustada',
  PRODUCT_RESERVED: 'Producto apartado',
  NO_STOCK: 'Sin existencia'
};

// Configuración de formato de moneda
export const CURRENCY_CONFIG = {
  LOCALE: 'es-MX',
  CURRENCY: 'MXN',
  STYLE: 'currency'
};

// Atributos de datos para elementos DOM
export const DATA_ATTRIBUTES = {
  CODIGO_INPUT: 'data-codigo-input',
  ROW_INDEX: 'data-row-index',
  TICKETS_TABLE_AREA: 'data-area'
};

// Selectores CSS comunes
export const SELECTORS = {
  CODIGO_INPUT: 'input[data-codigo-input="true"]',
  TICKETS_TABLE: '[data-area="tickets-table"]',
  FIRST_CODE_INPUT: 'input[data-codigo-input="true"]:first-of-type'
};
