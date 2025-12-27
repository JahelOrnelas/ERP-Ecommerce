import { useState, useEffect, useRef, useCallback } from 'react';

const useTicketsConceptNavigation = ({
  rows = [],
  addRow,
  deleteRow,
  onExactCodeSearch
}) => {
  const [focusedCell, setFocusedCell] = useState({ row: 0, col: 'codigo' });
  const cellRefs = useRef({});
  const tableRef = useRef(null);

  // Definir columnas para navegación
  const columns = ['codigo', 'descripcion', 'cantidad', 'precio'];

  // Función para obtener referencia de celda
  const getCellRef = useCallback((rowIndex, colName) => {
    const key = `${rowIndex}-${colName}`;
    if (!cellRefs.current[key]) {
      cellRefs.current[key] = { current: null };
    }
    return cellRefs.current[key];
  }, []);

  // Función para enfocar celda
  const focusCell = useCallback((rowIndex, colName) => {
    const cellRef = getCellRef(rowIndex, colName);
    if (cellRef.current) {
      cellRef.current.focus();
      setFocusedCell({ row: rowIndex, col: colName });
    }
  }, [getCellRef]);

  // Navegación con teclado
  const handleKeyDown = useCallback((e, rowIndex, colName) => {
    const currentColIndex = columns.indexOf(colName);

    switch (e.key) {
      case 'ArrowRight':
        e.preventDefault();
        if (currentColIndex < columns.length - 1) {
          focusCell(rowIndex, columns[currentColIndex + 1]);
        } else if (rowIndex < rows.length - 1) {
          focusCell(rowIndex + 1, columns[0]);
        }
        break;

      case 'ArrowLeft':
        e.preventDefault();
        if (currentColIndex > 0) {
          focusCell(rowIndex, columns[currentColIndex - 1]);
        } else if (rowIndex > 0) {
          focusCell(rowIndex - 1, columns[columns.length - 1]);
        }
        break;

      case 'ArrowDown':
        e.preventDefault();
        if (rowIndex < rows.length - 1) {
          focusCell(rowIndex + 1, colName);
        } else {
          addRow();
          setTimeout(() => focusCell(rows.length, colName), 50);
        }
        break;

      case 'ArrowUp':
        e.preventDefault();
        if (rowIndex > 0) {
          focusCell(rowIndex - 1, colName);
        }
        break;

      case 'Enter':
        e.preventDefault();

        // Si estamos en el campo de código, intentar búsqueda automática primero
        if (colName === 'codigo') {
          const codigoValue = e.target.value.trim();
          if (codigoValue) {
            // Intentar búsqueda por código exacto
            const found = onExactCodeSearch?.(rowIndex, codigoValue);
            if (!found) {
              // Si no se encontró producto, continuar con navegación normal
              if (rowIndex < rows.length - 1) {
                focusCell(rowIndex + 1, colName);
              } else {
                addRow();
                setTimeout(() => focusCell(rows.length, colName), 50);
              }
            }
            // Si se encontró producto, onExactCodeSearch ya manejó la navegación
            return;
          }
        }

        // Navegación normal para otros campos o cuando no hay código
        if (rowIndex < rows.length - 1) {
          focusCell(rowIndex + 1, colName);
        } else {
          addRow();
          setTimeout(() => focusCell(rows.length, colName), 50);
        }
        break;

      case 'Tab':
        e.preventDefault();
        if (e.shiftKey) {
          if (currentColIndex > 0) {
            focusCell(rowIndex, columns[currentColIndex - 1]);
          } else if (rowIndex > 0) {
            focusCell(rowIndex - 1, columns[columns.length - 1]);
          }
        } else {
          if (currentColIndex < columns.length - 1) {
            focusCell(rowIndex, columns[currentColIndex + 1]);
          } else if (rowIndex < rows.length - 1) {
            focusCell(rowIndex + 1, columns[0]);
          } else {
            addRow();
            setTimeout(() => focusCell(rows.length, columns[0]), 50);
          }
        }
        break;

      case 'Delete':
        if (e.ctrlKey && rows.length > 1) {
          e.preventDefault();
          deleteRow(rowIndex);
          const nextRow = rowIndex > 0 ? rowIndex - 1 : 0;
          setTimeout(() => focusCell(nextRow, colName), 10);
        }
        break;

      default:
        break;
    }
  }, [columns, rows.length, focusCell, addRow, deleteRow, onExactCodeSearch]);

  // Handler global para atajos de teclado (Ctrl+Enter)
  const handleGlobalKeyDown = useCallback((e) => {
    if (e.ctrlKey && e.key === 'Enter') {
      e.preventDefault();
      addRow();
      setTimeout(() => focusCell(rows.length, 'codigo'), 50);
    }
  }, [addRow, rows.length, focusCell]);

  // Auto-enfocar la primera celda solo al montar el componente inicialmente
  const isInitialMount = useRef(true);
  useEffect(() => {
    if (isInitialMount.current && rows.length > 0) {
      setTimeout(() => focusCell(0, 'codigo'), 100);
      isInitialMount.current = false;
    }
  }, []); // Solo ejecutar una vez al montar

  // Agregar listener global para atajos
  useEffect(() => {
    const tableContainer = tableRef.current;
    if (tableContainer) {
      tableContainer.addEventListener('keydown', handleGlobalKeyDown);
      return () => {
        tableContainer.removeEventListener('keydown', handleGlobalKeyDown);
      };
    }
  }, [handleGlobalKeyDown]);

  // Función para enfocar automáticamente después de limpiar tabla
  const focusFirstCell = useCallback(() => {
    setTimeout(() => {
      const firstInput = document.querySelector('input[data-codigo-input="true"]');
      if (firstInput) {
        firstInput.focus();
      }
    }, 100);
  }, []);

  return {
    // Estado
    focusedCell,
    setFocusedCell,
    tableRef,

    // Funciones de navegación
    getCellRef,
    focusCell,
    handleKeyDown,
    focusFirstCell,

    // Constantes
    columns
  };
};

export default useTicketsConceptNavigation;
