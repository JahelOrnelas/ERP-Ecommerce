import { useState, useRef, useCallback } from 'react';

const useTicketsConceptProductSearch = ({
  products = [],
  onSelectProduct,
  canAddProduct,
  rows = [],
  setRows,
  calculateRowTotals,
  focusCell,
  addRowForAutoComplete,
  operationType = 'sale',
  canSellWithoutStock = false
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [activeCell, setActiveCell] = useState({ row: -1, col: '' });
  const [selectedModalIndex, setSelectedModalIndex] = useState(0);
  const [searchingExactCode, setSearchingExactCode] = useState(false);
  const searchInputRef = useRef(null);

  // Buscar productos (usar data real pasada por props)
  const searchProducts = useCallback((query) => {
    if (!query || query.length < 1) {
      setSearchResults([]);
      return;
    }

    const filtered = products.filter(p =>
      (p.name || '').toLowerCase().includes(query.toLowerCase()) ||
      (p.sku || '').toLowerCase().includes(query.toLowerCase()) ||
      (p.barcode || '').toLowerCase().includes(query.toLowerCase())
    );
    setSearchResults(filtered.slice(0, 10));
  }, [products]);

  // Seleccionar producto
  const selectProduct = useCallback((rowIndex, product) => {
    if (rowIndex < 0 || rowIndex >= rows.length) {
      return { consolidated: false };
    }

    // Validar si se puede añadir el producto
    if (!canAddProduct(product)) {
      return { consolidated: false };
    }

    const availableStock = product.stock || 0;

    // Buscar si el producto ya existe en la tabla (en cualquier fila)
    const existingRowIndex = rows.findIndex(row =>
      row.codigo === product.sku && row.descripcion === product.name
    );

    if (existingRowIndex !== -1) {
      // El producto ya existe, sumar cantidad a la fila existente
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
        // Incluir información de impuestos del producto
        hasTax: product.hasTax === true || product.hasTax === 'true',
        ivaRate: product.ivaRate !== undefined && product.ivaRate !== null
          ? (typeof product.ivaRate === 'string' ? parseFloat(product.ivaRate) : product.ivaRate)
          : (existingRow.ivaRate !== undefined && existingRow.ivaRate !== null
            ? (typeof existingRow.ivaRate === 'string' ? parseFloat(existingRow.ivaRate) : existingRow.ivaRate)
            : 0),
        iepsRate: product.iepsRate !== undefined && product.iepsRate !== null
          ? (typeof product.iepsRate === 'string' ? parseFloat(product.iepsRate) : product.iepsRate)
          : (existingRow.iepsRate !== undefined && existingRow.iepsRate !== null
            ? (typeof existingRow.iepsRate === 'string' ? parseFloat(existingRow.iepsRate) : existingRow.iepsRate)
            : 0)
      });

      setRows(newRows);

      // Enfocar la celda de cantidad del producto existente
      setTimeout(() => {
        focusCell(existingRowIndex, 'cantidad');
      }, 100);

      setShowDropdown(false);
      setSearchQuery('');
      setActiveCell({ row: -1, col: '' });

      return { consolidated: true, existingRowIndex };
    } else {
      // El producto no existe, agregar en la fila actual
      const newRows = [...rows];
      const currentQuantity = parseFloat(newRows[rowIndex].cantidad) || 1;

      // Validar cantidad inicial si es modo venta
      let finalQuantity = currentQuantity;
      if (operationType === 'sale' && !canSellWithoutStock && currentQuantity > availableStock) {
        finalQuantity = Math.max(1, availableStock);

        if (window.uiAlert?.warning) {
          const stockTotal = product.stockTotal || 0;
          const stockApartados = product.stockApartados || 0;

          if (stockTotal > 0 && stockApartados > 0) {
            window.uiAlert.warning(
              'Cantidad ajustada',
              `La cantidad se ajustó a ${finalQuantity} unidades de ${product.name}. Stock disponible: ${availableStock} (${stockTotal} total - ${stockApartados} apartados)`
            );
          } else {
            window.uiAlert.warning(
              'Cantidad ajustada',
              `La cantidad se ajustó a ${finalQuantity} unidades de ${product.name}. Stock disponible: ${availableStock}`
            );
          }
        }
      }

      // DEBUG: Ver qué datos tiene el producto
      console.log('🔍 [DEBUG] selectProduct - Producto recibido:', {
        id: product.id,
        sku: product.sku,
        name: product.name,
        hasTax: product.hasTax,
        hasTaxType: typeof product.hasTax,
        ivaRate: product.ivaRate,
        ivaRateType: typeof product.ivaRate,
        iepsRate: product.iepsRate,
        iepsRateType: typeof product.iepsRate
      });

      const rowData = {
        ...newRows[rowIndex],
        productId: product.id,
        productIdTemporal: product.idTemporal || null,
        codigo: product.sku || '',
        descripcion: product.name || '',
        precio: String(product.price || ''),
        priceId: product.prices?.[0]?.id || null,
        cantidad: String(finalQuantity),
        // Incluir información de impuestos del producto
        hasTax: product.hasTax === true || product.hasTax === 'true',
        ivaRate: product.ivaRate !== undefined && product.ivaRate !== null
          ? (typeof product.ivaRate === 'string' ? parseFloat(product.ivaRate) : product.ivaRate)
          : 0,
        iepsRate: product.iepsRate !== undefined && product.iepsRate !== null
          ? (typeof product.iepsRate === 'string' ? parseFloat(product.iepsRate) : product.iepsRate)
          : 0
      };

      console.log('🔍 [DEBUG] selectProduct - rowData antes de calculateRowTotals:', rowData);

      newRows[rowIndex] = calculateRowTotals(rowData);

      setRows(newRows);

      setTimeout(() => {
        focusCell(rowIndex, 'codigo');
      }, 150);

      setShowDropdown(false);
      setSearchQuery('');
      setActiveCell({ row: -1, col: '' });

      return { consolidated: false, newRowIndex: rowIndex };
    }
  }, [rows, canAddProduct, setRows, calculateRowTotals, focusCell]);

  // Función para buscar producto por código exacto y autocompletar
  const handleExactCodeSearch = useCallback((rowIndex, codigo) => {
    if (!codigo || codigo.trim() === '' || !products || products.length === 0) {
      return false;
    }

    setSearchingExactCode(true);

    // Buscar en los productos ya cargados localmente
    const codigoTrimmed = codigo.trim().toLowerCase();
    const productoEncontrado = products.find(product => {
      const sku = (product.sku || '').toLowerCase();
      const codigo = (product.codigo || '').toLowerCase();
      const clave = (product.clave || '').toLowerCase();
      const barcode = (product.barcode || '').toLowerCase();

      return sku === codigoTrimmed || codigo === codigoTrimmed || clave === codigoTrimmed || barcode === codigoTrimmed;
    });

    setTimeout(() => {
      if (productoEncontrado) {
        // Validar si se puede añadir el producto
        if (!canAddProduct(productoEncontrado)) {
          setSearchingExactCode(false);
          return false;
        }
        // Seleccionar el producto automáticamente
        const result = selectProduct(rowIndex, productoEncontrado);

        if (result.consolidated) {
          // El producto se consolidó en una fila existente, limpiar la fila actual
          // Si la consolidación es en la misma fila, no limpiar
          if (result.existingRowIndex !== rowIndex) {
            setTimeout(() => {
              setRows(prevRows => {
                const newRows = [...prevRows];
                newRows[rowIndex] = {
                  id: `row-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                  productId: null,
                  productIdTemporal: null,
                  codigo: '',
                  descripcion: '',
                  cantidad: '1',
                  precio: '',
                  subtotal: 0,
                  total: 0
                };
                return newRows;
              });

              // No agregar nueva fila, mantener focus en la fila actual
              setTimeout(() => {
                focusCell(rowIndex, 'codigo');
              }, 50);
            }, 150);
          }
        } else {
          // El producto se agregó en la fila actual, agregar nueva fila
          setTimeout(() => {
            addRowForAutoComplete();
            // Enfocar la nueva fila que se acaba de crear (la última fila)
            setTimeout(() => {
              // Usar el índice de la fila actual + 1, que será la nueva fila
              const newRowIndex = rowIndex + 1;
              focusCell(newRowIndex, 'codigo');
            }, 300); // Delay más largo para asegurar que se ejecute después de otros efectos
          }, 100);
        }

        setSearchingExactCode(false);
        return true; // Producto encontrado y procesado
      } else {
        setSearchingExactCode(false);
        return false; // No se encontró producto
      }
    }, 50); // Pequeño delay para mostrar el spinner

    return !!productoEncontrado;
  }, [products, canAddProduct, selectProduct, setRows, focusCell, addRowForAutoComplete]);

  // Abrir búsqueda de productos
  const openProductSearch = useCallback((rowIndex) => {
    setActiveCell({ row: rowIndex, col: 'codigo' });
    setShowDropdown(true);
    setSearchQuery('');
    setSelectedModalIndex(0);
    setTimeout(() => {
      searchInputRef.current?.focus();
    }, 100);
  }, []);

  // Función auxiliar para seleccionar producto desde clic
  const handleProductClick = useCallback((product) => {
    const currentRow = activeCell.row;
    if (currentRow >= 0 && currentRow < rows.length) {
      selectProduct(currentRow, product);
    }
  }, [activeCell.row, rows.length, selectProduct]);

  // Manejar búsqueda
  const handleSearch = useCallback((e) => {
    const query = e.target.value;
    setSearchQuery(query);
    searchProducts(query);
    setSelectedModalIndex(0);
  }, [searchProducts]);

  // Navegación con teclado en modal de productos
  const handleProductSearchKeyDown = useCallback((e) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedModalIndex(prev =>
          prev < searchResults.length - 1 ? prev + 1 : prev
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedModalIndex(prev => prev > 0 ? prev - 1 : 0);
        break;
      case 'Enter':
        e.preventDefault();
        if (searchResults[selectedModalIndex]) {
          handleProductClick(searchResults[selectedModalIndex]);
        }
        break;
      case 'Escape':
        e.preventDefault();
        setShowDropdown(false);
        focusCell(activeCell.row, activeCell.col);
        break;
      default:
        break;
    }
  }, [searchResults, selectedModalIndex, handleProductClick, focusCell, activeCell]);

  return {
    // Estado de búsqueda
    searchQuery,
    setSearchQuery,
    searchResults,
    showDropdown,
    setShowDropdown,
    activeCell,
    setActiveCell,
    selectedModalIndex,
    setSelectedModalIndex,
    searchingExactCode,
    searchInputRef,

    // Funciones
    searchProducts,
    selectProduct,
    handleExactCodeSearch,
    openProductSearch,
    handleProductClick,
    handleSearch,
    handleProductSearchKeyDown
  };
};

export default useTicketsConceptProductSearch;
