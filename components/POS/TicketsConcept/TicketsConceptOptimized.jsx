'use client';

import React, { useEffect, useCallback } from 'react';
import { formatCurrency } from './utils/ticketsConceptHelpers';
import { DATA_ATTRIBUTES } from './utils/ticketsConceptConstants';
import SearchModal from './components/SearchModal';
import TableRow from './components/TableRow';
import useTicketsConceptRows from './hooks/useTicketsConceptRows';
import useTicketsConceptNavigation from './hooks/useTicketsConceptNavigation';
import useTicketsConceptProductSearch from './hooks/useTicketsConceptProductSearch';
import useTicketsConceptValidation from './hooks/useTicketsConceptValidation';
import { SkeletonTable } from '../../UI/Skeleton/Skeleton';
import styles from './TicketsConcept.module.css';

const TicketsConceptOptimized = ({
  items = [],
  onChange,
  showValidationErrors = false,
  onAddProduct,
  clearTable = false,
  onTableCleared,
  products = [],
  operationType = 'sale',
  loading = false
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

  // Hook de navegación
  const {
    focusedCell,
    setFocusedCell,
    tableRef,
    getCellRef,
    focusCell,
    handleKeyDown: navigationKeyDown,
    focusFirstCell
  } = useTicketsConceptNavigation({
    rows,
    addRow,
    deleteRow,
    onExactCodeSearch: null // Se asignará después
  });

  // Hook de búsqueda de productos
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
    handleProductSearchKeyDown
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

  // Función para agregar producto desde ProductSearchList
  const addProductFromSearch = useCallback((product) => {
    // Validar si se puede añadir el producto
    if (!canAddProduct(product)) {
      return;
    }

    // DEBUG: Ver qué datos tiene el producto
    console.log('🔍 [DEBUG] Producto recibido en addProductFromSearch:', {
      id: product.id,
      sku: product.sku,
      name: product.name,
      hasTax: product.hasTax,
      ivaRate: product.ivaRate,
      iepsRate: product.iepsRate,
      hasTaxType: typeof product.hasTax,
      ivaRateType: typeof product.ivaRate
    });

    const basePrice = product.prices?.[0]?.amount || product.price;
    const availableStock = product.stock || 0;

    // Buscar si el producto ya existe en la tabla
    const existingRowIndex = rows.findIndex(row =>
      row.codigo === product.sku && row.descripcion === product.name
    );

    if (existingRowIndex !== -1) {
      // El producto ya existe, sumar cantidad
      const existingRow = rows[existingRowIndex];
      const currentQuantity = parseFloat(existingRow.cantidad) || 0;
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
        cantidad: String(newQuantity),
        // Asegurar que se preserven los campos de impuestos del producto
        hasTax: product.hasTax === true || product.hasTax === 'true' || (existingRow.hasTax === true || existingRow.hasTax === 'true'),
        ivaRate: product.ivaRate !== undefined && product.ivaRate !== null ? (typeof product.ivaRate === 'string' ? parseFloat(product.ivaRate) : product.ivaRate) : (existingRow.ivaRate !== undefined && existingRow.ivaRate !== null ? (typeof existingRow.ivaRate === 'string' ? parseFloat(existingRow.ivaRate) : existingRow.ivaRate) : 0),
        iepsRate: product.iepsRate !== undefined && product.iepsRate !== null ? (typeof product.iepsRate === 'string' ? parseFloat(product.iepsRate) : product.iepsRate) : (existingRow.iepsRate !== undefined && existingRow.iepsRate !== null ? (typeof existingRow.iepsRate === 'string' ? parseFloat(existingRow.iepsRate) : existingRow.iepsRate) : 0)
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
          codigo: product.sku || '',
          descripcion: product.name || '',
          precio: String(basePrice || ''),
          priceId: product.prices?.[0]?.id || null,
          cantidad: String(initialQuantity),
          subtotal: 0,
          total: 0,
          // Incluir información de impuestos del producto
          hasTax: product.hasTax === true || product.hasTax === 'true',
          ivaRate: product.ivaRate !== undefined && product.ivaRate !== null ? (typeof product.ivaRate === 'string' ? parseFloat(product.ivaRate) : product.ivaRate) : 0,
          iepsRate: product.iepsRate !== undefined && product.iepsRate !== null ? (typeof product.iepsRate === 'string' ? parseFloat(product.iepsRate) : product.iepsRate) : 0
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
          codigo: product.sku || '',
          descripcion: product.name || '',
          precio: String(basePrice || ''),
          priceId: product.prices?.[0]?.id || null,
          cantidad: String(initialQuantity),
          // Incluir información de impuestos del producto
          hasTax: product.hasTax === true || product.hasTax === 'true',
          ivaRate: product.ivaRate !== undefined && product.ivaRate !== null ? (typeof product.ivaRate === 'string' ? parseFloat(product.ivaRate) : product.ivaRate) : 0,
          iepsRate: product.iepsRate !== undefined && product.iepsRate !== null ? (typeof product.iepsRate === 'string' ? parseFloat(product.iepsRate) : product.iepsRate) : 0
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
    window.openProductSearchInCurrentRow = () => {
      openProductSearch(focusedCell.row);
    };
  }, [onAddProduct, addProductFromSearch, focusedCell.row, openProductSearch]);

  // Manejar combinación de teclas de navegación y búsqueda exacta
  const handleKeyDown = useCallback((e, rowIndex, colName) => {
    // Primero manejar la búsqueda exacta si es el campo código y es Enter
    if (e.key === 'Enter' && colName === 'codigo') {
      const codigoValue = e.target.value.trim();
      if (codigoValue) {
        const found = handleExactCodeSearch(rowIndex, codigoValue);
        if (found) {
          return; // Si encontró producto, no continuar con navegación normal
        }
      }
    }

    // Continuar con navegación normal
    navigationKeyDown(e, rowIndex, colName);
  }, [handleExactCodeSearch, navigationKeyDown]);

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
    window.validateTicketsConceptBeforeCheckout = validateBeforeCheckout;

    return () => {
      // Limpiar función global al desmontar
      delete window.validateTicketsConceptBeforeCheckout;
    };
  }, [validateBeforeCheckout]);

  return (
    <div className={styles.container}>
      <div
        ref={tableRef}
        className={styles.tableContainer}
        {...{ [DATA_ATTRIBUTES.TICKETS_TABLE_AREA]: "tickets-table" }}
      >
        {loading ? (
          <div style={{ padding: 'var(--md-spacing-md)' }}>
            <SkeletonTable columns={7} rows={5} showHeader={true} />
          </div>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Código</th>
                <th>Descripción</th>
                <th>Cantidad</th>
                <th>Precio Unit.</th>
                <th>Impuestos</th>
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
                />
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className={styles.actionBar}>
        <div className={styles.keyboardHelp}>
          <div className={styles.shortcut}>
            <kbd className={styles.key}>↑↓←→</kbd>
            <span>Navegar</span>
          </div>
          <div className={styles.shortcut}>
            <kbd className={styles.key}>F2</kbd>
            <span>Buscar</span>
          </div>
          <div className={styles.shortcut}>
            <kbd className={styles.key}>Ctrl</kbd> + <kbd className={styles.key}>Enter</kbd>
            <span>Nueva fila</span>
          </div>
          <div className={styles.shortcut}>
            <kbd className={styles.key}>Ctrl</kbd> + <kbd className={styles.key}>Supr</kbd>
            <span>Eliminar fila</span>
          </div>
          <div className={styles.shortcut}>
            <kbd className={styles.key}>F8</kbd>
            <span>Ir a Checkout</span>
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
    </div>
  );
};

export default TicketsConceptOptimized;
