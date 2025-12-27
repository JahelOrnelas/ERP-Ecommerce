import { useState, useEffect, useRef, useCallback } from 'react';
import type { TicketRow, TicketItem, Product, OperationType } from '../types';

interface UseTicketsConceptRowsProps {
  items?: TicketItem[];
  onChange?: (items: TicketItem[]) => void;
  clearTable?: boolean;
  onTableCleared?: () => void;
  products?: Product[];
  operationType?: OperationType;
  canSellWithoutStock?: boolean;
  canSellFreeConcepts?: boolean;
  canCreateFreeConcept?: (showAlert?: boolean) => boolean;
}

const useTicketsConceptRows = ({
  items = [],
  onChange,
  clearTable = false,
  onTableCleared,
  products = [],
  operationType = 'sale',
  canSellWithoutStock = false,
  canSellFreeConcepts = true,
  canCreateFreeConcept = () => true
}: UseTicketsConceptRowsProps) => {
  const [rows, setRows] = useState<TicketRow[]>([]);
  const isUpdatingFromItems = useRef(false);
  const lastItemsLength = useRef(-1);
  const isInitialMount = useRef(true);
  const onChangeRef = useRef(onChange);
  const isAddingRowRef = useRef(false);
  const updateTimeoutRef = useRef<Record<string, NodeJS.Timeout>>({});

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

  // Crear fila vacía
  const createEmptyRow = useCallback((): TicketRow => ({
    id: `row-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    productId: null,
    productIdTemporal: null,
    // cantidad informativa (se guarda en codigo en backend)
    cantidad: '',
    // producto/código
    codigo: '',
    // kilos reales para cálculo
    kilos: '0',
    // precio editable
    precio: '0',
    priceId: null, // ID del precio seleccionado
    subtotal: 0,
    impuesto: 0, // IVA 16%
    total: 0
  }), []);

  // Calcular totales de una fila (incluyendo impuestos)
  const calculateRowTotals = useCallback((row: TicketRow): TicketRow => {
    // Calcular subtotal: kilos * precio
    const kilos = parseFloat(row.kilos) || 0;
    const precio = parseFloat(row.precio) || 0;
    const subtotal = kilos * precio;

    // Calcular impuestos si el producto tiene hasTax activado
    let impuesto = 0;
    if (row.hasTax === true) {
      // Parsear ivaRate y iepsRate correctamente
      const ivaRate = row.ivaRate !== undefined && row.ivaRate !== null
        ? (typeof row.ivaRate === 'string' ? parseFloat(row.ivaRate) : Number(row.ivaRate))
        : 0;
      const iepsRate = row.iepsRate !== undefined && row.iepsRate !== null
        ? (typeof row.iepsRate === 'string' ? parseFloat(row.iepsRate) : Number(row.iepsRate))
        : 0;

      impuesto = subtotal * (ivaRate + iepsRate);
    }

    // Calcular total
    const total = subtotal + impuesto;

    // Normalizar valores a números con 2 decimales
    const subtotalFinal = Number.isFinite(subtotal) ? parseFloat(subtotal.toFixed(2)) : 0;
    const impuestoFinal = Number.isFinite(impuesto) ? parseFloat(impuesto.toFixed(2)) : 0;
    const totalFinal = Number.isFinite(total) ? parseFloat(total.toFixed(2)) : 0;

    // Normalizar campos de impuestos
    const hasTaxFinal = row.hasTax === true;
    const ivaRateFinal = row.ivaRate !== undefined && row.ivaRate !== null
      ? (typeof row.ivaRate === 'number' ? row.ivaRate : parseFloat(String(row.ivaRate)))
      : 0;
    const iepsRateFinal = row.iepsRate !== undefined && row.iepsRate !== null
      ? (typeof row.iepsRate === 'number' ? row.iepsRate : parseFloat(String(row.iepsRate)))
      : 0;

    // Retornar row con valores calculados
    return {
      ...row,
      subtotal: subtotalFinal,
      impuesto: impuestoFinal,
      total: totalFinal,
      hasTax: hasTaxFinal,
      ivaRate: ivaRateFinal,
      iepsRate: iepsRateFinal
    };
  }, []);

  // Stock restante considerando otras filas del ticket del mismo producto
  const getRemainingAvailableForRow = useCallback((productId: string, rowIndex: number): number => {
    const product = products.find(p => p.id === productId);
    const availableStock = product?.stock || 0;
    // Cantidad ya usada en otras filas del mismo producto (excluyendo la fila actual)
    const usedInOtherRows = rows.reduce((sum, row, idx) => {
      if (idx === rowIndex) return sum;
      if (row.productId === productId) {
        const qty = parseFloat(row.kilos) || 0;
        return sum + qty;
      }
      return sum;
    }, 0);
    return Math.max(0, availableStock - usedInOtherRows);
  }, [rows, products]);

  // Función interna para actualizar fila (sin debounce)
  const updateRowInternal = useCallback((rowIndex: number, field: keyof TicketRow, value: string): void => {
    setRows(prevRows => {
      const newRows = [...prevRows];
      const shouldClearProduct = field === 'codigo' || field === 'descripcion';
      const currentRow = newRows[rowIndex];

      // Validar permisos para conceptos libres (solo en modo venta)
      if (operationType === 'sale' && !currentRow.productId && !canSellFreeConcepts) {
        // Si no hay producto y no tiene permisos para conceptos libres (solo en ventas)
        if (field === 'descripcion' || field === 'cantidad' || field === 'precio') {
          // Bloquear campos de descripción, cantidad y precio
          if (window.uiAlert?.warning) {
            window.uiAlert.warning(
              'Campo Restringido',
              'No tienes permisos para crear conceptos libres. Solo puedes escribir códigos de productos existentes.'
            );
          }
          return prevRows; // No actualizar la fila
        }
        // Permitir escribir en el campo código para buscar productos
      }
      // En modo compra (purchase), nunca bloquear campos

      // Sincronizar cantidad con kilos: cuando se actualiza cantidad, también actualizar kilos
      if (field === 'cantidad') {
        // Validar cantidad si es modo venta
        if (operationType === 'sale' && currentRow.productId) {
          const product = products.find(p => p.id === currentRow.productId);
          if (product) {
            const requestedQuantity = parseFloat(value) || 0;
            const remainingAvailable = getRemainingAvailableForRow(product.id, rowIndex);

            // Solo validar si no tiene permiso para vender sin stock y la cantidad es mayor a la disponible
            if (requestedQuantity > remainingAvailable && !canSellWithoutStock && remainingAvailable >= 0) {
              const currentQuantity = parseFloat(currentRow.cantidad) || 0;
              if (Math.abs(requestedQuantity - currentQuantity) > 0.01) {
                const stockTotal = product.stockTotal || 0;
                const stockApartados = product.stockApartados || 0;

                setTimeout(() => {
                  if (window.uiAlert?.warning) {
                    if (stockTotal > 0 && stockApartados > 0) {
                      window.uiAlert.warning(
                        'Stock Insuficiente',
                        `Solo hay ${remainingAvailable} unidades disponibles. Stock total: ${stockTotal}, Apartados: ${stockApartados}`
                      );
                    } else {
                      window.uiAlert.warning(
                        'Stock Insuficiente',
                        `Solo hay ${remainingAvailable} unidades disponibles.`
                      );
                    }
                  }
                }, 0);
                // Ajustar cantidad al máximo disponible
                value = remainingAvailable.toString();
              }
            }
          }
        }
        // Actualizar kilos con el mismo valor que cantidad para los cálculos
        // Preservar campos de impuestos al actualizar cantidad
        const rowToUpdate = {
          ...currentRow,
          cantidad: value,
          kilos: value // Sincronizar kilos con cantidad
        };

        // Si hay producto, asegurar que los campos de impuestos se preserven
        if (currentRow.productId) {
          const product = products.find(p => p.id === currentRow.productId);
          if (product) {
            rowToUpdate.hasTax = product.hasTax === true;
            rowToUpdate.ivaRate = product.ivaRate !== undefined && product.ivaRate !== null
              ? (typeof product.ivaRate === 'string' ? parseFloat(product.ivaRate) : Number(product.ivaRate))
              : (currentRow.ivaRate !== undefined && currentRow.ivaRate !== null ? currentRow.ivaRate : 0);
            rowToUpdate.iepsRate = product.iepsRate !== undefined && product.iepsRate !== null
              ? (typeof product.iepsRate === 'string' ? parseFloat(product.iepsRate) : Number(product.iepsRate))
              : (currentRow.iepsRate !== undefined && currentRow.iepsRate !== null ? currentRow.iepsRate : 0);
          }
        }

        newRows[rowIndex] = calculateRowTotals(rowToUpdate);
        return newRows;
      }

      // Validar cantidad si es modo venta y el campo es kilos
      // Validar kilos contra stock disponible si aplica (stock en unidades aproximado por ahora)
      let processedValue = value;
      if ((field === 'kilos') && operationType === 'sale' && currentRow.productId) {
        const product = products.find(p => p.id === currentRow.productId);
        if (product) {
          const requestedQuantity = parseFloat(value) || 0;
          const remainingAvailable = getRemainingAvailableForRow(product.id, rowIndex);

          // Solo validar si no tiene permiso para vender sin stock y la cantidad es mayor a la disponible
          if (requestedQuantity > remainingAvailable && !canSellWithoutStock && remainingAvailable >= 0) {
            // Solo mostrar alerta si la cantidad actual es diferente a la que se está intentando poner
            const currentQuantity = parseFloat(currentRow.kilos) || 0;
            if (Math.abs(requestedQuantity - currentQuantity) > 0.01) {
              const stockTotal = product.stockTotal || 0;
              const stockApartados = product.stockApartados || 0;

              // Usar setTimeout para evitar el error de actualizar durante el render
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

            // Ajustar a la cantidad máxima disponible
            processedValue = String(Math.max(0, remainingAvailable));
          }
        }
      }

      // Preservar campos de impuestos al actualizar
      const rowToUpdate = {
        ...currentRow,
        [field]: processedValue,
        ...(shouldClearProduct ? {
          productId: null,
          productIdTemporal: null,
          hasTax: false,
          ivaRate: 0,
          iepsRate: 0
        } : {})
      };

      // Si se está actualizando precio o kilos y hay producto, buscar el producto para obtener datos de impuestos
      if (!shouldClearProduct && (field === 'precio' || field === 'kilos') && currentRow.productId) {
        const product = products.find(p => p.id === currentRow.productId);
        if (product) {
          rowToUpdate.hasTax = product.hasTax === true;
          rowToUpdate.ivaRate = product.ivaRate !== undefined && product.ivaRate !== null
            ? (typeof product.ivaRate === 'string' ? parseFloat(product.ivaRate) : Number(product.ivaRate))
            : (currentRow.ivaRate !== undefined && currentRow.ivaRate !== null ? currentRow.ivaRate : 0);
          rowToUpdate.iepsRate = product.iepsRate !== undefined && product.iepsRate !== null
            ? (typeof product.iepsRate === 'string' ? parseFloat(product.iepsRate) : Number(product.iepsRate))
            : (currentRow.iepsRate !== undefined && currentRow.iepsRate !== null ? currentRow.iepsRate : 0);
        }
      }

      newRows[rowIndex] = calculateRowTotals(rowToUpdate);
      return newRows;
    });
  }, [operationType, products, canSellWithoutStock, getRemainingAvailableForRow, calculateRowTotals, canSellFreeConcepts]);

  // Función para actualizar inmediatamente el valor visual (sin debounce)
  const updateRowImmediate = useCallback((rowIndex: number, field: keyof TicketRow, value: string): void => {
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
  const updateRow = useCallback((rowIndex: number, field: keyof TicketRow, value: string): void => {
    const key = `${rowIndex}-${field}`;

    // Limpiar timeout anterior si existe
    if (updateTimeoutRef.current[key]) {
      clearTimeout(updateTimeoutRef.current[key]);
    }

    // Para campos de texto, usar debounce
    if (field === 'codigo' || field === 'descripcion') {
      // Actualizar inmediatamente el valor visual
      updateRowImmediate(rowIndex, field, value);

      // Programar la actualización completa con debounce
      updateTimeoutRef.current[key] = setTimeout(() => {
        updateRowInternal(rowIndex, field, value);
        delete updateTimeoutRef.current[key];
      }, 100); // 100ms de debounce
    } else {
      // Para campos numéricos (cantidad, precio), actualizar inmediatamente
      updateRowInternal(rowIndex, field, value);
    }
  }, [updateRowInternal, updateRowImmediate]);

  // Función para actualizar el precio seleccionado
  const updateRowPrice = useCallback((rowIndex: number, priceId: string): void => {
    setRows(prevRows => {
      const newRows = [...prevRows];
      const currentRow = newRows[rowIndex];

      // Buscar el producto para obtener el precio
      const product = products.find(p => p.id === currentRow.productId);

      if (!product || !product.prices) {
        return prevRows;
      }

      // Verificar si hay IDs duplicados en los precios
      const hasDuplicateIds = product.prices.some((price, index) =>
        product.prices?.findIndex(p => p.id === price.id) !== index
      );

      let selectedPrice;
      if (hasDuplicateIds) {
        // Si hay IDs duplicados, usar el índice
        const priceIndex = parseInt(priceId) || 0;
        selectedPrice = product.prices[priceIndex];
      } else {
        // Si no hay IDs duplicados, usar el ID normal
        selectedPrice = product.prices.find(p => p.id === priceId);
      }

      if (!selectedPrice) {
        return prevRows;
      }

      // Preservar campos de impuestos del producto al actualizar precio
      const hasTax = product.hasTax === true;
      const ivaRate = product.ivaRate !== undefined && product.ivaRate !== null
        ? (typeof product.ivaRate === 'string' ? parseFloat(product.ivaRate) : Number(product.ivaRate))
        : 0;
      const iepsRate = product.iepsRate !== undefined && product.iepsRate !== null
        ? (typeof product.iepsRate === 'string' ? parseFloat(product.iepsRate) : Number(product.iepsRate))
        : 0;

      const updatedRowData = {
        ...currentRow,
        priceId: priceId,
        precio: String(selectedPrice.amount),
        hasTax,
        ivaRate,
        iepsRate
      };

      const updatedRow = calculateRowTotals(updatedRowData);

      newRows[rowIndex] = updatedRow;

      return newRows;
    });
  }, [products, calculateRowTotals]);

  // Agregar nueva fila
  const addRow = useCallback((): void => {
    if (isAddingRowRef.current) return;

    const lastRow = rows[rows.length - 1];
    const isLastRowEmpty = lastRow &&
      (!lastRow.codigo || !lastRow.precio);

    if (isLastRowEmpty) {
      return;
    }

    isAddingRowRef.current = true;
    setRows(prev => [...prev, createEmptyRow()]);

    setTimeout(() => {
      isAddingRowRef.current = false;
    }, 100);
  }, [rows, createEmptyRow]);

  // Agregar nueva fila específicamente para autocompletado (sin validaciones)
  const addRowForAutoComplete = useCallback((): void => {
    if (isAddingRowRef.current) return;

    isAddingRowRef.current = true;
    setRows(prev => [...prev, createEmptyRow()]);

    setTimeout(() => {
      isAddingRowRef.current = false;
    }, 100);
  }, [createEmptyRow]);

  // Eliminar fila
  const deleteRow = useCallback((rowIndex: number): void => {
    if (rows.length > 1) {
      setRows(prev => prev.filter((_, index) => index !== rowIndex));
    }
  }, [rows.length]);

  // Calcular totales generales
  const calculateTotals = useCallback(() => {
    let subtotal = 0;
    let totalImpuestos = 0;

    rows.forEach(row => {
      const kilos = parseFloat(row.kilos) || 0;
      const precio = parseFloat(row.precio) || 0;
      const rowSubtotal = kilos * precio;
      subtotal += rowSubtotal;

      // Calcular impuestos si el producto tiene hasTax activado
      const hasTax = row.hasTax === true;
      if (hasTax) {
        const ivaRate = row.ivaRate !== undefined && row.ivaRate !== null
          ? (typeof row.ivaRate === 'string' ? parseFloat(row.ivaRate) : row.ivaRate)
          : 0;
        const iepsRate = row.iepsRate !== undefined && row.iepsRate !== null
          ? (typeof row.iepsRate === 'string' ? parseFloat(row.iepsRate) : row.iepsRate)
          : 0;
        totalImpuestos += rowSubtotal * (ivaRate + iepsRate);
      }
    });

    const total = subtotal + totalImpuestos;

    return {
      subtotal: Number.isFinite(subtotal) ? parseFloat(subtotal.toFixed(2)) : 0,
      impuesto: Number.isFinite(totalImpuestos) ? parseFloat(totalImpuestos.toFixed(2)) : 0,
      total: Number.isFinite(total) ? parseFloat(total.toFixed(2)) : 0
    };
  }, [rows]);

  // Efecto para limpiar la tabla cuando se solicite
  useEffect(() => {
    if (clearTable) {
      setRows([createEmptyRow()]);
      // Notificar que la tabla fue limpiada
      if (onTableCleared) {
        onTableCleared();
      }
    }
  }, [clearTable, onTableCleared, createEmptyRow]);

  // Sincronizar filas con items
  useEffect(() => {
    // Evitar bucle infinito: no actualizar si ya estamos actualizando desde items
    if (isUpdatingFromItems.current) {
      return;
    }

    const currentItemsLength = items ? items.length : 0;

    // En el montaje inicial o cuando cambia la cantidad de items
    if (isInitialMount.current || currentItemsLength !== lastItemsLength.current) {
      // Solo procesar si hay items o si es el montaje inicial
      if (items && items.length > 0) {
        isUpdatingFromItems.current = true;

        const mappedRows: TicketRow[] = items.map((item, index) => {
          // Buscar el producto para obtener datos de impuestos
          const product = item.productId ? products.find(p => p.id === item.productId || p.idTemporal === item.productIdTemporal) : null;

          const baseRow: TicketRow = {
            id: item.id || `item-${index}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            productId: item.productId || null,
            productIdTemporal: item.productIdTemporal || null,
            codigo: item.sku || '',
            descripcion: item.name || '',
            cantidad: String(item.quantity || ''),
            kilos: String(item.kilos || item.quantity || '0'),
            precio: String(item.unitPrice || '0'),
            priceId: item.priceId || null,
            subtotal: item.subtotal || 0,
            impuesto: item.impuesto || 0,
            total: item.total || item.subtotal || 0,
            // Copiar información de impuestos del producto si existe
            hasTax: (product?.hasTax === true) || (item.hasTax === true) || false,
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

          // Calcular totales correctamente usando calculateRowTotals
          return calculateRowTotals(baseRow);
        });

        setRows(mappedRows);

        // Resetear el flag después de un breve delay
        setTimeout(() => {
          isUpdatingFromItems.current = false;
        }, 100);
      } else if (isInitialMount.current && rows.length === 0) {
        // Solo crear fila vacía en el montaje inicial si no hay filas existentes
        setRows([createEmptyRow()]);
      }

      lastItemsLength.current = currentItemsLength;
      isInitialMount.current = false;
    }
  }, [items, rows.length, createEmptyRow, products, calculateRowTotals]);

  // Notificar cambios al padre cuando cambie el estado rows
  useEffect(() => {
    if (rows.length === 0) return;

    const validRows = rows.filter(row => {
      // Solo incluir filas que tengan descripción Y precio > 0 Y kilos > 0
      const hasDescription = row.descripcion && row.descripcion.trim() !== '';
      const hasValidPrice = parseFloat(row.precio) > 0;
      const hasValidKilos = parseFloat(row.kilos) > 0;

      return hasDescription && hasValidPrice && hasValidKilos;
    });

    // Solo notificar si hay filas válidas
    if (validRows.length === 0) {
      if (onChangeRef.current) {
        onChangeRef.current([]);
      }
      return;
    }

    const itemsForParent: TicketItem[] = validRows.map((r, index) => {
      // Usar valores calculados directamente del row (ya calculados por calculateRowTotals)
      const kilos = parseFloat(r.kilos) || 0;
      const unitPrice = parseFloat(r.precio) || 0;

      return {
        id: r.id || `parent-${index}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        productId: r.productId || undefined,
        productIdTemporal: r.productIdTemporal || undefined,
        priceId: r.priceId || undefined,
        sku: r.codigo || '',
        name: r.descripcion || '',
        quantity: parseFloat(r.cantidad) || undefined,
        kilos,
        unitPrice,
        // Usar valores calculados directamente del row
        subtotal: r.subtotal || 0,
        impuesto: r.impuesto || 0,
        total: r.total || 0,
        // Preservar información de impuestos del producto
        hasTax: r.hasTax === true,
        ivaRate: r.ivaRate !== undefined && r.ivaRate !== null ? r.ivaRate : 0,
        iepsRate: r.iepsRate !== undefined && r.iepsRate !== null ? r.iepsRate : 0
      };
    });

    // Usar el ref para evitar bucles infinitos
    if (onChangeRef.current) {
      onChangeRef.current(itemsForParent);
    }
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
    addRow,
    addRowForAutoComplete,
    deleteRow,
    getRemainingAvailableForRow,

    // Totales
    totals: calculateTotals()
  };
};

export default useTicketsConceptRows;

