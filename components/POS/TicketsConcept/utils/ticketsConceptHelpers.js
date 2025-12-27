import {
  CURRENCY_CONFIG,
  SELECTORS,
  TIMEOUTS,
  DEFAULT_ROW_CONFIG
} from './ticketsConceptConstants';

// Función para formatear moneda
export const formatCurrency = (amount) => {
  return new Intl.NumberFormat(CURRENCY_CONFIG.LOCALE, {
    style: CURRENCY_CONFIG.STYLE,
    currency: CURRENCY_CONFIG.CURRENCY
  }).format(amount);
};

// Función para generar ID único para filas
export const generateRowId = (prefix = 'row') => {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};

// Función para crear una fila vacía
export const createEmptyRow = () => ({
  id: generateRowId(),
  productId: null,
  productIdTemporal: null,
  codigo: '',
  descripcion: '',
  cantidad: DEFAULT_ROW_CONFIG.DEFAULT_QUANTITY,
  precio: DEFAULT_ROW_CONFIG.DEFAULT_PRICE,
  subtotal: DEFAULT_ROW_CONFIG.DEFAULT_SUBTOTAL,
  total: DEFAULT_ROW_CONFIG.DEFAULT_TOTAL,
  // Información de impuestos (por defecto sin impuestos para conceptos libres)
  hasTax: false,
  ivaRate: 0,
  iepsRate: 0
});

// Función para calcular totales de una fila
export const calculateRowTotals = (row) => {
  const cantidad = parseFloat(row.cantidad) || 0;
  const precio = parseFloat(row.precio) || 0;
  const total = cantidad * precio;

  return {
    ...row,
    subtotal: total.toFixed(2),
    total: total.toFixed(2)
  };
};

// Función para calcular totales generales de todas las filas
export const calculateTotalsByRows = (rows) => {
  const total = rows.reduce((sum, row) => {
    const cantidad = parseFloat(row.cantidad) || 0;
    const precio = parseFloat(row.precio) || 0;
    return sum + (cantidad * precio);
  }, 0);

  return { total };
};

// Función para auto-focus en la tabla de conceptos
export const focusOnTicketsTable = () => {
  setTimeout(() => {
    const ticketsTable = document.querySelector(SELECTORS.TICKETS_TABLE);
    if (ticketsTable) {
      ticketsTable.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const firstCodeInput = ticketsTable.querySelector(SELECTORS.CODIGO_INPUT);
      if (firstCodeInput) {
        firstCodeInput.focus();
      }
    }
  }, TIMEOUTS.AUTO_FOCUS_DELAY);
};

// Función para auto-focus en el primer input de código
export const focusFirstCodeInput = () => {
  setTimeout(() => {
    const firstInput = document.querySelector(SELECTORS.CODIGO_INPUT);
    if (firstInput) {
      firstInput.focus();
    }
  }, TIMEOUTS.AUTO_FOCUS_DELAY);
};

// Función para buscar productos por diferentes campos
export const searchProductsInFields = (products, query, fields = ['name', 'sku', 'codigo', 'clave']) => {
  if (!query || query.length < 1) {
    return [];
  }

  const queryLower = query.toLowerCase();

  return products.filter(product => {
    return fields.some(field => {
      const fieldValue = product[field];
      if (typeof fieldValue === 'string') {
        return fieldValue.toLowerCase().includes(queryLower);
      }
      return false;
    });
  });
};

// Función para buscar producto por código exacto
export const findProductByExactCode = (products, codigo) => {
  if (!codigo || !products || products.length === 0) {
    return null;
  }

  const codigoTrimmed = codigo.trim().toLowerCase();

  return products.find(product => {
    const sku = (product.sku || '').toLowerCase();
    const codigo = (product.codigo || '').toLowerCase();
    const clave = (product.clave || '').toLowerCase();

    return sku === codigoTrimmed || codigo === codigoTrimmed || clave === codigoTrimmed;
  });
};

// Función para transformar filas a items para el padre
export const transformRowsToItems = (rows) => {
  const validRows = rows.filter(row => {
    // Solo incluir filas que tengan un producto seleccionado
    const hasProduct = row.descripcion && row.descripcion.trim() !== '';
    return hasProduct;
  });

  return validRows.map((r, index) => {
    // Usar valores por defecto si están vacíos o son 0
    const quantity = parseFloat(r.cantidad) || 1; // Cantidad por defecto: 1
    const unitPrice = parseFloat(r.precio) || 0; // Precio por defecto: 0
    const subtotal = quantity * unitPrice;

    return {
      id: r.id || generateRowId('parent'),
      productId: r.productId || null,
      productIdTemporal: r.productIdTemporal || null,
      sku: r.codigo || '',
      name: r.descripcion || '',
      quantity,
      unitPrice,
      subtotal
    };
  });
};

// Función para transformar items a filas
export const transformItemsToRows = (items) => {
  if (!items || items.length === 0) {
    return [];
  }

  return items.map((item, index) => ({
    id: item.id || generateRowId('item'),
    productId: item.productId || null,
    productIdTemporal: item.productIdTemporal || null,
    codigo: item.sku || '',
    descripcion: item.name || '',
    cantidad: String(item.quantity || '1'),
    precio: String(item.unitPrice || ''),
    subtotal: item.subtotal || 0,
    total: item.subtotal || 0
  }));
};

// Función para validar si una fila está vacía
export const isRowEmpty = (row) => {
  return !row.codigo && !row.descripcion && !row.cantidad && !row.precio;
};

// Función para validar si la última fila está vacía
export const isLastRowEmpty = (rows) => {
  if (rows.length === 0) return true;
  const lastRow = rows[rows.length - 1];
  return isRowEmpty(lastRow);
};

// Función para obtener información de stock de un producto
export const getProductStockInfo = (product) => {
  return {
    available: product.stock || 0,
    total: product.stockTotal || 0,
    apartados: product.stockApartados || 0
  };
};

// Función para calcular stock restante considerando otras filas
export const calculateRemainingStock = (productId, currentRowIndex, rows, products) => {
  const product = products.find(p => p.id === productId);
  const availableStock = product?.stock || 0;

  // Cantidad ya usada en otras filas del mismo producto (excluyendo la fila actual)
  const usedInOtherRows = rows.reduce((sum, row, idx) => {
    if (idx === currentRowIndex) return sum;
    if (row.productId === productId) {
      const qty = parseFloat(row.cantidad) || 0;
      return sum + qty;
    }
    return sum;
  }, 0);

  return Math.max(0, availableStock - usedInOtherRows);
};

// Función para obtener el índice de fila existente de un producto
export const findExistingProductRowIndex = (rows, product) => {
  return rows.findIndex(row =>
    row.codigo === product.sku && row.descripcion === product.name
  );
};

// Función para validar si se debe limpiar información de producto al editar
export const shouldClearProductInfo = (field) => {
  return field === 'codigo' || field === 'descripcion';
};

// Función para obtener el siguiente índice de fila para foco
export const getNextFocusRowIndex = (currentIndex, rowsLength, isDeleting = false) => {
  if (isDeleting) {
    return currentIndex > 0 ? currentIndex - 1 : 0;
  }
  return currentIndex;
};

// Función para validar teclas de navegación
export const isNavigationKey = (key) => {
  return ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Tab'].includes(key);
};

// Función para validar teclas de acción
export const isActionKey = (key, ctrlKey = false) => {
  if (ctrlKey) {
    return ['Enter', 'Delete'].includes(key);
  }
  return ['Delete', 'Escape'].includes(key);
};

// Función para obtener el selector de referencia de celda
export const getCellRefKey = (rowIndex, colName) => {
  return `${rowIndex}-${colName}`;
};

// Función para formatear números con decimales
export const formatNumber = (value, decimals = 2) => {
  const num = parseFloat(value) || 0;
  return num.toFixed(decimals);
};

// Función para obtener el precio base de un producto
export const getBasePrice = (product) => {
  return product.prices?.[0]?.amount || product.price || 0;
};
