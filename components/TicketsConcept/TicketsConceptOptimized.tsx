import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Info } from 'lucide-react';
import styles from './TicketsConcept.module.css';
import type { TicketItem, Product, OperationType } from './types';
import { evaluateMathExpression, hasOperators } from './utils/mathEvaluator';

interface TicketsConceptOptimizedProps {
  items?: TicketItem[];
  onChange?: (items: TicketItem[]) => void;
  showValidationErrors?: boolean;
  onAddProduct?: (addFunction: (product: Product) => void) => void;
  clearTable?: boolean;
  onTableCleared?: () => void;
  products?: Product[];
  operationType?: OperationType;
  priceLabel?: string; // Opcional: permite override del label dinámico
}

// Interfaz simplificada para las filas
interface Row {
  id: string;
  productId: string | null;
  codigo: string;
  descripcion: string;
  cantidad: string;
  precio: string;
  subtotal: number;
  impuesto: number;
  total: number;
  // Datos de impuestos del producto
  hasTax: boolean;
  ivaRate: number;
  iepsRate: number;
}

// Función pura para calcular totales de una fila
const calculateRowTotals = (row: Row): Row => {
  const cantidad = parseFloat(row.cantidad) || 0;
  const precio = parseFloat(row.precio) || 0;
  const subtotal = cantidad * precio;

  let impuesto = 0;
  if (row.hasTax) {
    const ivaRate = row.ivaRate || 0;
    const iepsRate = row.iepsRate || 0;
    impuesto = subtotal * (ivaRate + iepsRate);
  }

  const total = subtotal + impuesto;

  return {
    ...row,
    subtotal: parseFloat(subtotal.toFixed(2)),
    impuesto: parseFloat(impuesto.toFixed(2)),
    total: parseFloat(total.toFixed(2))
  };
};

const TicketsConceptOptimized: React.FC<TicketsConceptOptimizedProps> = ({
  items = [],
  onChange,
  showValidationErrors = false,
  onAddProduct,
  clearTable = false,
  onTableCleared,
  products = [],
  operationType = 'sale',
  priceLabel
}) => {
  // Estado simple: array de filas
  const [rows, setRows] = useState<Row[]>([{
    id: `row-${Date.now()}`,
    productId: null,
    codigo: '',
    descripcion: '',
    cantidad: '1',
    precio: '0',
    subtotal: 0,
    impuesto: 0,
    total: 0,
    hasTax: false,
    ivaRate: 0,
    iepsRate: 0
  }]);

  // Estado para navegación
  const [focusedCell, setFocusedCell] = useState<{ row: number; col: string }>({ row: 0, col: 'codigo' });

  // Estado para búsqueda/autocompletado
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [activeSearchRow, setActiveSearchRow] = useState(-1);

  // Estado para valores temporales del campo precio/costo (para operaciones matemáticas)
  const [tempPriceValues, setTempPriceValues] = useState<{ [key: string]: string }>({});

  // Estado para controlar visibilidad del tooltip (solo cuando hay focus)
  const [showPriceTooltip, setShowPriceTooltip] = useState<{ row: number; visible: boolean }>({ row: -1, visible: false });

  // Estado para posición del tooltip (para renderizarlo con Portal)
  const [tooltipPosition, setTooltipPosition] = useState<{ top: number; left: number } | null>(null);

  // Referencias a inputs
  const inputRefs = useRef<{ [key: string]: HTMLInputElement | null }>({});
  const searchTimeout = useRef<NodeJS.Timeout | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const isInternalUpdate = useRef(false);
  const onChangeRef = useRef(onChange);
  const blurTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Actualizar ref de onChange
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Crear fila vacía
  const createEmptyRow = (): Row => ({
    id: `row-${Date.now()}-${Math.random()}`,
    productId: null,
    codigo: '',
    descripcion: '',
    cantidad: '1',
    precio: '0',
    subtotal: 0,
    impuesto: 0,
    total: 0,
    hasTax: false,
    ivaRate: 0,
    iepsRate: 0
  });

  // Calcular totales generales
  const calculateGeneralTotals = useCallback(() => {
    const subtotal = rows.reduce((sum, row) => sum + row.subtotal, 0);
    const impuesto = rows.reduce((sum, row) => sum + row.impuesto, 0);
    const total = rows.reduce((sum, row) => sum + row.total, 0);

    return {
      subtotal: parseFloat(subtotal.toFixed(2)),
      impuesto: parseFloat(impuesto.toFixed(2)),
      total: parseFloat(total.toFixed(2))
    };
  }, [rows]);

  // Actualizar fila
  const updateRow = useCallback((rowIndex: number, field: keyof Row, value: string) => {
    setRows(prevRows => {
      const newRows = [...prevRows];
      const row = { ...newRows[rowIndex] };

      // Si cambia código o descripción manualmente, limpiar productId
      if ((field === 'codigo' || field === 'descripcion') && row.productId) {
        row.productId = null;
        row.hasTax = false;
        row.ivaRate = 0;
        row.iepsRate = 0;
      }

      // Actualizar el campo específico
      if (field === 'codigo' || field === 'descripcion' || field === 'cantidad' || field === 'precio') {
        row[field] = value;
      }

      newRows[rowIndex] = calculateRowTotals(row);

      return newRows;
    });
  }, []);

  // Agregar nueva fila
  const addRow = useCallback(() => {
    setRows(prevRows => {
      const lastRow = prevRows[prevRows.length - 1];

      // Solo agregar si la última fila tiene datos
      if (lastRow && lastRow.descripcion.trim() && parseFloat(lastRow.precio) > 0) {
        const newRows = [...prevRows, createEmptyRow()];

        // Enfocar la primera celda de la nueva fila
        setTimeout(() => {
          const newRowIndex = newRows.length - 1;
          setFocusedCell({ row: newRowIndex, col: 'codigo' });
          const inputKey = `${newRowIndex}-codigo`;
          inputRefs.current[inputKey]?.focus();
        }, 50);

        return newRows;
      }

      return prevRows;
    });
  }, []);

  // Eliminar fila
  const deleteRow = useCallback((rowIndex: number) => {
    setRows(prev => {
      if (prev.length > 1) {
        const newRows = prev.filter((_, index) => index !== rowIndex);

        // Ajustar foco
        const newRowIndex = Math.min(rowIndex, newRows.length - 1);
        setFocusedCell({ row: newRowIndex, col: 'codigo' });

        setTimeout(() => {
          const inputKey = `${newRowIndex}-codigo`;
          inputRefs.current[inputKey]?.focus();
        }, 50);

        return newRows;
      }
      return prev;
    });
  }, []);

  // Buscar productos
  const searchProducts = useCallback(async (query: string, rowIndex: number) => {
    if (!query || query.length < 3) {
      setShowDropdown(false);
      setSearchResults([]);
      return;
    }

    try {
      const response = await fetch(`/api/products?search=${encodeURIComponent(query)}&limit=10`);
      if (response.ok) {
        const data = await response.json();
        const results = data.products || [];

        if (results.length > 0) {
          setSearchResults(results);
          setActiveSearchRow(rowIndex);
          setShowDropdown(true);
          setSelectedIndex(0);
          // Calcular posición después de que el estado se actualice
          // Usar un delay mayor para asegurar que el DOM esté completamente renderizado
          setTimeout(() => {
            const inputKey = `${rowIndex}-codigo`;
            const input = inputRefs.current[inputKey];

            if (input) {
              // Doble requestAnimationFrame para asegurar que todo esté renderizado
              requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                  const rect = input.getBoundingClientRect();

                  if (rect && rect.width > 0 && rect.height > 0) {
                    // Asegurar que left no sea negativo y esté dentro del viewport
                    const left = Math.max(0, rect.left);
                    const top = rect.bottom + 4;

                    // Asegurar que el dropdown no se salga del viewport por la derecha
                    const maxWidth = window.innerWidth - left - 20;
                    const width = Math.min(rect.width, maxWidth, 400);

                    const position = {
                      top: top,
                      left: left,
                      width: Math.max(width, 200)
                    };

                    setDropdownPosition(position);
                  }
                });
              });
            } else {
              console.warn('⚠️ Input no encontrado al buscar:', inputKey);
            }
          }, 100);
        } else {
          setShowDropdown(false);
          setSearchResults([]);
        }
      }
    } catch (error) {
      console.error('Error al buscar productos:', error);
      setShowDropdown(false);
    }
  }, []);

  // Seleccionar producto del dropdown
  const selectProduct = useCallback((product: Product, rowIndex: number) => {
    setRows(prevRows => {
      const newRows = [...prevRows];
      const row = { ...newRows[rowIndex] };

      row.productId = product.id;
      row.codigo = product.sku || product.name || '';
      row.descripcion = product.name || '';

      // En modo compra usar costo, en modo venta usar precio
      if (operationType === 'purchase') {
        const cost = product.cost !== null && product.cost !== undefined
          ? (typeof product.cost === 'number' ? product.cost : parseFloat(String(product.cost)))
          : 0;
        row.precio = String(cost || 0);
      } else {
        row.precio = String(product.price || 0);
      }

      row.hasTax = product.hasTax || false;
      row.ivaRate = product.ivaRate || 0;
      row.iepsRate = product.iepsRate || 0;

      newRows[rowIndex] = calculateRowTotals(row);
      return newRows;
    });

    setShowDropdown(false);
    setSearchResults([]);
    setSearchQuery('');

    // Enfocar campo cantidad
    setTimeout(() => {
      const inputKey = `${rowIndex}-cantidad`;
      inputRefs.current[inputKey]?.focus();
      inputRefs.current[inputKey]?.select();
    }, 50);
  }, [operationType]);

  // Manejar cambio en campo código con búsqueda
  const handleCodigoChange = useCallback((e: React.ChangeEvent<HTMLInputElement>, rowIndex: number) => {
    const value = e.target.value;
    updateRow(rowIndex, 'codigo', value);
    setSearchQuery(value);

    // Limpiar timeout anterior
    if (searchTimeout.current) {
      clearTimeout(searchTimeout.current);
    }

    // Buscar con debounce
    if (value.length >= 3) {
      searchTimeout.current = setTimeout(() => {
        searchProducts(value, rowIndex);
      }, 300);
    } else {
      setShowDropdown(false);
      setSearchResults([]);
    }
  }, [updateRow, searchProducts]);

  // Navegación con teclado
  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>, rowIndex: number, colName: string) => {
    const currentRow = rows[rowIndex];

    // Si el dropdown está abierto y es la fila activa
    if (showDropdown && activeSearchRow === rowIndex && colName === 'codigo') {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(prev => Math.min(prev + 1, searchResults.length - 1));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(prev => Math.max(prev - 1, 0));
        return;
      }
      if (e.key === 'Enter' && searchResults.length > 0) {
        e.preventDefault();
        selectProduct(searchResults[selectedIndex], rowIndex);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowDropdown(false);
        return;
      }
    }

    // Ctrl + Enter: agregar nueva fila
    if (e.key === 'Enter' && e.ctrlKey) {
      e.preventDefault();
      addRow();
      return;
    }

    // Ctrl + Delete: eliminar fila
    if (e.key === 'Delete' && e.ctrlKey) {
      e.preventDefault();
      deleteRow(rowIndex);
      return;
    }

    // Enter: buscar producto por código exacto o avanzar
    if (e.key === 'Enter' && colName === 'codigo' && currentRow?.codigo.trim()) {
      e.preventDefault();

      // Buscar producto exacto
      const codigoTrimmed = currentRow.codigo.trim().toLowerCase();
      const productoEncontrado = products.find(p =>
        (p.sku && p.sku.toLowerCase() === codigoTrimmed) ||
        (p.name && p.name.toLowerCase() === codigoTrimmed)
      );

      if (productoEncontrado) {
        selectProduct(productoEncontrado, rowIndex);
      } else {
        // Avanzar a siguiente campo
        const nextKey = `${rowIndex}-cantidad`;
        inputRefs.current[nextKey]?.focus();
      }
      return;
    }

    // Enter: avanzar al siguiente campo
    if (e.key === 'Enter') {
      e.preventDefault();

      // Si estamos en el campo precio, evaluar la expresión antes de avanzar
      if (colName === 'precio') {
        const input = e.target as HTMLInputElement;
        const inputValue = input.value.trim();

        if (inputValue) {
          const evaluated = evaluateMathExpression(inputValue);
          if (evaluated !== null && evaluated >= 0) {
            const evaluatedStr = String(evaluated);
            setRows(prevRows => {
              const newRows = [...prevRows];
              const row = { ...newRows[rowIndex] };
              row.precio = evaluatedStr;
              newRows[rowIndex] = calculateRowTotals(row);
              return newRows;
            });

            // Limpiar valor temporal
            const inputKey = `${rowIndex}-precio`;
            setTempPriceValues(prev => {
              const newTemp = { ...prev };
              delete newTemp[inputKey];
              return newTemp;
            });
          }
        }
      }

      const cols = ['codigo', 'cantidad', 'precio'];
      const currentColIndex = cols.indexOf(colName);

      if (currentColIndex < cols.length - 1) {
        // Siguiente columna en la misma fila
        const nextCol = cols[currentColIndex + 1];
        const nextKey = `${rowIndex}-${nextCol}`;
        inputRefs.current[nextKey]?.focus();
        inputRefs.current[nextKey]?.select();
      } else if (rowIndex < rows.length - 1) {
        // Primera columna de la siguiente fila
        const nextKey = `${rowIndex + 1}-codigo`;
        inputRefs.current[nextKey]?.focus();
      } else {
        // Última celda, agregar nueva fila si tiene datos
        if (currentRow?.descripcion.trim() && parseFloat(currentRow.precio) > 0) {
          addRow();
        }
      }
      return;
    }

    // Flechas para navegación
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      // Solo navegar si no hay texto seleccionado
      const input = e.target as HTMLInputElement;
      const hasSelection = input.selectionStart !== input.selectionEnd;

      if (!hasSelection) {
        e.preventDefault();

        const cols = ['codigo', 'cantidad', 'precio'];
        const currentColIndex = cols.indexOf(colName);

        let newRow = rowIndex;
        let newCol = colName;

        if (e.key === 'ArrowRight' && currentColIndex < cols.length - 1) {
          newCol = cols[currentColIndex + 1];
        } else if (e.key === 'ArrowLeft' && currentColIndex > 0) {
          newCol = cols[currentColIndex - 1];
        } else if (e.key === 'ArrowDown') {
          if (rowIndex < rows.length - 1) {
            newRow = rowIndex + 1;
          } else {
            // Si estamos en la última fila, intentar agregar una nueva
            const lastRow = rows[rows.length - 1];
            if (lastRow && lastRow.descripcion.trim() && parseFloat(lastRow.precio) > 0) {
              addRow();
              // No cambiar newRow, el addRow ya maneja el foco
              return;
            }
          }
        } else if (e.key === 'ArrowUp' && rowIndex > 0) {
          newRow = rowIndex - 1;
        }

        if (newRow !== rowIndex || newCol !== colName) {
          const nextKey = `${newRow}-${newCol}`;
          inputRefs.current[nextKey]?.focus();
          inputRefs.current[nextKey]?.select();
          setFocusedCell({ row: newRow, col: newCol });
        }
      }
    }
  }, [rows, showDropdown, activeSearchRow, searchResults, selectedIndex, products, selectProduct, addRow, deleteRow]);

  // Sincronizar con items externos (solo una vez al montar o cuando items cambie externamente)
  useEffect(() => {
    if (items && items.length > 0 && !isInternalUpdate.current) {
      const mappedRows = items.map((item, index) => {
        const product = item.productId ? products.find(p => p.id === item.productId) : null;

        const row: Row = {
          id: item.id || `item-${index}-${Date.now()}`,
          productId: item.productId || null,
          codigo: item.sku || '',
          descripcion: item.name || '',
          cantidad: String(item.quantity || item.kilos || 1),
          precio: String(item.unitPrice || 0),
          subtotal: item.subtotal || 0,
          impuesto: item.impuesto || 0,
          total: item.total || 0,
          hasTax: product?.hasTax || item.hasTax || false,
          ivaRate: product?.ivaRate || item.ivaRate || 0,
          iepsRate: product?.iepsRate || item.iepsRate || 0
        };

        return calculateRowTotals(row);
      });

      isInternalUpdate.current = true;
      setRows(mappedRows);
      setTimeout(() => {
        isInternalUpdate.current = false;
      }, 100);
    }
  }, [items?.length, products]);

  // Notificar cambios al padre (con protección contra loops)
  useEffect(() => {
    if (onChangeRef.current && !isInternalUpdate.current) {
      const validRows = rows.filter(row =>
        row.descripcion.trim() && parseFloat(row.precio) > 0 && parseFloat(row.cantidad) > 0
      );

      const ticketItems: TicketItem[] = validRows.map(row => ({
        id: row.id,
        productId: row.productId || undefined,
        sku: row.codigo,
        name: row.descripcion,
        quantity: parseFloat(row.cantidad),
        kilos: parseFloat(row.cantidad),
        unitPrice: parseFloat(row.precio),
        subtotal: row.subtotal,
        impuesto: row.impuesto,
        total: row.total,
        hasTax: row.hasTax,
        ivaRate: row.ivaRate,
        iepsRate: row.iepsRate
      }));

      isInternalUpdate.current = true;
      onChangeRef.current(ticketItems);
      setTimeout(() => {
        isInternalUpdate.current = false;
      }, 50);
    }
  }, [rows]);

  // Limpiar tabla
  useEffect(() => {
    if (clearTable) {
      setRows([createEmptyRow()]);
      setFocusedCell({ row: 0, col: 'codigo' });

      if (onTableCleared) {
        onTableCleared();
      }

      setTimeout(() => {
        inputRefs.current['0-codigo']?.focus();
      }, 50);
    }
  }, [clearTable, onTableCleared]);

  // Formatear moneda
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      minimumFractionDigits: 2
    }).format(amount);
  };

  // Determinar label dinámico para precio/costo
  const getPriceLabel = () => {
    if (priceLabel) return priceLabel;
    return operationType === 'purchase' ? 'Costo' : 'Precio';
  };

  // Manejar cambio en campo precio/costo con operaciones matemáticas
  const handlePriceChange = useCallback((e: React.ChangeEvent<HTMLInputElement>, rowIndex: number) => {
    const value = e.target.value;
    const inputKey = `${rowIndex}-precio`;

    // Guardar valor temporal mientras el usuario escribe
    setTempPriceValues(prev => ({
      ...prev,
      [inputKey]: value
    }));

    // Actualizar el valor en la fila (permitir operadores mientras se escribe)
    updateRow(rowIndex, 'precio', value);
  }, [updateRow]);

  // Manejar blur en campo precio/costo (evaluar expresión)
  const handlePriceBlur = useCallback((e: React.FocusEvent<HTMLInputElement>, rowIndex: number) => {
    const inputKey = `${rowIndex}-precio`;
    const inputValue = e.target.value.trim();

    if (inputValue) {
      // Evaluar la expresión matemática
      const evaluated = evaluateMathExpression(inputValue);

      if (evaluated !== null && evaluated >= 0) {
        // Si la evaluación es exitosa, actualizar con el resultado
        const evaluatedStr = String(evaluated);
        setRows(prevRows => {
          const newRows = [...prevRows];
          const row = { ...newRows[rowIndex] };
          row.precio = evaluatedStr;
          newRows[rowIndex] = calculateRowTotals(row);
          return newRows;
        });

        // Limpiar valor temporal
        setTempPriceValues(prev => {
          const newTemp = { ...prev };
          delete newTemp[inputKey];
          return newTemp;
        });
      } else {
        // Si la evaluación falla, intentar parsear como número simple
        const simpleNum = parseFloat(inputValue);
        setRows(prevRows => {
          const newRows = [...prevRows];
          const row = { ...newRows[rowIndex] };
          if (!isNaN(simpleNum) && simpleNum >= 0) {
            row.precio = String(simpleNum);
          } else {
            // Si no es válido, mantener el último valor válido o '0'
            const currentPrice = parseFloat(row.precio) || 0;
            row.precio = String(currentPrice);
          }
          newRows[rowIndex] = calculateRowTotals(row);
          return newRows;
        });

        // Limpiar valor temporal
        setTempPriceValues(prev => {
          const newTemp = { ...prev };
          delete newTemp[inputKey];
          return newTemp;
        });
      }
    } else {
      // Si está vacío, mantener el último valor válido o '0'
      setRows(prevRows => {
        const newRows = [...prevRows];
        const row = { ...newRows[rowIndex] };
        const currentPrice = parseFloat(row.precio) || 0;
        row.precio = String(currentPrice);
        newRows[rowIndex] = calculateRowTotals(row);
        return newRows;
      });

      // Limpiar valor temporal
      setTempPriceValues(prev => {
        const newTemp = { ...prev };
        delete newTemp[inputKey];
        return newTemp;
      });
    }
  }, []);

  // Calcular posición del tooltip
  const updateTooltipPosition = useCallback((rowIndex: number) => {
    const inputKey = `${rowIndex}-precio`;
    const input = inputRefs.current[inputKey];
    const tooltipIcon = input?.parentElement?.querySelector(`.${styles.priceTooltip}`) as HTMLElement;

    if (input && tooltipIcon) {
      requestAnimationFrame(() => {
        const inputRect = input.getBoundingClientRect();
        const tooltipRect = tooltipIcon.getBoundingClientRect();

        // Calcular posición arriba del ícono
        const top = tooltipRect.top - 4; // 4px de margen
        const left = tooltipRect.right; // A la derecha del ícono

        setTooltipPosition({ top, left });
      });
    }
  }, []);

  // Manejar focus en campo precio/costo
  const handlePriceFocus = useCallback((e: React.FocusEvent<HTMLInputElement>, rowIndex: number) => {
    setFocusedCell({ row: rowIndex, col: 'precio' });
    setShowPriceTooltip({ row: rowIndex, visible: true });
    e.target.select();

    // Calcular posición del tooltip
    setTimeout(() => {
      updateTooltipPosition(rowIndex);
    }, 50);

    // Mostrar valor temporal si existe, sino el valor actual
    const inputKey = `${rowIndex}-precio`;
    const tempValue = tempPriceValues[inputKey];
    if (tempValue !== undefined) {
      e.target.value = tempValue;
    }
  }, [tempPriceValues, updateTooltipPosition]);

  // Manejar blur en campo precio/costo (ocultar tooltip)
  const handlePriceBlurWithTooltip = useCallback((e: React.FocusEvent<HTMLInputElement>, rowIndex: number) => {
    // Ocultar tooltip con un pequeño delay para permitir clicks en el tooltip
    setTimeout(() => {
      setShowPriceTooltip({ row: -1, visible: false });
      setTooltipPosition(null);
    }, 150);

    // Llamar al handler de blur original
    handlePriceBlur(e, rowIndex);
  }, [handlePriceBlur]);

  // Actualizar posición del tooltip cuando cambia el estado
  useEffect(() => {
    if (showPriceTooltip.visible && showPriceTooltip.row >= 0) {
      updateTooltipPosition(showPriceTooltip.row);

      // Actualizar posición en scroll y resize
      const handleUpdate = () => {
        updateTooltipPosition(showPriceTooltip.row);
      };

      window.addEventListener('scroll', handleUpdate, true);
      window.addEventListener('resize', handleUpdate);

      return () => {
        window.removeEventListener('scroll', handleUpdate, true);
        window.removeEventListener('resize', handleUpdate);
      };
    } else {
      setTooltipPosition(null);
    }
  }, [showPriceTooltip, updateTooltipPosition]);

  // Calcular posición del dropdown
  const [dropdownPosition, setDropdownPosition] = useState<{ top: number; left: number; width: number } | null>(null);

  // Función para actualizar posición del dropdown
  const updateDropdownPosition = useCallback(() => {
    if (activeSearchRow >= 0 && showDropdown) {
      const inputKey = `${activeSearchRow}-codigo`;
      const input = inputRefs.current[inputKey];

      if (input) {
        // Usar requestAnimationFrame para asegurar que el DOM esté actualizado
        requestAnimationFrame(() => {
          // Obtener posición absoluta del input en el viewport
          const rect = input.getBoundingClientRect();

          // Verificar que las coordenadas sean válidas y el input esté visible
          if (rect && rect.width > 0 && rect.height > 0) {
            // Asegurar que left no sea negativo y esté dentro del viewport
            const left = Math.max(0, rect.left);
            const top = rect.bottom + 4;

            // Asegurar que el dropdown no se salga del viewport por la derecha
            const maxWidth = window.innerWidth - left - 20; // 20px de margen
            const width = Math.min(rect.width, maxWidth, 400); // Máximo 400px

            const position = {
              top: top,
              left: left,
              width: Math.max(width, 200) // Mínimo 200px
            };

            setDropdownPosition(position);
          } else {
            console.warn('⚠️ Rect inválido para:', inputKey, rect);
          }
        });
      } else {
        console.warn('⚠️ Input no encontrado para:', inputKey, 'Refs disponibles:', Object.keys(inputRefs.current));
      }
    }
  }, [activeSearchRow, showDropdown]);

  // Actualizar posición cuando cambia activeSearchRow o showDropdown
  useEffect(() => {
    if (showDropdown && activeSearchRow >= 0) {
      updateDropdownPosition();

      // Actualizar posición en scroll y resize
      const handleUpdate = () => {
        updateDropdownPosition();
      };

      window.addEventListener('scroll', handleUpdate, true);
      window.addEventListener('resize', handleUpdate);

      return () => {
        window.removeEventListener('scroll', handleUpdate, true);
        window.removeEventListener('resize', handleUpdate);
      };
    } else {
      setDropdownPosition(null);
    }
  }, [activeSearchRow, showDropdown, updateDropdownPosition]);

  // Ref para el contenedor de la tabla
  const tableContainerRef = useRef<HTMLDivElement>(null);

  return (
    <div className={styles.container}>
      <div className={styles.tableContainer} ref={tableContainerRef}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th style={{ width: '25%' }}>Producto/Código</th>
              <th style={{ width: '15%' }}>Cantidad</th>
              <th style={{ width: '15%' }}>{getPriceLabel()}</th>
              <th style={{ width: '15%' }}>Impuesto</th>
              <th style={{ width: '15%' }}>Total</th>
              <th style={{ width: '15%' }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={row.id} className={focusedCell.row === rowIndex ? styles.focusedRow : ''}>
                {/* Campo Código/Producto */}
                <td className={styles.cellWithDropdown}>
                  <input
                    ref={(el) => { inputRefs.current[`${rowIndex}-codigo`] = el; }}
                    type="text"
                    value={row.codigo}
                    onChange={(e) => handleCodigoChange(e, rowIndex)}
                    onKeyDown={(e) => handleKeyDown(e, rowIndex, 'codigo')}
                    onFocus={() => setFocusedCell({ row: rowIndex, col: 'codigo' })}
                    onBlur={() => {
                      // Cerrar dropdown al perder foco (con delay para permitir clicks)
                      blurTimeoutRef.current = setTimeout(() => {
                        setShowDropdown(false);
                        setSearchResults([]);
                        setActiveSearchRow(-1);
                        setSelectedIndex(0);
                      }, 200);
                    }}
                    className={styles.input}
                    placeholder="Buscar producto..."
                  />
                </td>

                {/* Campo Cantidad */}
                <td>
                  <input
                    ref={(el) => { inputRefs.current[`${rowIndex}-cantidad`] = el; }}
                    type="number"
                    step="0.01"
                    min="0"
                    value={row.cantidad}
                    onChange={(e) => updateRow(rowIndex, 'cantidad', e.target.value)}
                    onKeyDown={(e) => handleKeyDown(e, rowIndex, 'cantidad')}
                    onFocus={() => setFocusedCell({ row: rowIndex, col: 'cantidad' })}
                    className={styles.input}
                  />
                </td>

                {/* Campo Precio/Costo */}
                <td>
                  <div className={styles.cellContainer}>
                    <input
                      ref={(el) => { inputRefs.current[`${rowIndex}-precio`] = el; }}
                      type="text"
                      value={tempPriceValues[`${rowIndex}-precio`] !== undefined
                        ? tempPriceValues[`${rowIndex}-precio`]
                        : row.precio}
                      onChange={(e) => handlePriceChange(e, rowIndex)}
                      onKeyDown={(e) => handleKeyDown(e, rowIndex, 'precio')}
                      onFocus={(e) => handlePriceFocus(e, rowIndex)}
                      onBlur={(e) => handlePriceBlurWithTooltip(e, rowIndex)}
                      className={styles.input}
                      placeholder={`Ej: 100 + 50 o (100 * 1.16)`}
                      style={{ paddingRight: '28px' }}
                    />
                    <div
                      className={styles.priceTooltip}
                      onMouseEnter={() => {
                        if (focusedCell.row === rowIndex && focusedCell.col === 'precio') {
                          setShowPriceTooltip({ row: rowIndex, visible: true });
                          setTimeout(() => {
                            updateTooltipPosition(rowIndex);
                          }, 50);
                        }
                      }}
                      onMouseLeave={() => {
                        // Solo ocultar si el campo no tiene focus
                        if (focusedCell.row !== rowIndex || focusedCell.col !== 'precio') {
                          setShowPriceTooltip({ row: -1, visible: false });
                        }
                      }}
                    >
                      <Info size={12} />
                    </div>
                  </div>
                </td>

                {/* Impuesto (readonly) */}
                <td className={styles.readonlyCell}>
                  {formatCurrency(row.impuesto)}
                </td>

                {/* Total (readonly) */}
                <td className={styles.readonlyCell}>
                  {formatCurrency(row.total)}
                </td>

                {/* Acciones */}
                <td>
                  <button
                    type="button"
                    onClick={() => deleteRow(rowIndex)}
                    className={styles.deleteButton}
                    title="Eliminar (Ctrl+Delete)"
                  >
                    ✕
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Tooltip de precio renderizado con Portal en document.body para evitar problemas de overflow */}
      {showPriceTooltip.visible && showPriceTooltip.row >= 0 && tooltipPosition && createPortal(
        <div
          className={styles.priceTooltipContent}
          style={{
            position: 'fixed',
            top: `${tooltipPosition.top - 24}px`, // Ajustar para que aparezca arriba
            left: `${tooltipPosition.left}px`,
            transform: 'translateX(-100%)', // Alinear a la derecha del ícono
            zIndex: 10000
          }}
        >
          Operaciones: +, -, *, /, ()
        </div>,
        document.body
      )}

      {/* Dropdown renderizado con Portal en document.body para evitar problemas de overflow */}
      {showDropdown && activeSearchRow >= 0 && searchResults.length > 0 && dropdownPosition && createPortal(
        <div
          ref={dropdownRef}
          className={styles.dropdown}
          style={{
            position: 'fixed',
            top: `${dropdownPosition.top}px`,
            left: `${dropdownPosition.left}px`,
            width: `${Math.max(dropdownPosition.width, 200)}px`,
            zIndex: 10000,
            backgroundColor: 'var(--md-dropdown-background)',
            border: '2px solid var(--md-primary-500)',
            borderRadius: '4px',
            boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
            maxHeight: '300px',
            overflowY: 'auto',
            padding: '8px 0'
          }}
          onMouseDown={(e) => {
            e.preventDefault();
          }}
          onClick={(e) => {
            e.stopPropagation();
          }}
        >
          {searchResults.map((product, index) => (
            <div
              key={product.id}
              className={`${styles.dropdownItem} ${index === selectedIndex ? styles.selected : ''}`}
              onClick={() => {
                if (blurTimeoutRef.current) {
                  clearTimeout(blurTimeoutRef.current);
                  blurTimeoutRef.current = null;
                }
                selectProduct(product, activeSearchRow);
              }}
              onMouseEnter={() => setSelectedIndex(index)}
            >
              <div className={styles.productName}>{product.name}</div>
              <div className={styles.productDetails}>
                {product.sku && <span>SKU: {product.sku}</span>}
                <span>{formatCurrency(product.price)}</span>
                {product.hasTax && <span className={styles.taxBadge}>Con impuesto</span>}
              </div>
            </div>
          ))}
        </div>,
        document.body
      )}

      {/* Barra de ayuda de teclado */}
      <div className={styles.actionBar}>
        <div className={styles.keyboardHelp}>
          <div className={styles.shortcut}>
            <kbd className={styles.key}>↑↓←→</kbd>
            <span>Navegar</span>
          </div>
          <div className={styles.shortcut}>
            <kbd className={styles.key}>Enter</kbd>
            <span>Siguiente campo</span>
          </div>
          <div className={styles.shortcut}>
            <kbd className={styles.key}>Ctrl</kbd> + <kbd className={styles.key}>Enter</kbd>
            <span>Nueva fila</span>
          </div>
          <div className={styles.shortcut}>
            <kbd className={styles.key}>Ctrl</kbd> + <kbd className={styles.key}>Supr</kbd>
            <span>Eliminar fila</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TicketsConceptOptimized;

