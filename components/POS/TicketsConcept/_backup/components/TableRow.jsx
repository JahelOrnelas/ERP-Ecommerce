'use client';

import React from 'react';
import { Search, Trash2, Info } from 'lucide-react';
import { formatCurrency } from '../utils/ticketsConceptHelpers';
import PriceSelector from './PriceSelector';
import styles from '../TicketsConcept.module.css';

const TableRow = ({
  row,
  rowIndex,
  focusedCell,
  canEditPrice,
  canSelectPrice,
  operationType,
  products,
  rows,
  searchingExactCode,
  canSellFreeConcepts,
  isFreeConcept,
  onUpdateRow,
  onUpdateRowPrice,
  onKeyDown,
  onFocusCell,
  onOpenProductSearch,
  onDeleteRow,
  getCellRef
}) => {
  // Verificar si el campo debe estar deshabilitado
  const isFieldDisabled = (field) => {
    // Si no hay producto y no tiene permisos para conceptos libres
    if (!row.productId && !canSellFreeConcepts) {
      // Deshabilitar descripción, cantidad y precio, pero permitir código
      return field === 'descripcion' || field === 'cantidad' || field === 'precio';
    }
    return false;
  };

  // Obtener información de stock si hay producto seleccionado
  const getStockDisplay = () => {
    if (!row.productId || operationType !== 'sale') return null;

    const product = products.find(p => p.id === row.productId);
    if (!product) return null;

    const availableStock = product.stock || 0;
    const stockTotal = product.stockTotal || 0;
    const stockApartados = product.stockApartados || 0;

    let tooltipText = '';
    let iconColor = '';

    if (availableStock === 0 && stockTotal > 0 && stockApartados > 0) {
      tooltipText = `${stockApartados} unidades apartadas de ${stockTotal} total`;
      iconColor = styles.stockReserved;
    } else if (availableStock > 0) {
      if (stockApartados > 0) {
        tooltipText = `${availableStock} disponibles (${stockTotal} total - ${stockApartados} apartados)`;
      } else {
        tooltipText = `${availableStock} unidades disponibles`;
      }
      iconColor = styles.stockAvailable;
    } else {
      tooltipText = 'Sin stock disponible';
      iconColor = styles.stockOut;
    }

    return (
      <div className={styles.stockIconContainer} title={tooltipText}>
        <Info className={`${styles.stockIcon} ${iconColor}`} size={14} />
      </div>
    );
  };

  // Verificar si es un concepto libre
  const isRowFreeConcept = isFreeConcept(row);
  const isFreeConceptUnauthorized = isRowFreeConcept && !canSellFreeConcepts;

  // Obtener clases CSS para la fila
  const getRowClasses = () => {
    let classes = '';
    if (isRowFreeConcept) {
      classes += ` ${styles.freeConceptRow}`;
    }
    if (isFreeConceptUnauthorized) {
      classes += ` ${styles.unauthorizedFreeConcept}`;
    }
    return classes;
  };

  // Obtener indicador de concepto libre
  const getFreeConceptIndicator = () => {
    if (!isRowFreeConcept) return null;

    const tooltipText = isFreeConceptUnauthorized
      ? 'Concepto libre no autorizado - Solo productos existentes'
      : 'Concepto libre autorizado';

    return (
      <div className={styles.freeConceptIndicator} title={tooltipText}>
        <Info
          className={`${styles.freeConceptIcon} ${isFreeConceptUnauthorized ? styles.unauthorizedIcon : styles.authorizedIcon
            }`}
          size={14}
        />
      </div>
    );
  };

  return (
    <tr key={row.id} className={getRowClasses()}>
      <td>
        <div className={styles.cellContainer}>
          <input
            ref={getCellRef(rowIndex, 'codigo')}
            type="text"
            value={row.codigo}
            onChange={(e) => onUpdateRow(rowIndex, 'codigo', e.target.value)}
            onKeyDown={(e) => onKeyDown(e, rowIndex, 'codigo')}
            onFocus={() => onFocusCell({ row: rowIndex, col: 'codigo' })}
            className={`${styles.input} ${styles.inputWithIcon} ${focusedCell.row === rowIndex && focusedCell.col === 'codigo'
              ? styles.inputFocused : ''
              }`}
            placeholder="Código"
            autoComplete="off"
            data-codigo-input="true"
            data-row-index={rowIndex}
          />
          <button
            type="button"
            onClick={() => onOpenProductSearch(rowIndex)}
            className={styles.searchIconButton}
            title="Buscar producto (F2)"
            disabled={searchingExactCode}
          >
            {searchingExactCode ? (
              <div className={styles.searchingSpinner} />
            ) : (
              <Search size={14} />
            )}
          </button>
        </div>
      </td>

      <td>
        <div className={styles.cellContainer}>
          <input
            ref={getCellRef(rowIndex, 'descripcion')}
            type="text"
            value={row.descripcion}
            onChange={(e) => onUpdateRow(rowIndex, 'descripcion', e.target.value)}
            onKeyDown={(e) => onKeyDown(e, rowIndex, 'descripcion')}
            onFocus={() => onFocusCell({ row: rowIndex, col: 'descripcion' })}
            className={`${styles.input} ${focusedCell.row === rowIndex && focusedCell.col === 'descripcion'
              ? styles.inputFocused : ''
              } ${isFieldDisabled('descripcion') ? styles.inputDisabled : ''}`}
            placeholder="Descripción"
            disabled={isFieldDisabled('descripcion')}
            autoComplete="off"
          />
          {getFreeConceptIndicator()}
        </div>
      </td>

      <td>
        <div className={styles.quantityContainer}>
          <input
            ref={getCellRef(rowIndex, 'cantidad')}
            type="number"
            value={row.cantidad}
            onChange={(e) => onUpdateRow(rowIndex, 'cantidad', e.target.value)}
            onKeyDown={(e) => onKeyDown(e, rowIndex, 'cantidad')}
            onFocus={(e) => {
              onFocusCell({ row: rowIndex, col: 'cantidad' });
              e.target.select();
            }}
            className={`${styles.inputNumber} ${focusedCell.row === rowIndex && focusedCell.col === 'cantidad'
              ? styles.inputFocused : ''
              } ${row.productId && operationType === 'sale' ? styles.inputWithIcon : ''} ${isFieldDisabled('cantidad') ? styles.inputDisabled : ''}`}
            min="0"
            disabled={isFieldDisabled('cantidad')}
            step="0.01"
            autoComplete="off"
          />
          {getStockDisplay()}
        </div>
      </td>

      <td>
        {/* Input de precio editable o display de solo lectura */}
        {canEditPrice ? (
          <input
            ref={getCellRef(rowIndex, 'precio')}
            type="number"
            value={row.precio}
            onChange={(e) => onUpdateRow(rowIndex, 'precio', e.target.value)}
            onKeyDown={(e) => onKeyDown(e, rowIndex, 'precio')}
            onFocus={(e) => {
              onFocusCell({ row: rowIndex, col: 'precio' });
              e.target.select();
            }}
            className={`${styles.inputNumber} ${focusedCell.row === rowIndex && focusedCell.col === 'precio'
              ? styles.inputFocused : ''
              } ${isFieldDisabled('precio') ? styles.inputDisabled : ''}`}
            min="0"
            disabled={isFieldDisabled('precio')}
            step="0.01"
            autoComplete="off"
          />
        ) : (
          <div className={styles.readonlyCell}>
            {formatCurrency(row.precio)}
          </div>
        )}
      </td>

      <td className={styles.readonlyCell}>
        {(() => {
          // Calcular impuesto del item
          const cantidad = parseFloat(row.cantidad) || 0;
          const precio = parseFloat(row.precio) || 0;
          const itemSubtotal = cantidad * precio;
          
          // Solo calcular impuestos si el producto tiene hasTax activado
          const hasTax = row.hasTax === true || row.hasTax === 'true' || row.hasTax === 1;
          if (hasTax) {
            const ivaRate = row.ivaRate !== undefined && row.ivaRate !== null
              ? (typeof row.ivaRate === 'string' ? parseFloat(row.ivaRate) : row.ivaRate)
              : 0;
            const iepsRate = row.iepsRate !== undefined && row.iepsRate !== null
              ? (typeof row.iepsRate === 'string' ? parseFloat(row.iepsRate) : row.iepsRate)
              : 0;
            const itemTax = itemSubtotal * (ivaRate + iepsRate);
            return formatCurrency(itemTax);
          }
          
          return formatCurrency(0);
        })()}
      </td>

      <td className={styles.readonlyCell}>
        {formatCurrency(row.total)}
      </td>

      <td>
        <div className={styles.actionsContainer}>
          {/* Selector de precios - solo si hay producto y permisos */}
          {row.productId && canSelectPrice && (
            <PriceSelector
              product={products.find(p => p.id === row.productId)}
              selectedPriceId={row.priceId}
              onPriceSelect={(priceId) => onUpdateRowPrice(rowIndex, priceId)}
              canSelectPrice={canSelectPrice}
              disabled={isFieldDisabled('precio')}
            />
          )}

          {/* Botón de eliminar */}
          <button
            type="button"
            onClick={() => onDeleteRow(rowIndex)}
            className={styles.deleteButton}
            disabled={rows.length <= 1}
            title="Eliminar fila"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </td>
    </tr>
  );
};

export default TableRow;
