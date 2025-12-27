import { useState, useRef, useCallback, useEffect } from 'react';
import type { Product, TicketRow, ConsolidationResult, OperationType } from '../types';

interface UseTicketsConceptProductSearchProps {
  products: Product[];
  onSelectProduct?: (product: Product) => void;
  canAddProduct: (product: Product, showAlert?: boolean) => boolean;
  rows: TicketRow[];
  setRows: React.Dispatch<React.SetStateAction<TicketRow[]>>;
  calculateRowTotals: (row: TicketRow) => TicketRow;
  focusCell: (rowIndex: number, colName: any) => void;
  addRowForAutoComplete: () => void;
  operationType?: OperationType;
  canSellWithoutStock?: boolean;
}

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
}: UseTicketsConceptProductSearchProps) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [activeCell, setActiveCell] = useState<{ row: number; col: string }>({ row: -1, col: '' });
  const [selectedModalIndex, setSelectedModalIndex] = useState(0);
  const [searchingExactCode, setSearchingExactCode] = useState(false);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Estado para autocompletado inline
  const [inlineSearchQuery, setInlineSearchQuery] = useState('');
  const [inlineSearchResults, setInlineSearchResults] = useState<Product[]>([]);
  const [showInlineDropdown, setShowInlineDropdown] = useState(false);
  const [inlineActiveRow, setInlineActiveRow] = useState(-1);
  const [selectedInlineIndex, setSelectedInlineIndex] = useState(0);
  const inlineSearchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Buscar productos en el backend (con búsqueda avanzada similarity)
  const searchProducts = useCallback(async (query: string): Promise<void> => {
    if (!query || query.length < 1) {
      setSearchResults([]);
      return;
    }

    const queryTrimmed = query.trim();
    if (queryTrimmed.length < 1) {
      setSearchResults([]);
      return;
    }

    try {
      setLoadingSearch(true);
      const response = await fetch(`/api/products?search=${encodeURIComponent(queryTrimmed)}&limit=10`);

      if (!response.ok) {
        throw new Error('Error al buscar productos');
      }

      const data = await response.json();
      setSearchResults(data.products || []);
    } catch (error) {
      console.error('Error searching products:', error);
      setSearchResults([]);
    } finally {
      setLoadingSearch(false);
    }
  }, []);

  // Seleccionar producto
  const selectProduct = useCallback((rowIndex: number, product: Product): ConsolidationResult => {

    if (rowIndex < 0 || rowIndex >= rows.length) {
      return { consolidated: false };
    }

    // Validar si se puede añadir el producto (sin alert para evitar interrupciones)
    const canAdd = canAddProduct(product, false);

    if (!canAdd) {
      return { consolidated: false };
    }

    const availableStock = product.stock || 0;

    // Buscar si el producto ya existe en la tabla (en cualquier fila)
    const existingRowIndex = rows.findIndex(row =>
      row.productId === product.id || (row.codigo === product.sku && row.descripcion === product.name)
    );

    if (existingRowIndex !== -1) {
      // El producto ya existe, sumar cantidad a la fila existente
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
        cantidad: String(newQuantity), // Sincronizar cantidad
        kilos: String(newQuantity),
        // Copiar información de impuestos del producto
        hasTax: product.hasTax === true,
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

      // Enfocar la celda de kilos del producto existente
      setTimeout(() => {
        focusCell(existingRowIndex, 'kilos');
      }, 100);

      setShowDropdown(false);
      setSearchQuery('');
      setActiveCell({ row: -1, col: '' });

      return { consolidated: true, existingRowIndex };
    } else {
      // El producto no existe, agregar en la fila actual
      const newRows = [...rows];
      const currentQuantity = parseFloat(newRows[rowIndex].kilos) || 1;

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

      // Copiar información de impuestos del producto correctamente
      const hasTax = product.hasTax === true;
      const ivaRate = product.ivaRate !== undefined && product.ivaRate !== null
        ? (typeof product.ivaRate === 'string' ? parseFloat(product.ivaRate) : Number(product.ivaRate))
        : 0;
      const iepsRate = product.iepsRate !== undefined && product.iepsRate !== null
        ? (typeof product.iepsRate === 'string' ? parseFloat(product.iepsRate) : Number(product.iepsRate))
        : 0;

      const updatedRow = {
        ...newRows[rowIndex],
        productId: product.id,
        productIdTemporal: product.idTemporal || null,
        codigo: product.sku || product.name || '',
        descripcion: product.name || '',
        precio: String(product.price || 0),
        priceId: product.prices?.[0]?.id || null,
        cantidad: String(finalQuantity),
        kilos: String(finalQuantity),
        hasTax,
        ivaRate,
        iepsRate
      };

      const calculatedRow = calculateRowTotals(updatedRow);
      newRows[rowIndex] = calculatedRow;

      // Usar función de actualización para asegurar que React detecte el cambio
      setRows(prevRows => {
        const updatedRows = [...prevRows];
        updatedRows[rowIndex] = calculatedRow;
        return updatedRows;
      });

      setTimeout(() => {
        focusCell(rowIndex, 'codigo');
      }, 150);

      setShowDropdown(false);
      setSearchQuery('');
      setActiveCell({ row: -1, col: '' });

      return { consolidated: false, newRowIndex: rowIndex };
    }
  }, [rows, canAddProduct, setRows, calculateRowTotals, focusCell, operationType, canSellWithoutStock]);

  // Función para buscar producto por código exacto y autocompletar
  const handleExactCodeSearch = useCallback(async (rowIndex: number, codigo: string): Promise<boolean> => {
    if (!codigo || codigo.trim() === '') {
      return false;
    }

    setSearchingExactCode(true);

    try {
      // Buscar en el backend por código exacto
      const codigoTrimmed = codigo.trim();
      const response = await fetch(`/api/products?search=${encodeURIComponent(codigoTrimmed)}&limit=10`);

      if (!response.ok) {
        throw new Error('Error al buscar producto');
      }

      const data = await response.json();
      const productsFound = data.products || [];

      // Buscar coincidencia exacta en SKU o nombre
      let productoEncontrado: Product | null = null;

      if (productsFound.length > 0) {
        // Primero buscar coincidencia exacta en SKU, código de barras o nombre
        productoEncontrado = productsFound.find((p: Product) =>
          p.sku?.toLowerCase() === codigoTrimmed.toLowerCase() ||
          p.barcode?.toLowerCase() === codigoTrimmed.toLowerCase() ||
          p.name?.toLowerCase() === codigoTrimmed.toLowerCase()
        );

        // Si no hay coincidencia exacta, tomar el primer resultado
        if (!productoEncontrado) {
          productoEncontrado = productsFound[0];
        }
      }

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
                  priceId: null,
                  kilos: '0',
                  subtotal: 0,
                  impuesto: 0,
                  total: 0
                };
                return newRows;
              });

              setTimeout(() => {
                focusCell(rowIndex, 'codigo');
              }, 50);
            }, 150);
          }
        } else {
          // El producto se agregó en la fila actual, agregar nueva fila
          setTimeout(() => {
            addRowForAutoComplete();
            setTimeout(() => {
              const newRowIndex = rowIndex + 1;
              focusCell(newRowIndex, 'codigo');
            }, 300);
          }, 100);
        }

        setSearchingExactCode(false);
        return true;
      } else {
        setSearchingExactCode(false);
        return false;
      }
    } catch (error) {
      console.error('Error searching product by code:', error);
      setSearchingExactCode(false);
      return false;
    }
  }, [canAddProduct, selectProduct, setRows, focusCell, addRowForAutoComplete]);

  // Abrir búsqueda de productos
  const openProductSearch = useCallback((rowIndex: number): void => {
    setActiveCell({ row: rowIndex, col: 'codigo' });
    setShowDropdown(true);
    setSearchQuery('');
    setSelectedModalIndex(0);
    setTimeout(() => {
      searchInputRef.current?.focus();
    }, 100);
  }, []);

  // Función auxiliar para seleccionar producto desde clic
  const handleProductClick = useCallback((product: Product): void => {
    const currentRow = activeCell.row;
    if (currentRow >= 0 && currentRow < rows.length) {
      selectProduct(currentRow, product);
    }
  }, [activeCell.row, rows.length, selectProduct]);

  // Manejar búsqueda con debouncing
  const handleSearch = useCallback((e: React.ChangeEvent<HTMLInputElement>): void => {
    const query = e.target.value;
    setSearchQuery(query);
    setSelectedModalIndex(0);

    // Limpiar timeout anterior
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    // Aplicar debouncing
    searchTimeoutRef.current = setTimeout(() => {
      searchProducts(query);
    }, 300);
  }, [searchProducts]);

  // Navegación con teclado en modal de productos
  const handleProductSearchKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>): void => {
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

  // Búsqueda inline para autocompletado (mínimo 3 caracteres)
  const handleInlineSearch = useCallback((query: string, rowIndex: number): void => {
    setInlineSearchQuery(query);
    setInlineActiveRow(rowIndex);

    if (!query || query.length < 3) {
      setInlineSearchResults([]);
      setShowInlineDropdown(false);
      return;
    }

    const queryTrimmed = query.trim();
    if (queryTrimmed.length < 3) {
      setInlineSearchResults([]);
      setShowInlineDropdown(false);
      return;
    }

    // Limpiar timeout anterior
    if (inlineSearchTimeoutRef.current) {
      clearTimeout(inlineSearchTimeoutRef.current);
    }

    // Aplicar debouncing para búsqueda inline
    inlineSearchTimeoutRef.current = setTimeout(async () => {
      try {
        const response = await fetch(`/api/products?search=${encodeURIComponent(queryTrimmed)}&limit=10`);

        if (!response.ok) {
          throw new Error('Error al buscar productos');
        }

        const data = await response.json();
        const results = data.products || [];

        setInlineSearchResults(results);
        setShowInlineDropdown(results.length > 0);
        setSelectedInlineIndex(0);
      } catch (error) {
        console.error('Error in inline search:', error);
        setInlineSearchResults([]);
        setShowInlineDropdown(false);
      }
    }, 300);
  }, []);

  // Seleccionar producto desde autocompletado inline
  const handleInlineProductSelect = useCallback((product: Product): void => {
    if (inlineActiveRow >= 0 && inlineActiveRow < rows.length && product) {
      selectProduct(inlineActiveRow, product);
      setShowInlineDropdown(false);
      setInlineSearchQuery('');
      setInlineSearchResults([]);
      setInlineActiveRow(-1);
    }
  }, [inlineActiveRow, rows.length, selectProduct]);

  // Navegación con teclado en dropdown inline
  const handleInlineKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>, rowIndex: number): boolean => {
    // Solo manejar si el dropdown está abierto y es la fila activa
    if (!showInlineDropdown || inlineActiveRow !== rowIndex || inlineSearchResults.length === 0) {
      return false;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        e.stopPropagation();
        setSelectedInlineIndex(prev =>
          prev < inlineSearchResults.length - 1 ? prev + 1 : prev
        );
        return true;
      case 'ArrowUp':
        e.preventDefault();
        e.stopPropagation();
        setSelectedInlineIndex(prev => prev > 0 ? prev - 1 : 0);
        return true;
      case 'Enter':
        e.preventDefault();
        e.stopPropagation();
        if (inlineSearchResults[selectedInlineIndex]) {
          handleInlineProductSelect(inlineSearchResults[selectedInlineIndex]);
        }
        return true;
      case 'Escape':
        e.preventDefault();
        e.stopPropagation();
        setShowInlineDropdown(false);
        setInlineSearchQuery('');
        return true;
      default:
        return false;
    }
  }, [showInlineDropdown, inlineActiveRow, inlineSearchResults, selectedInlineIndex, handleInlineProductSelect]);

  // Cerrar dropdown inline
  const closeInlineDropdown = useCallback((): void => {
    setShowInlineDropdown(false);
    setInlineSearchQuery('');
    setInlineSearchResults([]);
    setInlineActiveRow(-1);
  }, []);

  // Limpiar timeouts al desmontar
  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
      if (inlineSearchTimeoutRef.current) {
        clearTimeout(inlineSearchTimeoutRef.current);
      }
    };
  }, []);

  return {
    // Estado de búsqueda modal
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
    loadingSearch,
    searchInputRef,

    // Estado de búsqueda inline
    inlineSearchQuery,
    inlineSearchResults,
    showInlineDropdown,
    inlineActiveRow,
    selectedInlineIndex,

    // Funciones modal
    searchProducts,
    selectProduct,
    handleExactCodeSearch,
    openProductSearch,
    handleProductClick,
    handleSearch,
    handleProductSearchKeyDown,

    // Funciones inline
    handleInlineSearch,
    handleInlineProductSelect,
    handleInlineKeyDown,
    closeInlineDropdown
  };
};

export default useTicketsConceptProductSearch;

