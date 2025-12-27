import React, { useEffect, useCallback, useState } from 'react';
import { formatCurrency } from './utils/ticketsConceptHelpers';
import { DATA_ATTRIBUTES } from './utils/ticketsConceptConstants';
import SearchModal from './components/SearchModal';
import TableRow from './components/TableRow';
import PriceHistoryModal from './components/PriceHistoryModal';
import useTicketsConceptRows from './hooks/useTicketsConceptRows';
import useTableNavigation from './hooks/useTableNavigation';
import useTicketsConceptProductSearch from './hooks/useTicketsConceptProductSearch';
import useTicketsConceptValidation from './hooks/useTicketsConceptValidation';
import styles from './TicketsConcept.module.css';
import type { TicketItem, Product, OperationType } from './types';

interface TicketsConceptOptimizedProps {
  items?: TicketItem[];
  onChange?: (items: TicketItem[]) => void;
  showValidationErrors?: boolean;
  onAddProduct?: (addFunction: (product: Product) => void) => void;
  clearTable?: boolean;
  onTableCleared?: () => void;
  products?: Product[];
  operationType?: OperationType;
}

const TicketsConceptOptimized: React.FC<TicketsConceptOptimizedProps> = ({
  items = [],
  onChange,
  showValidationErrors = false,
  onAddProduct,
  clearTable = false,
  onTableCleared,
  products = [],
  operationType = 'sale'
}) => {
  // Hook de validaciones y permisos
  const {
    canSellWithoutStock,
    canEditPrice,
    canSelectPrice,
    canAddProduct,
    canSellFreeConcepts,
    isFreeConcept,
    validateRowsForFreeConcepts,
    showFreeConceptsAlert
  } = useTicketsConceptValidation({
    operationType
  });

  // Hook de manejo de filas
  const {
    rows,
    setRows,
    calculateRowTotals,
    updateRow,
    updateRowPrice,
    addRow,
    addRowForAutoComplete,
    deleteRow,
    totals,
    getRemainingAvailableForRow
  } = useTicketsConceptRows({
    items,
    onChange,
    clearTable,
    onTableCleared,
    products,
    operationType,
    canSellWithoutStock,
    canSellFreeConcepts,
    canCreateFreeConcept: (showAlert = true) => {
      if (!canSellFreeConcepts && showAlert) {
        if (window.uiAlert?.warning) {
          window.uiAlert.warning(
            'Sin permisos',
            'No tienes permiso para crear conceptos libres. Solo puedes vender productos existentes en el inventario.'
          );
        }
      }
      return canSellFreeConcepts;
    }
  });

  // Hook de navegación (definimos primero para tener focusCell disponible)
  const {
    focusedCell,
    setFocusedCell,
    tableRef,
    getCellRef,
    focusCell,
    handleKeyDown: navigationHandleKeyDown,
    focusFirstCell
  } = useTableNavigation({
    rows,
    addRow,
    deleteRow
    // onExactCodeSearch se configurará más adelante
  });

  // Hook de búsqueda de productos (ahora con focusCell disponible)
  const {
    searchQuery,
    searchResults,
    showDropdown,
    setShowDropdown,
    activeCell,
    selectedModalIndex,
    searchingExactCode,
    searchInputRef,
    handleExactCodeSearch,
    openProductSearch,
    handleProductClick,
    handleSearch,
    handleProductSearchKeyDown,
    // Props para autocompletado inline
    inlineSearchQuery,
    inlineSearchResults,
    showInlineDropdown,
    inlineActiveRow,
    selectedInlineIndex,
    handleInlineSearch,
    handleInlineProductSelect,
    handleInlineKeyDown,
    closeInlineDropdown
  } = useTicketsConceptProductSearch({
    products,
    canAddProduct,
    rows,
    setRows,
    calculateRowTotals,
    focusCell,
    addRowForAutoComplete,
    operationType,
    canSellWithoutStock
  });

  // Estado para el modal de historial de precios
  const [showPriceHistory, setShowPriceHistory] = useState(false);

  // Exponer funciones para F12
  useEffect(() => {
    (window as any).openProductSearch = (rowIndex: number) => openProductSearch(rowIndex);
    (window as any).openPriceHistory = (rowIndex: number) => {
      setShowPriceHistory(true);
    };
    return () => {
      delete (window as any).openProductSearch;
      delete (window as any).openPriceHistory;
    };
  }, [openProductSearch]);

  // Escuchar evento para abrir historial de precios
  useEffect(() => {
    const handleOpenPriceHistory = (event: CustomEvent<{ rowIndex: number }>) => {
      if (event.detail.rowIndex === focusedCell.row) {
        setShowPriceHistory(true);
      }
    };

    document.addEventListener('openPriceHistory', handleOpenPriceHistory as EventListener);
    return () => {
      document.removeEventListener('openPriceHistory', handleOpenPriceHistory as EventListener);
    };
  }, [focusedCell.row]);

  // Función para agregar producto desde ProductSearchList
  const addProductFromSearch = useCallback((product: Product) => {
    // Validar si se puede añadir el producto
    if (!canAddProduct(product)) {
      return;
    }

    const basePrice = product.prices?.[0]?.amount || product.price;
    const availableStock = product.stock || 0;

    // Buscar si el producto ya existe en la tabla
    const existingRowIndex = rows.findIndex(row =>
      row.codigo === product.name && row.descripcion === product.name
    );

    if (existingRowIndex !== -1) {
      // El producto ya existe, sumar kilos
      const existingRow = rows[existingRowIndex];
      const currentQuantity = parseFloat(existingRow.kilos) || 0;
      let newQuantity = currentQuantity + 1;

      // Validar que no exceda el stock disponible
      if (operationType === 'sale' && !canSellWithoutStock && newQuantity > availableStock) {
        newQuantity = availableStock;

        if (window.uiAlert?.warning) {
          const stockTotal = product.stockTotal || 0;
          const stockApartados = product.stockApartados || 0;

          if (stockTotal > 0 && stockApartados > 0) {
            window.uiAlert.warning(
              'Cantidad ajustada',
              `La cantidad se ajustó a ${newQuantity} unidades de ${product.name}. Stock disponible: ${availableStock} (${stockTotal} total - ${stockApartados} apartados)`
            );
          } else {
            window.uiAlert.warning(
              'Cantidad ajustada',
              `La cantidad se ajustó a ${newQuantity} unidades de ${product.name}. Stock disponible: ${availableStock}`
            );
          }
        }
      }

      const newRows = [...rows];
      newRows[existingRowIndex] = calculateRowTotals({
        ...existingRow,
        productId: product.id,
        productIdTemporal: product.idTemporal || null,
        priceId: product.prices?.[0]?.id || existingRow.priceId,
        kilos: String(newQuantity),
        // Copiar información de impuestos del producto
        hasTax: product.hasTax === true,
        ivaRate: product.ivaRate !== undefined && product.ivaRate !== null
          ? (typeof product.ivaRate === 'string' ? parseFloat(product.ivaRate) : product.ivaRate)
          : 0,
        iepsRate: product.iepsRate !== undefined && product.iepsRate !== null
          ? (typeof product.iepsRate === 'string' ? parseFloat(product.iepsRate) : product.iepsRate)
          : 0
      });

      setRows(newRows);

      // Enfocar la celda de cantidad del producto existente
      setTimeout(() => {
        focusCell(existingRowIndex, 'cantidad');
      }, 100);
    } else {
      // El producto no existe, agregar nuevo concepto
      // Buscar la primera fila vacía o agregar una nueva
      let targetRowIndex = rows.findIndex(row =>
        !row.codigo && !row.descripcion && !row.precio
      );

      // Validar cantidad inicial
      let initialQuantity = 1;
      if (operationType === 'sale' && !canSellWithoutStock && initialQuantity > availableStock) {
        initialQuantity = Math.max(1, availableStock);

        if (window.uiAlert?.warning) {
          const stockTotal = product.stockTotal || 0;
          const stockApartados = product.stockApartados || 0;

          if (stockTotal > 0 && stockApartados > 0) {
            window.uiAlert.warning(
              'Cantidad ajustada',
              `La cantidad se ajustó a ${initialQuantity} unidades de ${product.name}. Stock disponible: ${availableStock} (${stockTotal} total - ${stockApartados} apartados)`
            );
          } else {
            window.uiAlert.warning(
              'Cantidad ajustada',
              `La cantidad se ajustó a ${initialQuantity} unidades de ${product.name}. Stock disponible: ${availableStock}`
            );
          }
        }
      }

      if (targetRowIndex === -1) {
        // No hay fila vacía, agregar nueva fila con el producto directamente
        const newRow = calculateRowTotals({
          id: `row-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          productId: product.id,
          productIdTemporal: product.idTemporal || null,
          codigo: product.name || '',
          descripcion: product.name || '',
          precio: String(basePrice || ''),
          priceId: product.prices?.[0]?.id || null,
          kilos: String(initialQuantity),
          cantidad: '',
          subtotal: 0,
          impuesto: 0,
          total: 0,
          // Copiar información de impuestos del producto
          hasTax: product.hasTax || false,
          ivaRate: product.ivaRate || null,
          iepsRate: product.iepsRate || null
        });

        setRows(prev => {
          const newRows = [...prev, newRow];
          // Enfocar la celda del código del producto agregado (la nueva fila)
          setTimeout(() => {
            focusCell(newRows.length - 1, 'codigo');
          }, 100);
          return newRows;
        });
      } else {
        // Actualizar la fila existente con el producto
        const newRows = [...rows];
        newRows[targetRowIndex] = calculateRowTotals({
          ...newRows[targetRowIndex],
          productId: product.id,
          productIdTemporal: product.idTemporal || null,
          codigo: product.name || '',
          descripcion: product.name || '',
          precio: String(basePrice || ''),
          priceId: product.prices?.[0]?.id || null,
          kilos: String(initialQuantity),
          // Copiar información de impuestos del producto
          hasTax: product.hasTax || false,
          ivaRate: product.ivaRate || null,
          iepsRate: product.iepsRate || null
        });

        setRows(newRows);

        // Enfocar la celda del código del producto agregado
        setTimeout(() => {
          focusCell(targetRowIndex, 'codigo');
        }, 100);
      }
    }
  }, [
    canAddProduct,
    rows,
    operationType,
    canSellWithoutStock,
    calculateRowTotals,
    setRows,
    focusCell
  ]);

  // Exponer las funciones al padre
  useEffect(() => {
    if (onAddProduct) {
      onAddProduct(addProductFromSearch);
    }

    // Exponer función para abrir búsqueda en la fila actual
    (window as any).openProductSearchInCurrentRow = () => {
      openProductSearch(focusedCell.row);
    };
  }, [onAddProduct, addProductFromSearch, focusedCell.row, openProductSearch]);

  // Manejar combinación de teclas de navegación y búsqueda exacta
  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>, rowIndex: number, colName: any) => {
    // Si se presiona Ctrl+Enter, el handleGlobalKeyDown lo maneja
    // No procesar Enter normal si está presionado Ctrl
    if (e.key === 'Enter' && e.ctrlKey) {
      return; // Salir temprano, el handler global lo maneja
    }

    // Si es Enter en el campo código, primero intentar búsqueda exacta
    if (e.key === 'Enter' && colName === 'codigo') {
      const codigoValue = (e.target as HTMLInputElement).value.trim();
      if (codigoValue) {
        handleExactCodeSearch(rowIndex, codigoValue).then(found => {
          if (!found) {
            // Si no encontró producto, continuar con navegación normal
            navigationHandleKeyDown(e, rowIndex, colName);
          }
        });
        return;
      }
    }

    // Para todas las demás teclas, usar el handler de navegación
    navigationHandleKeyDown(e, rowIndex, colName);
  }, [handleExactCodeSearch, navigationHandleKeyDown]);

  // Enfocar primer input al limpiar tabla
  useEffect(() => {
    if (clearTable) {
      focusFirstCell();
    }
  }, [clearTable, focusFirstCell]);

  // Función para validar conceptos libres antes de finalizar venta
  const validateBeforeCheckout = useCallback(() => {
    const validationResult = validateRowsForFreeConcepts(rows);

    if (!validationResult.isValid) {
      showFreeConceptsAlert(validationResult);
      return false;
    }

    return true;
  }, [rows, validateRowsForFreeConcepts, showFreeConceptsAlert]);

  // La validación automática se removió - ahora se maneja a nivel de campos individuales

  // Exponer función de validación al padre
  useEffect(() => {
    // Exponer función global para validación antes de checkout
    (window as any).validateTicketsConceptBeforeCheckout = validateBeforeCheckout;

    return () => {
      // Limpiar función global al desmontar
      delete (window as any).validateTicketsConceptBeforeCheckout;
    };
  }, [validateBeforeCheckout]);

  return (
    <div className={styles.container}>
      <div
        ref={tableRef}
        className={styles.tableContainer}
        {...{ [DATA_ATTRIBUTES.TICKETS_TABLE_AREA]: "tickets-table" }}
      >
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Producto</th>
              <th>Cantidad</th>
              <th>Precio</th>
              <th>Impuesto</th>
              <th>Total</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <TableRow
                key={row.id}
                row={row}
                rowIndex={rowIndex}
                focusedCell={focusedCell}
                canEditPrice={canEditPrice}
                canSelectPrice={canSelectPrice}
                operationType={operationType}
                products={products}
                rows={rows}
                searchingExactCode={searchingExactCode}
                canSellFreeConcepts={canSellFreeConcepts}
                isFreeConcept={isFreeConcept}
                onUpdateRow={updateRow}
                onUpdateRowPrice={updateRowPrice}
                onKeyDown={handleKeyDown}
                onFocusCell={setFocusedCell}
                onOpenProductSearch={openProductSearch}
                onDeleteRow={deleteRow}
                getCellRef={getCellRef}
                // Props para autocompletado inline
                inlineSearchResults={inlineSearchResults}
                showInlineDropdown={showInlineDropdown}
                inlineActiveRow={inlineActiveRow}
                selectedInlineIndex={selectedInlineIndex}
                onInlineSearch={handleInlineSearch}
                onInlineProductSelect={handleInlineProductSelect}
                onInlineKeyDown={handleInlineKeyDown}
                onCloseInlineDropdown={closeInlineDropdown}
              />
            ))}
          </tbody>
        </table>
      </div>

      <div className={styles.actionBar}>
        <div className={styles.keyboardHelp}>
          <div className={styles.shortcut}>
            <kbd className={styles.key}>↑↓←→</kbd>
            <span>Navegar</span>
          </div>
          <div className={styles.shortcut}>
            <kbd className={styles.key}>F2</kbd>
            <span>Buscar/Historial</span>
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

      {/* Modal de búsqueda de productos */}
      <SearchModal
        showDropdown={showDropdown}
        searchQuery={searchQuery}
        searchResults={searchResults}
        selectedModalIndex={selectedModalIndex}
        searchInputRef={searchInputRef}
        onClose={() => setShowDropdown(false)}
        onSearch={handleSearch}
        onKeyDown={handleProductSearchKeyDown}
        onProductClick={handleProductClick}
      />

      {/* Modal de historial de precios - renderizado fuera de la tabla */}
      {rows.map((row, rowIndex) => {
        if (!row.productId) return null;

        return (
          <PriceHistoryModal
            key={`price-modal-${row.id}`}
            isOpen={showPriceHistory && focusedCell.row === rowIndex}
            onClose={() => setShowPriceHistory(false)}
            product={products.find(p => p.id === row.productId)}
            selectedPriceId={row.priceId}
            onPriceSelect={(price) => {
              updateRow(rowIndex, 'precio', price.amount.toString());
              updateRowPrice(rowIndex, price.id);
            }}
            rowIndex={rowIndex}
            onFocusRestore={(rowIdx, col) => {
              setFocusedCell({ row: rowIdx, col: col as any });
              // Enfocar el input después de un breve delay para asegurar que el DOM esté listo
              setTimeout(() => {
                const inputRef = getCellRef(rowIdx, col as any);
                if (inputRef && inputRef.current) {
                  inputRef.current.focus();
                  inputRef.current.select();
                }
              }, 150);
            }}
          />
        );
      })}
    </div>
  );
};

export default TicketsConceptOptimized;

