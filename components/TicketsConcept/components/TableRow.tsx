import React, { useState, useEffect, useRef } from 'react';
import { Search, Trash2, Info, DollarSign } from 'lucide-react';
import { formatCurrency } from '../utils/ticketsConceptHelpers';
import PriceSelector from './PriceSelector';
import PriceHistoryModal from './PriceHistoryModal';
import AutocompleteDropdown from './AutocompleteDropdown';
import FormulaInput from './FormulaInput';
import styles from '../TicketsConcept.module.css';
import type { TicketRow, Product, FocusedCell, OperationType } from '../types';

interface CellRef {
  current: HTMLInputElement | null;
}

interface TableRowProps {
  row: TicketRow;
  rowIndex: number;
  focusedCell: FocusedCell;
  canEditPrice: boolean;
  canSelectPrice: boolean;
  operationType: OperationType;
  products: Product[];
  rows: TicketRow[];
  searchingExactCode: boolean;
  canSellFreeConcepts: boolean;
  isFreeConcept: (row: TicketRow) => boolean;
  onUpdateRow: (rowIndex: number, field: keyof TicketRow, value: string) => void;
  onUpdateRowPrice: (rowIndex: number, priceId: string) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>, rowIndex: number, colName: any) => void;
  onFocusCell: (cell: FocusedCell) => void;
  onOpenProductSearch: (rowIndex: number) => void;
  onDeleteRow: (rowIndex: number) => void;
  getCellRef: (rowIndex: number, colName: any) => CellRef;
  // Props para autocompletado inline
  inlineSearchResults?: Product[];
  showInlineDropdown?: boolean;
  inlineActiveRow?: number;
  selectedInlineIndex?: number;
  onInlineSearch?: (query: string, rowIndex: number) => void;
  onInlineProductSelect?: (product: Product) => void;
  onInlineKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>, rowIndex: number) => boolean;
  onCloseInlineDropdown?: () => void;
}

const TableRow: React.FC<TableRowProps> = ({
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
  getCellRef,
  // Props para autocompletado inline
  inlineSearchResults = [],
  showInlineDropdown = false,
  inlineActiveRow = -1,
  selectedInlineIndex = 0,
  onInlineSearch,
  onInlineProductSelect,
  onInlineKeyDown,
  onCloseInlineDropdown
}) => {
  const [showPriceHistory, setShowPriceHistory] = useState(false);
  const codigoInputRef = useRef<HTMLInputElement>(null);

  // Escuchar evento para abrir historial de precios
  useEffect(() => {
    const handleOpenPriceHistory = (event: CustomEvent<{ rowIndex: number }>) => {
      if (event.detail.rowIndex === rowIndex) {
        setShowPriceHistory(true);
      }
    };

    document.addEventListener('openPriceHistory', handleOpenPriceHistory as EventListener);
    return () => {
      document.removeEventListener('openPriceHistory', handleOpenPriceHistory as EventListener);
    };
  }, [rowIndex]);

  // Verificar si el campo debe estar deshabilitado
  const isFieldDisabled = (field: string): boolean => {
    // En modo compra, nunca deshabilitar campos
    if (operationType === 'purchase') {
      return false;
    }

    // En modo venta, si no hay producto y no tiene permisos para conceptos libres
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
  const getRowClasses = (): string => {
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
          className={`${styles.freeConceptIcon} ${isFreeConceptUnauthorized ? styles.unauthorizedIcon : styles.authorizedIcon}`}
          size={14}
        />
      </div>
    );
  };

  return (
    <tr key={row.id} className={getRowClasses()} data-row-index={rowIndex}>
      {/* Producto (código) con búsqueda F2 y autocompletado inline - PRIMERA COLUMNA */}
      <td>
        <div className={styles.cellContainer}>
          <input
            ref={(el) => {
              // Asignar a ambos refs
              const cellRef = getCellRef(rowIndex, 'codigo');
              if (cellRef) cellRef.current = el;
              codigoInputRef.current = el;
            }}
            type="text"
            value={row.codigo || ''}
            onChange={(e) => {
              const value = e.target.value;
              onUpdateRow(rowIndex, 'codigo', value);
              // Activar búsqueda inline si hay función disponible
              if (onInlineSearch) {
                onInlineSearch(value, rowIndex);
              }
            }}
            onKeyDown={(e) => {
              // Si se presiona Ctrl+Enter, el handleGlobalKeyDown lo maneja
              // No procesar Enter normal si está presionado Ctrl
              if (e.key === 'Enter' && e.ctrlKey) {
                return; // Salir temprano, el handler global lo maneja
              }

              // Verificar si el dropdown de autocompletado está activo
              const hasDropdownResults = showInlineDropdown && inlineActiveRow === rowIndex && inlineSearchResults && inlineSearchResults.length > 0;

              // Flechas izquierda/derecha SIEMPRE van a navegación (nunca al dropdown)
              if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                onKeyDown(e, rowIndex, 'codigo');
                return;
              }

              // ArrowDown, ArrowUp, Enter y Escape: primero intentar dropdown, luego navegación
              if (hasDropdownResults && onInlineKeyDown) {
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === 'Escape') {
                  const handled = onInlineKeyDown(e, rowIndex);
                  if (handled) {
                    e.preventDefault();
                    e.stopPropagation();
                    return;
                  }
                }
              }

              // Para todas las demás teclas, usar navegación normal
              onKeyDown(e, rowIndex, 'codigo');
            }}
            onFocus={() => onFocusCell({ row: rowIndex, col: 'codigo' })}
            className={`${styles.input} ${styles.inputWithIcon} ${focusedCell.row === rowIndex && focusedCell.col === 'codigo'
              ? styles.inputFocused : ''
              }`}
            placeholder="Producto (F2)"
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

          {/* Dropdown de autocompletado inline */}
          {showInlineDropdown && inlineActiveRow === rowIndex && onInlineProductSelect && onCloseInlineDropdown && (
            <AutocompleteDropdown
              isOpen={showInlineDropdown && inlineActiveRow === rowIndex}
              inputRef={codigoInputRef}
              searchResults={inlineSearchResults}
              selectedIndex={selectedInlineIndex}
              onSelect={onInlineProductSelect}
              onClose={onCloseInlineDropdown}
              minCharacters={3}
            />
          )}
        </div>
      </td>

      {/* Cantidad informativa (se guardará en codigo) */}
      <td>
        <div className={styles.cellContainer}>
          <input
            ref={(el) => {
              const cellRef = getCellRef(rowIndex, 'cantidad');
              if (cellRef) cellRef.current = el;
            }}
            type="text"
            value={row.cantidad || ''}
            onChange={(e) => onUpdateRow(rowIndex, 'cantidad', e.target.value)}
            onKeyDown={(e) => {
              // Siempre usar navegación normal
              onKeyDown(e, rowIndex, 'cantidad');
            }}
            onFocus={() => onFocusCell({ row: rowIndex, col: 'cantidad' })}
            className={`${styles.input} ${focusedCell.row === rowIndex && focusedCell.col === 'cantidad'
              ? styles.inputFocused : ''
              }`}
            placeholder="Cantidad"
            autoComplete="off"
            data-cantidad-input="true"
            data-row-index={rowIndex}
          />
          {/* Mostrar stock en la columna de cantidad si aplica */}
          {row.productId && operationType === 'sale' && getStockDisplay()}
        </div>
      </td>

      {/* Precio editable */}
      <td>
        <div className={styles.cellContainer}>
          <FormulaInput
            ref={getCellRef(rowIndex, 'precio') as any}
            value={row.precio || '0'}
            onChange={(e: any) => onUpdateRow(rowIndex, 'precio', e.target.value)}
            onKeyDown={(e: any) => {
              // F2 abre historial de precios (manejado en el hook de navegación también)
              if (e.key === 'F2') {
                e.preventDefault();
                setShowPriceHistory(true);
                return;
              }

              // Usar navegación normal
              onKeyDown(e, rowIndex, 'precio');
            }}
            onFocus={(e: any) => {
              onFocusCell({ row: rowIndex, col: 'precio' });
              e.target.select();
            }}
            className={`${styles.inputNumber} ${styles.inputWithIcon} ${focusedCell.row === rowIndex && focusedCell.col === 'precio'
              ? styles.inputFocused : ''}`}
            min="0"
            step="0.01"
            autoComplete="off"
            placeholder="Precio (F2)"
          />
          {row.productId && (
            <button
              type="button"
              onClick={() => setShowPriceHistory(true)}
              className={styles.searchIconButton}
              title="Historial de precios (F2)"
            >
              <DollarSign size={14} />
            </button>
          )}
        </div>
      </td>

      {/* Impuesto IVA 16% - calculado automáticamente */}
      <td className={styles.readonlyCell}>
        {formatCurrency(row.impuesto || 0)}
      </td>

      {/* Importe total */}
      <td className={styles.readonlyCell}>
        {formatCurrency(row.total)}
      </td>

      <td>
        <div className={styles.actionsContainer}>
          {row.productId && canSelectPrice && (
            <PriceSelector
              product={products.find(p => p.id === row.productId)}
              selectedPriceId={row.priceId}
              onPriceSelect={(priceId: string) => onUpdateRowPrice(rowIndex, priceId)}
              canSelectPrice={canSelectPrice}
              disabled={false}
            />
          )}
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

