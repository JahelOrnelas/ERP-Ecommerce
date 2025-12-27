import { useRef, useCallback, useEffect, useState } from 'react';
import type { TicketRow, ColumnName, FocusedCell } from '../types';

interface CellRef {
  current: HTMLInputElement | null;
}

interface UseTableNavigationProps {
  rows: TicketRow[];
  addRow: () => void;
  deleteRow: (rowIndex: number) => void;
  onExactCodeSearch?: (rowIndex: number, code: string) => Promise<boolean>;
}

/**
 * Hook simplificado para manejar navegación por teclado en la tabla de conceptos
 * Soporta: flechas, Tab, Enter, F2, Ctrl+Enter, Ctrl+Delete
 */
const useTableNavigation = ({
  rows,
  addRow,
  deleteRow,
  onExactCodeSearch
}: UseTableNavigationProps) => {
  // Estado para la celda enfocada actualmente
  const [focusedCell, setFocusedCell] = useState<FocusedCell>({ row: 0, col: 'codigo' });

  // Referencias a las celdas (inputs) de la tabla
  const cellRefs = useRef<Record<string, CellRef>>({});

  // Referencia al contenedor de la tabla (para listeners globales)
  const tableRef = useRef<HTMLDivElement>(null);

  // Orden de columnas navegables (debe coincidir con el orden visual en la tabla)
  const columns: ColumnName[] = ['codigo', 'cantidad', 'precio'];

  /**
   * Obtener o crear referencia para una celda específica
   */
  const getCellRef = useCallback((rowIndex: number, colName: ColumnName): CellRef => {
    const key = `${rowIndex}-${colName}`;
    if (!cellRefs.current[key]) {
      cellRefs.current[key] = { current: null };
    }
    return cellRefs.current[key];
  }, []);

  /**
   * Enfocar una celda específica
   */
  const focusCell = useCallback((rowIndex: number, colName: ColumnName): void => {
    const cellRef = getCellRef(rowIndex, colName);
    if (cellRef?.current) {
      cellRef.current.focus();
      setFocusedCell({ row: rowIndex, col: colName });
    } else {
      // Fallback: intentar encontrar el input usando atributos data
      setTimeout(() => {
        const dataAttr = `data-${colName}-input`;
        const input = document.querySelector(
          `input[${dataAttr}="true"][data-row-index="${rowIndex}"]`
        ) as HTMLInputElement;
        if (input) {
          input.focus();
          setFocusedCell({ row: rowIndex, col: colName });
        }
      }, 50);
    }
  }, [getCellRef]);

  /**
   * Manejar navegación con teclado
   */
  const handleKeyDown = useCallback((
    e: React.KeyboardEvent<HTMLInputElement>,
    rowIndex: number,
    colName: ColumnName
  ): void => {
    const currentColIndex = columns.indexOf(colName);

    switch (e.key) {
      // F2: Abrir búsqueda de productos (codigo) o historial de precios (precio)
      case 'F2':
        e.preventDefault();
        if (colName === 'codigo' && typeof window.openProductSearch === 'function') {
          window.openProductSearch(rowIndex);
        }
        if (colName === 'precio' && typeof window.openPriceHistory === 'function') {
          window.openPriceHistory(rowIndex);
        }
        break;

      // Flecha derecha: siguiente columna o primera columna de siguiente fila
      case 'ArrowRight':
        e.preventDefault();
        if (currentColIndex < columns.length - 1) {
          // Ir a la siguiente columna en la misma fila
          focusCell(rowIndex, columns[currentColIndex + 1]);
        } else if (rowIndex < rows.length - 1) {
          // Última columna: ir a la primera columna de la siguiente fila
          focusCell(rowIndex + 1, columns[0]);
        }
        break;

      // Flecha izquierda: columna anterior o última columna de fila anterior
      case 'ArrowLeft':
        e.preventDefault();
        if (currentColIndex > 0) {
          // Ir a la columna anterior en la misma fila
          focusCell(rowIndex, columns[currentColIndex - 1]);
        } else if (rowIndex > 0) {
          // Primera columna: ir a la última columna de la fila anterior
          focusCell(rowIndex - 1, columns[columns.length - 1]);
        }
        break;

      // Flecha abajo: siguiente fila en la misma columna (o agregar nueva fila)
      case 'ArrowDown':
        e.preventDefault();
        if (rowIndex < rows.length - 1) {
          // Ir a la siguiente fila
          focusCell(rowIndex + 1, colName);
        } else {
          // Última fila: agregar nueva fila y enfocar
          addRow();
          setTimeout(() => focusCell(rows.length, colName), 50);
        }
        break;

      // Flecha arriba: fila anterior en la misma columna
      case 'ArrowUp':
        e.preventDefault();
        if (rowIndex > 0) {
          focusCell(rowIndex - 1, colName);
        }
        break;

      // Enter: bajar a la siguiente fila en la misma columna
      case 'Enter':
        // Si se presiona Ctrl+Enter, el handleGlobalKeyDown lo maneja
        // No procesar Enter normal si está presionado Ctrl
        if (e.ctrlKey) {
          return; // Salir temprano, el handler global lo maneja
        }

        e.preventDefault();

        // Si estamos en el campo código y hay un valor, intentar búsqueda exacta
        if (colName === 'codigo' && onExactCodeSearch) {
          const codigoValue = (e.target as HTMLInputElement).value.trim();
          if (codigoValue) {
            onExactCodeSearch(rowIndex, codigoValue).then(found => {
              if (!found) {
                // Si no encontró producto, continuar con navegación normal
                if (rowIndex < rows.length - 1) {
                  focusCell(rowIndex + 1, colName);
                } else {
                  addRow();
                  setTimeout(() => focusCell(rows.length, colName), 50);
                }
              }
            });
            return;
          }
        }

        // Navegación normal: ir a la siguiente fila
        if (rowIndex < rows.length - 1) {
          focusCell(rowIndex + 1, colName);
        } else {
          // Última fila: agregar nueva
          addRow();
          setTimeout(() => focusCell(rows.length, colName), 50);
        }
        break;

      // Tab: navegar como con flechas horizontales
      case 'Tab':
        e.preventDefault();
        if (e.shiftKey) {
          // Shift+Tab: ir hacia atrás
          if (currentColIndex > 0) {
            focusCell(rowIndex, columns[currentColIndex - 1]);
          } else if (rowIndex > 0) {
            focusCell(rowIndex - 1, columns[columns.length - 1]);
          }
        } else {
          // Tab: ir hacia adelante
          if (currentColIndex < columns.length - 1) {
            focusCell(rowIndex, columns[currentColIndex + 1]);
          } else if (rowIndex < rows.length - 1) {
            focusCell(rowIndex + 1, columns[0]);
          } else {
            // Última celda: agregar nueva fila
            addRow();
            setTimeout(() => focusCell(rows.length, columns[0]), 50);
          }
        }
        break;

      // Ctrl+Delete: eliminar fila actual
      case 'Delete':
        if (e.ctrlKey && rows.length > 1) {
          e.preventDefault();
          deleteRow(rowIndex);
          // Enfocar la fila anterior o la siguiente
          const nextRow = rowIndex > 0 ? rowIndex - 1 : 0;
          setTimeout(() => focusCell(nextRow, colName), 10);
        }
        break;

      default:
        // No hacer nada para otras teclas
        break;
    }
  }, [columns, rows.length, focusCell, addRow, deleteRow, onExactCodeSearch]);

  /**
   * Handler global para Ctrl+Enter (agregar nueva fila desde cualquier lugar)
   */
  const handleGlobalKeyDown = useCallback((e: KeyboardEvent): void => {
    if (e.ctrlKey && e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation(); // Detener propagación para que no llegue a los handlers de los inputs
      addRow();
      setTimeout(() => focusCell(rows.length, 'codigo'), 50);
    }
  }, [addRow, rows.length, focusCell]);

  /**
   * Auto-enfocar la primera celda al montar el componente
   */
  useEffect(() => {
    const timer = setTimeout(() => focusCell(0, 'codigo'), 100);
    return () => clearTimeout(timer);
  }, []); // Solo ejecutar al montar

  /**
   * Agregar listener global para Ctrl+Enter
   */
  useEffect(() => {
    const tableContainer = tableRef.current;
    if (tableContainer) {
      tableContainer.addEventListener('keydown', handleGlobalKeyDown);
      return () => {
        tableContainer.removeEventListener('keydown', handleGlobalKeyDown);
      };
    }
  }, [handleGlobalKeyDown]);

  /**
   * Función helper para enfocar la primera celda (útil después de limpiar tabla)
   */
  const focusFirstCell = useCallback((): void => {
    setTimeout(() => focusCell(0, 'codigo'), 100);
  }, [focusCell]);

  return {
    // Estado
    focusedCell,
    setFocusedCell,
    tableRef,

    // Funciones
    getCellRef,
    focusCell,
    handleKeyDown,
    focusFirstCell,

    // Constantes
    columns
  };
};

export default useTableNavigation;

