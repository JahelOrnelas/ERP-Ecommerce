// Componente optimizado - importar desde el archivo optimizado
import TicketsConceptOptimized from './TicketsConceptOptimized';

const TicketsConcept = ({ items = [], onChange, showValidationErrors = false, onAddProduct, clearTable = false, onTableCleared, products = [], operationType = 'sale' }) => {
  const [rows, setRows] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [activeCell, setActiveCell] = useState({ row: -1, col: '' });
  const [focusedCell, setFocusedCell] = useState({ row: 0, col: 'codigo' });
  const [selectedModalIndex, setSelectedModalIndex] = useState(0);
  const [searchingExactCode, setSearchingExactCode] = useState(false);
  const searchInputRef = useRef(null);
  const tableRef = useRef(null);
  const cellRefs = useRef({});
  const isAddingRowRef = useRef(false);
  const onChangeRef = useRef(onChange);

  // Actualizar el ref cuando cambie onChange
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Permisos
  const { hasPermission } = usePermissions();
  const canSellWithoutStock = hasPermission('puntoventa.sell_without_stock');
  const canPurchase = hasPermission('puntoventa.purchase');
  const canEditPrice = hasPermission('puntoventa.edit_price');

  // Función helper para validar si se puede añadir un producto
  const canAddProduct = (product, showAlert = true) => {
    // Si es modo compra, verificar permiso de compra
    if (operationType === 'purchase') {
      if (!canPurchase) {
        if (showAlert && window.uiAlert?.warning) {
          window.uiAlert.warning('Sin permisos', 'No tienes permiso para realizar compras.');
        }
        return false;
      }
      // En modo compra, siempre permitir añadir productos (sin validar stock)
      return true;
    }

    // Si es modo venta, validar existencia según permisos
    if (operationType === 'sale') {
      const availableStock = product.stock || 0;
      const stockTotal = product.stockTotal || 0;
      const stockApartados = product.stockApartados || 0;

      if (availableStock === 0 && !canSellWithoutStock) {
        if (showAlert && window.uiAlert?.warning) {
          if (stockTotal > 0 && stockApartados > 0) {
            window.uiAlert.warning(
              'Producto apartado',
              `${product.name} tiene ${stockApartados} unidades apartadas de ${stockTotal} total. Stock disponible: ${availableStock}`
            );
          } else {
            window.uiAlert.warning('Sin existencia', 'Este producto no tiene stock disponible.');
          }
        }
        return false;
      }
      return true;
    }

    return true;
  };

  // Definir columnas para navegación (simplificadas para POS)
  const columns = ['codigo', 'descripcion', 'cantidad', 'precio'];

  // Stock restante considerando otras filas del ticket del mismo producto
  const getRemainingAvailableForRow = (productId, rowIndex) => {
    const product = products.find(p => p.id === productId);
    const availableStock = product?.stock || 0;
    // Cantidad ya usada en otras filas del mismo producto (excluyendo la fila actual)
    const usedInOtherRows = rows.reduce((sum, row, idx) => {
      if (idx === rowIndex) return sum;
      if (row.productId === productId) {
        const qty = parseFloat(row.cantidad) || 0;
        return sum + qty;
      }
      return sum;
    }, 0);
    return Math.max(0, availableStock - usedInOtherRows);
  };

  // Función para obtener referencia de celda
  const getCellRef = (rowIndex, colName) => {
    const key = `${rowIndex}-${colName}`;
    if (!cellRefs.current[key]) {
      cellRefs.current[key] = { current: null };
    }
    return cellRefs.current[key];
  };

  // Función para enfocar celda
  const focusCell = (rowIndex, colName) => {
    const cellRef = getCellRef(rowIndex, colName);
    if (cellRef.current) {
      cellRef.current.focus();
      setFocusedCell({ row: rowIndex, col: colName });
    }
  };

  // Función para buscar producto por código exacto y autocompletar (usando productos locales)
  const handleExactCodeSearch = (rowIndex, codigo) => {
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

      return sku === codigoTrimmed || codigo === codigoTrimmed || clave === codigoTrimmed;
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
          // Usar setTimeout para evitar conflicto con el setRows de selectProduct
          setTimeout(() => {
            setRows(prevRows => {
              const newRows = [...prevRows];
              newRows[rowIndex] = createEmptyRow();
              return newRows;
            });

            // No agregar nueva fila, mantener focus en la fila actual
            setTimeout(() => {
              focusCell(rowIndex, 'codigo');
            }, 50);
          }, 150);
        } else {
          // El producto se agregó en la fila actual, agregar nueva fila
          setTimeout(() => {
            addRowForAutoComplete();
            setTimeout(() => {
              focusCell(rowIndex + 1, 'codigo');
            }, 50);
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
  };

  // Navegación con teclado
  const handleKeyDown = (e, rowIndex, colName) => {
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
          setTimeout(() => focusCell(rowIndex + 1, colName), 50);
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
            // Intentar búsqueda por código exacto (ahora es síncrono)
            const found = handleExactCodeSearch(rowIndex, codigoValue);
            if (!found) {
              // Si no se encontró producto, continuar con navegación normal
              if (rowIndex < rows.length - 1) {
                focusCell(rowIndex + 1, colName);
              } else {
                addRow();
                setTimeout(() => focusCell(rowIndex + 1, colName), 50);
              }
            }
            // Si se encontró producto, handleExactCodeSearch ya manejó la navegación
            return;
          }
        }

        // Navegación normal para otros campos o cuando no hay código
        if (rowIndex < rows.length - 1) {
          focusCell(rowIndex + 1, colName);
        } else {
          addRow();
          setTimeout(() => focusCell(rowIndex + 1, colName), 50);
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
            setTimeout(() => focusCell(rowIndex + 1, columns[0]), 50);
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
    }
  };

  // Auto-enfocar la primera celda al montar el componente
  useEffect(() => {
    if (rows.length > 0) {
      setTimeout(() => focusCell(0, 'codigo'), 100);
    }
  }, []);

  // Handler global para atajos de teclado (Ctrl+Enter)
  const handleGlobalKeyDown = (e) => {
    if (e.ctrlKey && e.key === 'Enter') {
      e.preventDefault();
      addRow();
      setTimeout(() => focusCell(rows.length, 'codigo'), 50);
    }
  };

  // Agregar listener global para atajos
  useEffect(() => {
    const tableContainer = tableRef.current;
    if (tableContainer) {
      tableContainer.addEventListener('keydown', handleGlobalKeyDown);
      return () => {
        tableContainer.removeEventListener('keydown', handleGlobalKeyDown);
      };
    }
  }, [rows.length]);

  // Crear fila vacía
  const createEmptyRow = () => ({
    id: `row-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    productId: null,
    productIdTemporal: null,
    codigo: '',
    descripcion: '',
    cantidad: '1',
    precio: '',
    subtotal: 0,
    total: 0,
    // Información de impuestos (por defecto sin impuestos para conceptos libres)
    hasTax: false,
    ivaRate: 0,
    iepsRate: 0
  });

  // Efecto para limpiar la tabla cuando se solicite
  useEffect(() => {
    if (clearTable) {
      setRows([createEmptyRow()]);
      setFocusedCell({ row: 0, col: 'codigo' });
      // Enfocar el primer input después de limpiar
      setTimeout(() => {
        const firstInput = document.querySelector('input[data-codigo-input="true"]');
        if (firstInput) {
          firstInput.focus();
        }
      }, 100);
      // Notificar que la tabla fue limpiada
      if (onTableCleared) {
        onTableCleared();
      }
    }
  }, [clearTable, onTableCleared]);

  // Ref para evitar bucle infinito en sincronización
  const isUpdatingFromItems = useRef(false);
  const lastItemsLength = useRef(-1);
  const isInitialMount = useRef(true);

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

        const mappedRows = items.map((item, index) => ({
          id: item.id || `item-${index}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          productId: item.productId || null,
          productIdTemporal: item.productIdTemporal || null,
          codigo: item.sku || '',
          descripcion: item.name || '',
          cantidad: String(item.quantity || '1'),
          precio: String(item.unitPrice || ''),
          subtotal: item.subtotal || 0,
          total: item.subtotal || 0
        }));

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
  }, [items]); // Se ejecuta cuando cambien los items

  // Buscar productos (usar data real pasada por props)
  const searchProducts = (query) => {
    if (!query || query.length < 1) {
      setSearchResults([]);
      return;
    }

    const filtered = products.filter(p =>
      (p.name || '').toLowerCase().includes(query.toLowerCase()) ||
      (p.sku || '').toLowerCase().includes(query.toLowerCase())
    );
    setSearchResults(filtered.slice(0, 10));
  };

  // Calcular totales de una fila
  const calculateRowTotals = (row) => {
    const cantidad = parseFloat(row.cantidad) || 0;
    const precio = parseFloat(row.precio) || 0;
    const total = cantidad * precio;

    return {
      ...row,
      subtotal: total.toFixed(2),
      total: total.toFixed(2)
    };
  };

  // Actualizar fila
  const updateRow = (rowIndex, field, value) => {
    setRows(prevRows => {
      const newRows = [...prevRows];
      const shouldClearProduct = field === 'codigo' || field === 'descripcion';
      const currentRow = newRows[rowIndex];

      // Validar cantidad si es modo venta y el campo es cantidad
      if (field === 'cantidad' && operationType === 'sale' && currentRow.productId) {
        const product = products.find(p => p.id === currentRow.productId);
        if (product) {
          const requestedQuantity = parseFloat(value) || 0;
          const remainingAvailable = getRemainingAvailableForRow(product.id, rowIndex);

          // Solo validar si no tiene permiso para vender sin stock y la cantidad es mayor a la disponible
          if (requestedQuantity > remainingAvailable && !canSellWithoutStock && remainingAvailable >= 0) {

            // Solo mostrar alerta si la cantidad actual es diferente a la que se está intentando poner
            const currentQuantity = parseFloat(currentRow.cantidad) || 0;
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
            value = String(Math.max(0, remainingAvailable));
          }
        }
      }

      newRows[rowIndex] = calculateRowTotals({
        ...currentRow,
        [field]: value,
        ...(shouldClearProduct ? { productId: null, productIdTemporal: null } : {})
      });
      return newRows;
    });
  };

  // Seleccionar producto
  const selectProduct = (rowIndex, product) => {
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
        cantidad: String(newQuantity)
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

      newRows[rowIndex] = calculateRowTotals({
        ...newRows[rowIndex],
        productId: product.id,
        productIdTemporal: product.idTemporal || null,
        codigo: product.sku || '',
        descripcion: product.name || '',
        precio: String(product.price || ''),
        cantidad: String(finalQuantity)
      });

      setRows(newRows);

      setTimeout(() => {
        focusCell(rowIndex, 'codigo');
      }, 150);

      setShowDropdown(false);
      setSearchQuery('');
      setActiveCell({ row: -1, col: '' });

      return { consolidated: false, newRowIndex: rowIndex };
    }
  };

  // Agregar producto desde ProductSearchList
  const addProductFromSearch = (product) => {
    // Validar si se puede añadir el producto
    if (!canAddProduct(product)) {
      return;
    }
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
        cantidad: String(newQuantity)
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
          ...createEmptyRow(),
          productId: product.id,
          productIdTemporal: product.idTemporal || null,
          codigo: product.sku || '',
          descripcion: product.name || '',
          precio: String(basePrice || ''),
          cantidad: String(initialQuantity)
        });

        setRows(prev => [...prev, newRow]);

        // Enfocar la celda del código del producto agregado
        setTimeout(() => {
          focusCell(rows.length, 'codigo');
        }, 100);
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
          cantidad: String(initialQuantity)
        });

        setRows(newRows);

        // Enfocar la celda del código del producto agregado
        setTimeout(() => {
          focusCell(targetRowIndex, 'codigo');
        }, 100);
      }
    }
  };

  // Exponer las funciones al padre
  useEffect(() => {
    if (onAddProduct) {
      onAddProduct(addProductFromSearch);
    }

    // Exponer función para abrir búsqueda en la fila actual
    window.openProductSearchInCurrentRow = () => {
      openProductSearch(focusedCell.row);
    };
  }, [onAddProduct, focusedCell.row]);

  // Agregar nueva fila
  const addRow = () => {
    if (isAddingRowRef.current) return;

    const lastRow = rows[rows.length - 1];
    const isLastRowEmpty = lastRow &&
      (!lastRow.codigo || !lastRow.descripcion || !lastRow.cantidad || !lastRow.precio);

    if (isLastRowEmpty) {
      return;
    }

    isAddingRowRef.current = true;
    setRows(prev => [...prev, createEmptyRow()]);

    setTimeout(() => {
      isAddingRowRef.current = false;
    }, 100);
  };

  // Agregar nueva fila específicamente para autocompletado (sin validaciones)
  const addRowForAutoComplete = () => {
    if (isAddingRowRef.current) return;

    isAddingRowRef.current = true;
    setRows(prev => [...prev, createEmptyRow()]);

    setTimeout(() => {
      isAddingRowRef.current = false;
    }, 100);
  };

  // Eliminar fila
  const deleteRow = (rowIndex) => {
    if (rows.length > 1) {
      setRows(prev => prev.filter((_, index) => index !== rowIndex));
    }
  };

  // Abrir búsqueda de productos
  const openProductSearch = (rowIndex) => {
    setActiveCell({ row: rowIndex, col: 'codigo' });
    setShowDropdown(true);
    setSearchQuery('');
    setSelectedModalIndex(0);
    setTimeout(() => {
      searchInputRef.current?.focus();
    }, 100);
  };

  // Función auxiliar para seleccionar producto desde clic
  const handleProductClick = (product) => {
    const currentRow = activeCell.row;
    if (currentRow >= 0 && currentRow < rows.length) {
      selectProduct(currentRow, product);
    }
  };

  // Manejar búsqueda
  const handleSearch = (e) => {
    const query = e.target.value;
    setSearchQuery(query);
    searchProducts(query);
    setSelectedModalIndex(0);
  };

  // Navegación con teclado en modal de productos
  const handleProductSearchKeyDown = (e) => {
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
    }
  };

  // Formatear moneda
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format(amount);
  };

  // Calcular totales generales
  const calculateTotals = () => {
    const total = rows.reduce((sum, row) => {
      const cantidad = parseFloat(row.cantidad) || 0;
      const precio = parseFloat(row.precio) || 0;
      return sum + (cantidad * precio);
    }, 0);

    return { total };
  };

  // Obtener totales calculados
  const totals = calculateTotals();

  // Notificar cambios al padre cuando cambie el estado rows
  useEffect(() => {
    if (rows.length === 0) return;

    const validRows = rows.filter(row => {
      // Solo incluir filas que tengan un producto seleccionado
      // Permitir campos vacíos temporalmente para mejor UX
      const hasProduct = row.descripcion && row.descripcion.trim() !== '';
      return hasProduct;
    });

    const itemsForParent = validRows.map((r, index) => {
      // Usar valores por defecto si están vacíos o son 0
      const quantity = parseFloat(r.cantidad) || 1; // Cantidad por defecto: 1
      const unitPrice = parseFloat(r.precio) || 0; // Precio por defecto: 0
      const subtotal = quantity * unitPrice;

      return {
        id: r.id || `parent-${index}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        productId: r.productId || null,
        productIdTemporal: r.productIdTemporal || null,
        sku: r.codigo || '',
        name: r.descripcion || '',
        quantity,
        unitPrice,
        subtotal
      };
    });

    // Usar el ref para evitar bucles infinitos
    if (onChangeRef.current) {
      onChangeRef.current(itemsForParent);
    }
  }, [rows]);

  return (
    <div className={styles.container}>
      <div ref={tableRef} className={styles.tableContainer}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Código</th>
              <th>Descripción</th>
              <th>Cantidad</th>
              <th>Precio Unit.</th>
              <th>Total</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={row.id}>
                <td>
                  <div className={styles.cellContainer}>
                    <input
                      ref={getCellRef(rowIndex, 'codigo')}
                      type="text"
                      value={row.codigo}
                      onChange={(e) => updateRow(rowIndex, 'codigo', e.target.value)}
                      onKeyDown={(e) => handleKeyDown(e, rowIndex, 'codigo')}
                      onFocus={() => setFocusedCell({ row: rowIndex, col: 'codigo' })}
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
                      onClick={() => openProductSearch(rowIndex)}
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
                  <input
                    ref={getCellRef(rowIndex, 'descripcion')}
                    type="text"
                    value={row.descripcion}
                    onChange={(e) => updateRow(rowIndex, 'descripcion', e.target.value)}
                    onKeyDown={(e) => handleKeyDown(e, rowIndex, 'descripcion')}
                    onFocus={() => setFocusedCell({ row: rowIndex, col: 'descripcion' })}
                    className={`${styles.input} ${focusedCell.row === rowIndex && focusedCell.col === 'descripcion'
                      ? styles.inputFocused : ''
                      }`}
                    placeholder="Descripción"
                    autoComplete="off"
                  />
                </td>
                <td>
                  <div className={styles.quantityContainer}>
                    <input
                      ref={getCellRef(rowIndex, 'cantidad')}
                      type="number"
                      value={row.cantidad}
                      onChange={(e) => updateRow(rowIndex, 'cantidad', e.target.value)}
                      onKeyDown={(e) => handleKeyDown(e, rowIndex, 'cantidad')}
                      onFocus={(e) => {
                        setFocusedCell({ row: rowIndex, col: 'cantidad' });
                        // Seleccionar todo el contenido para mejor UX
                        e.target.select();
                      }}
                      className={`${styles.inputNumber} ${focusedCell.row === rowIndex && focusedCell.col === 'cantidad'
                        ? styles.inputFocused : ''
                        } ${row.productId && operationType === 'sale' ? styles.inputWithIcon : ''}`}
                      min="0"
                      step="0.01"
                      autoComplete="off"
                    />
                    {row.productId && operationType === 'sale' && (() => {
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
                    })()}
                  </div>
                </td>
                <td>
                  {canEditPrice ? (
                    <input
                      ref={getCellRef(rowIndex, 'precio')}
                      type="number"
                      value={row.precio}
                      onChange={(e) => updateRow(rowIndex, 'precio', e.target.value)}
                      onKeyDown={(e) => handleKeyDown(e, rowIndex, 'precio')}
                      onFocus={(e) => {
                        setFocusedCell({ row: rowIndex, col: 'precio' });
                        // Seleccionar todo el contenido para mejor UX
                        e.target.select();
                      }}
                      className={`${styles.inputNumber} ${focusedCell.row === rowIndex && focusedCell.col === 'precio'
                        ? styles.inputFocused : ''
                        }`}
                      min="0"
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
                  {formatCurrency(row.total)}
                </td>
                <td>
                  <button
                    type="button"
                    onClick={() => deleteRow(rowIndex)}
                    className={styles.deleteButton}
                    disabled={rows.length <= 1}
                    title="Eliminar fila"
                  >
                    <Trash2 size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={styles.actionBar}>
        <div className={styles.keyboardHelp}>
          {/* <span className={styles.helpHeader}>⌨️ Atajos:</span> */}
          <div className={styles.shortcut}>
            <kbd className={styles.key}>↑↓←→</kbd>
            <span>Navegar</span>
          </div>
          {/* <div className={styles.shortcut}>
            <kbd className={styles.key}>Tab</kbd>
            <span>Siguiente</span>
          </div> */}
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
      {showDropdown && (
        <div className={styles.searchOverlay} onClick={() => setShowDropdown(false)}>
          <div className={styles.searchModal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.searchHeader}>
              <h4>Buscar Producto</h4>
              <button onClick={() => setShowDropdown(false)} className={styles.closeButton}>×</button>
            </div>
            <div className={styles.searchInputContainer}>
              <Search size={16} className={styles.searchIcon} />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={handleSearch}
                onKeyDown={handleProductSearchKeyDown}
                placeholder="Buscar por código o nombre..."
                className={styles.searchInput}
                autoComplete="off"
              />
            </div>
            <div className={styles.searchResults}>
              {searchResults.length > 0 ? (
                searchResults.map((product, index) => (
                  <div
                    key={product.id}
                    onClick={() => handleProductClick(product)}
                    className={`${styles.productItem} ${index === selectedModalIndex ? styles.productItemActive : ''
                      }`}
                  >
                    <div className={styles.productHeader}>
                      <span className={styles.productName}>
                        <Package size={14} />
                        {product.name}
                      </span>
                      <span className={styles.productCode}>{product.sku}</span>
                    </div>
                    <div className={styles.productPrice}>
                      <DollarSign size={12} />
                      {formatCurrency(product.price)}
                    </div>
                  </div>
                ))
              ) : searchQuery ? (
                <div className={styles.noResults}>
                  No se encontraron productos. Puede crear un concepto libre.
                </div>
              ) : (
                <div className={styles.noResults}>
                  Escriba para buscar productos...
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TicketsConcept;
