import { useState, useEffect, useRef, useCallback } from 'react';

const useInvoiceConceptRows = ({
  items = [],
  onChange,
  clearTable = false,
  onTableCleared,
  products = [],
  operationType = 'sale',
  canSellWithoutStock = false,
  canSellFreeConcepts = true,
  canCreateFreeConcept = () => true
}) => {
  const [rows, setRows] = useState([]);
  const isUpdatingFromItems = useRef(false);
  const lastItemsLength = useRef(-1);
  const isInitialMount = useRef(true);
  const lastItemsSignature = useRef(null);
  const onChangeRef = useRef(onChange);
  const isAddingRowRef = useRef(false);
  const updateTimeoutRef = useRef({});
  const skipSyncRef = useRef(false);

  // Actualizar el ref cuando cambie onChange
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Limpiar timeouts al desmontar
  useEffect(() => {
    return () => {
      Object.values(updateTimeoutRef.current).forEach(timeout => {
        if (timeout) clearTimeout(timeout);
      });
    };
  }, []);

  // Crear fila vacía con campos adicionales para facturación
  const createEmptyRow = useCallback(() => ({
    id: `row-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    productId: null,
    productIdTemporal: null,
    codigo: '',
    descripcion: '',
    claveSAT: '', // ⭐ NUEVO - Clave SAT del producto
    claveUnidad: '', // ⭐ NUEVO - Clave de unidad del producto
    cantidad: '1',
    precio: '',
    priceId: null,
    subtotal: 0,
    total: 0,
    // Información de impuestos
    hasTax: false,
    ivaRate: 0,
    iepsRate: 0
  }), []);

  // Calcular totales de una fila
  // NOTA: Solo calcular impuestos si el producto tiene hasTax configurado
  // Si no tiene impuestos, se mostrará $0.00 y el usuario debe configurarlos manualmente
  const calculateRowTotals = useCallback((row) => {
    const cantidad = parseFloat(row.cantidad) || 0;
    const precio = parseFloat(row.precio) || 0;
    const subtotal = cantidad * precio;

    // Calcular impuestos solo si el producto tiene hasTax configurado
    let impuesto = 0;
    const hasTax = row.hasTax === true || row.hasTax === 'true' || row.hasTax === 1;

    if (hasTax) {
      // Producto con impuestos configurados: usar las tasas del producto
      const ivaRate = row.ivaRate !== undefined && row.ivaRate !== null
        ? (typeof row.ivaRate === 'string' ? parseFloat(row.ivaRate) : row.ivaRate)
        : 0;
      const iepsRate = row.iepsRate !== undefined && row.iepsRate !== null
        ? (typeof row.iepsRate === 'string' ? parseFloat(row.iepsRate) : row.iepsRate)
        : 0;
      impuesto = subtotal * (ivaRate + iepsRate);
    }
    // Si no tiene hasTax, impuesto = 0 (el usuario debe configurarlo manualmente)

    const total = subtotal + impuesto;

    return {
      ...row,
      subtotal: subtotal.toFixed(2),
      impuesto: impuesto.toFixed(2),
      total: total.toFixed(2)
    };
  }, []);

  // Stock restante considerando otras filas del ticket del mismo producto
  const getRemainingAvailableForRow = useCallback((productId, rowIndex) => {
    const product = products.find(p => p.id === productId);
    const availableStock = product?.stock || 0;
    const usedInOtherRows = rows.reduce((sum, row, idx) => {
      if (idx === rowIndex) return sum;
      if (row.productId === productId) {
        const qty = parseFloat(row.cantidad) || 0;
        return sum + qty;
      }
      return sum;
    }, 0);
    return Math.max(0, availableStock - usedInOtherRows);
  }, [rows, products]);

  // Función interna para actualizar fila (sin debounce)
  const updateRowInternal = useCallback((rowIndex, field, value) => {
    setRows(prevRows => {
      const newRows = [...prevRows];
      const shouldClearProduct = field === 'codigo' || field === 'descripcion';
      const currentRow = newRows[rowIndex];

      // Validar permisos para conceptos libres
      if (!currentRow.productId && !canSellFreeConcepts) {
        if (field === 'descripcion' || field === 'cantidad' || field === 'precio' || field === 'claveSAT' || field === 'claveUnidad') {
          if (window.uiAlert?.warning) {
            window.uiAlert.warning(
              'Campo Restringido',
              'No tienes permisos para crear conceptos libres. Solo puedes escribir códigos de productos existentes.'
            );
          }
          return prevRows;
        }
      }

      // Validar cantidad si es modo venta y el campo es cantidad
      if (field === 'cantidad' && operationType === 'sale' && currentRow.productId) {
        const product = products.find(p => p.id === currentRow.productId);
        if (product) {
          const requestedQuantity = parseFloat(value) || 0;
          const remainingAvailable = getRemainingAvailableForRow(product.id, rowIndex);

          if (requestedQuantity > remainingAvailable && !canSellWithoutStock && remainingAvailable >= 0) {
            const currentQuantity = parseFloat(currentRow.cantidad) || 0;
            if (Math.abs(requestedQuantity - currentQuantity) > 0.01) {
              const stockTotal = product.stockTotal || 0;
              const stockApartados = product.stockApartados || 0;

              setTimeout(() => {
                if (window.uiAlert?.warning) {
                  if (stockTotal > 0 && stockApartados > 0) {
                    window.uiAlert.warning(
                      'Cantidad excedida',
                      `No se puede vender ${requestedQuantity} unidades de ${product.name}. Disponible restante: ${remainingAvailable} (${stockTotal} total - ${stockApartados} apartados)`
                    );
                  } else {
                    window.uiAlert.warning(
                      'Cantidad excedida',
                      `No se puede vender ${requestedQuantity} unidades de ${product.name}. Disponible restante: ${remainingAvailable}`
                    );
                  }
                }
              }, 0);
            }

            value = String(Math.max(0, remainingAvailable));
          }
        }
      }

      // Manejar campos de impuestos especialmente
      if (field === 'hasTax' || field === 'ivaRate' || field === 'iepsRate') {
        // Convertir hasTax a boolean o string según el valor
        if (field === 'hasTax') {
          value = value === true || value === 'true' || value === 1 || value === '1';
        }
      }

      newRows[rowIndex] = calculateRowTotals({
        ...currentRow,
        [field]: value,
        ...(shouldClearProduct ? { productId: null, productIdTemporal: null } : {})
      });
      return newRows;
    });
  }, [operationType, products, canSellWithoutStock, getRemainingAvailableForRow, calculateRowTotals, canSellFreeConcepts]);

  // Función para actualizar configuración de impuestos (múltiples campos a la vez)
  const updateRowTaxConfig = useCallback((rowIndex, taxConfig) => {
    setRows(prevRows => {
      const newRows = [...prevRows];
      const currentRow = newRows[rowIndex];

      newRows[rowIndex] = calculateRowTotals({
        ...currentRow,
        hasTax: true,
        ivaRate: taxConfig.ivaRate,
        iepsRate: taxConfig.iepsRate
      });

      return newRows;
    });
  }, [calculateRowTotals]);

  // Función para actualizar inmediatamente el valor visual (sin debounce)
  const updateRowImmediate = useCallback((rowIndex, field, value) => {
    setRows(prevRows => {
      const newRows = [...prevRows];
      const currentRow = newRows[rowIndex];

      newRows[rowIndex] = {
        ...currentRow,
        [field]: value
      };
      return newRows;
    });
  }, []);

  // Función pública con debounce para campos de texto
  const updateRow = useCallback((rowIndex, field, value) => {
    const key = `${rowIndex}-${field}`;

    if (updateTimeoutRef.current[key]) {
      clearTimeout(updateTimeoutRef.current[key]);
    }

    // Para campos de texto, usar debounce
    if (field === 'codigo' || field === 'descripcion' || field === 'claveSAT' || field === 'claveUnidad') {
      updateRowImmediate(rowIndex, field, value);

      updateTimeoutRef.current[key] = setTimeout(() => {
        updateRowInternal(rowIndex, field, value);
        delete updateTimeoutRef.current[key];
      }, 100);
    } else {
      // Para campos numéricos, actualizar inmediatamente
      updateRowInternal(rowIndex, field, value);
    }
  }, [updateRowInternal, updateRowImmediate]);

  // Función para actualizar el precio seleccionado
  const updateRowPrice = useCallback((rowIndex, priceId) => {
    setRows(prevRows => {
      const newRows = [...prevRows];
      const currentRow = newRows[rowIndex];

      const product = products.find(p => p.id === currentRow.productId);

      if (!product || !product.prices) {
        return prevRows;
      }

      const hasDuplicateIds = product.prices.some((price, index) =>
        product.prices.findIndex(p => p.id === price.id) !== index
      );

      let selectedPrice;
      if (hasDuplicateIds) {
        const priceIndex = parseInt(priceId) || 0;
        selectedPrice = product.prices[priceIndex];
      } else {
        selectedPrice = product.prices.find(p => p.id === priceId);
      }

      if (!selectedPrice) {
        return prevRows;
      }

      const updatedRow = calculateRowTotals({
        ...currentRow,
        priceId: priceId,
        precio: String(selectedPrice.amount)
      });

      newRows[rowIndex] = updatedRow;

      return newRows;
    });
  }, [products, calculateRowTotals]);

  // Agregar nueva fila
  const addRow = useCallback(() => {
    if (isAddingRowRef.current) return;

    const lastRow = rows[rows.length - 1];
    const isLastRowEmpty = lastRow &&
      (!lastRow.codigo || !lastRow.descripcion || !lastRow.cantidad || !lastRow.precio);

    if (isLastRowEmpty) {
      return;
    }

    isAddingRowRef.current = true;
    setRows(prev => [...prev, createEmptyRow()]);

    setTimeout(() => {
      isAddingRowRef.current = false;
    }, 100);
  }, [rows, createEmptyRow]);

  // Agregar nueva fila específicamente para autocompletado
  const addRowForAutoComplete = useCallback(() => {
    if (isAddingRowRef.current) return;

    isAddingRowRef.current = true;
    setRows(prev => [...prev, createEmptyRow()]);

    setTimeout(() => {
      isAddingRowRef.current = false;
    }, 100);
  }, [createEmptyRow]);

  // Eliminar fila
  const deleteRow = useCallback((rowIndex) => {
    if (rows.length > 1) {
      setRows(prev => prev.filter((_, index) => index !== rowIndex));
    }
  }, [rows.length]);

  // Calcular totales generales
  const calculateTotals = useCallback(() => {
    const total = rows.reduce((sum, row) => {
      const cantidad = parseFloat(row.cantidad) || 0;
      const precio = parseFloat(row.precio) || 0;
      return sum + (cantidad * precio);
    }, 0);

    return { total };
  }, [rows]);

  // Efecto para limpiar la tabla cuando se solicite
  useEffect(() => {
    if (clearTable) {
      skipSyncRef.current = true;
      setRows([createEmptyRow()]);
      if (onTableCleared) {
        onTableCleared();
      }
    }
  }, [clearTable, onTableCleared, createEmptyRow]);

  // Sincronizar filas con items
  useEffect(() => {
    if (isUpdatingFromItems.current) {
      return;
    }

    const currentItemsLength = items ? items.length : 0;
    const itemsSignature = Array.isArray(items)
      ? JSON.stringify(items.map(item => ({
        id: item.id,
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        subtotal: item.subtotal,
        impuesto: item.impuesto,
        priceId: item.priceId,
        claveSAT: item.claveSAT,
        claveUnidad: item.claveUnidad
      })))
      : null;

    const hasStructureChanged = currentItemsLength !== lastItemsLength.current;
    const hasContentChanged = itemsSignature !== lastItemsSignature.current;

    if (isInitialMount.current || hasStructureChanged || hasContentChanged) {
      if (items && items.length > 0) {
        isUpdatingFromItems.current = true;

        const mappedRows = items.map((item, index) => {
          const product = item.productId ? products.find(p => p.id === item.productId) : null;

          const row = {
            id: item.id || `item-${index}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            productId: item.productId || null,
            productIdTemporal: item.productIdTemporal || null,
            codigo: item.sku || '',
            descripcion: item.name || '',
            claveSAT: item.claveSAT || (product?.claveSAT || ''), // ⭐ Cargar del producto por defecto
            claveUnidad: item.claveUnidad || (product?.claveUnidad || ''), // ⭐ Cargar del producto por defecto
            cantidad: String(item.quantity || '1'),
            precio: String(item.unitPrice || ''),
            priceId: item.priceId || null,
            hasTax: (product?.hasTax === true || product?.hasTax === 'true') || (item.hasTax === true || item.hasTax === 'true') || false,
            ivaRate: product?.ivaRate !== undefined && product.ivaRate !== null
              ? (typeof product.ivaRate === 'string' ? parseFloat(product.ivaRate) : product.ivaRate)
              : (item.ivaRate !== undefined && item.ivaRate !== null
                ? (typeof item.ivaRate === 'string' ? parseFloat(item.ivaRate) : item.ivaRate)
                : 0),
            iepsRate: product?.iepsRate !== undefined && product.iepsRate !== null
              ? (typeof product.iepsRate === 'string' ? parseFloat(product.iepsRate) : product.iepsRate)
              : (item.iepsRate !== undefined && item.iepsRate !== null
                ? (typeof item.iepsRate === 'string' ? parseFloat(item.iepsRate) : item.iepsRate)
                : 0)
          };
          return calculateRowTotals(row);
        });

        setRows(mappedRows);

        setTimeout(() => {
          isUpdatingFromItems.current = false;
        }, 100);
      } else if (isInitialMount.current && rows.length === 0) {
        setRows([createEmptyRow()]);
      }

      lastItemsLength.current = currentItemsLength;
      lastItemsSignature.current = itemsSignature;
      isInitialMount.current = false;
    }
  }, [items, rows.length, createEmptyRow, products, calculateRowTotals]);

  // Notificar cambios al padre cuando cambie el estado rows
  useEffect(() => {
    if (skipSyncRef.current) {
      skipSyncRef.current = false;
      return;
    }

    if (rows.length === 0) return;

    const validRows = rows.filter(row => {
      const hasDescription = row.descripcion && row.descripcion.trim() !== '';
      const hasValidPrice = parseFloat(row.precio) > 0;
      const hasValidQuantity = parseFloat(row.cantidad) > 0;

      return hasDescription && hasValidPrice && hasValidQuantity;
    });

    if (validRows.length === 0) {
      if (onChangeRef.current) {
        onChangeRef.current([]);
      }
      return;
    }

    const itemsForParent = validRows.map((r, index) => {
      // Recalcular totales para asegurar que el impuesto esté correcto
      const rowWithTotals = calculateRowTotals(r);
      const quantity = parseFloat(rowWithTotals.cantidad) || 1;
      const unitPrice = parseFloat(rowWithTotals.precio) || 0;
      const subtotal = parseFloat(rowWithTotals.subtotal) || (quantity * unitPrice);
      const impuesto = parseFloat(rowWithTotals.impuesto) || 0;

      return {
        id: rowWithTotals.id || `parent-${index}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        productId: rowWithTotals.productId || null,
        productIdTemporal: rowWithTotals.productIdTemporal || null,
        priceId: rowWithTotals.priceId || null,
        sku: rowWithTotals.codigo || '',
        name: rowWithTotals.descripcion || '',
        claveSAT: rowWithTotals.claveSAT || '', // ⭐ Incluir en el output
        claveUnidad: rowWithTotals.claveUnidad || '', // ⭐ Incluir en el output
        quantity,
        unitPrice,
        subtotal,
        impuesto,
        hasTax: rowWithTotals.hasTax !== undefined ? rowWithTotals.hasTax : false,
        ivaRate: rowWithTotals.ivaRate !== undefined && rowWithTotals.ivaRate !== null ? rowWithTotals.ivaRate : 0,
        iepsRate: rowWithTotals.iepsRate !== undefined && rowWithTotals.iepsRate !== null ? rowWithTotals.iepsRate : 0
      };
    });

    if (onChangeRef.current) {
      onChangeRef.current(itemsForParent);
    }
  }, [rows, calculateRowTotals]);

  // ⭐ Función para validar campos obligatorios
  const validateRequiredFields = useCallback(() => {
    const errors = [];

    rows.forEach((row, index) => {
      // Solo validar filas con datos
      const hasData = row.descripcion || row.precio || row.cantidad;
      if (!hasData) return;

      if (!row.claveSAT || row.claveSAT.trim() === '') {
        errors.push(`Fila ${index + 1}: Falta Clave SAT`);
      }
      if (!row.claveUnidad || row.claveUnidad.trim() === '') {
        errors.push(`Fila ${index + 1}: Falta Clave Unidad`);
      }
    });

    return {
      isValid: errors.length === 0,
      errors
    };
  }, [rows]);

  return {
    // Estado
    rows,
    setRows,

    // Acciones
    createEmptyRow,
    calculateRowTotals,
    updateRow,
    updateRowPrice,
    updateRowTaxConfig, // ⭐ Nueva función para actualizar configuración de impuestos
    addRow,
    addRowForAutoComplete,
    deleteRow,
    calculateTotals,
    getRemainingAvailableForRow,
    validateRequiredFields, // ⭐ Nueva función de validación

    // Totales
    totals: calculateTotals()
  };
};

export default useInvoiceConceptRows;
