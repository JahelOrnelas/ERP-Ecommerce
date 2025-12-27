import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Info, Search, Trash2, AlertCircle } from 'lucide-react';
import TaxConfigModal from './components/TaxConfigModal';
import { formatCurrency } from '../../POS/TicketsConcept/utils/ticketsConceptHelpers';
import PriceSelector from '../../POS/TicketsConcept/components/PriceSelector';
import FormulaTooltip from '../../TicketsConcept/components/FormulaTooltip';
import { evaluateMathExpression, hasOperators } from '../../TicketsConcept/utils/mathEvaluator';
import type { Product, OperationType } from '../../TicketsConcept/types';

// Extender Product para incluir campos de facturación
interface InvoiceProduct extends Product {
  claveSat?: string; // ⚠️ Viene como camelCase desde la API
  claveUnidad?: string;
}
import styles from './InvoiceConceptsTable.module.css';

interface InvoiceItem {
  id?: string;
  productId?: string;
  productIdTemporal?: string;
  sku?: string;
  name?: string;
  quantity?: number;
  kilos?: number;
  unitPrice?: number;
  priceId?: string;
  subtotal?: number;
  impuesto?: number;
  total?: number;
  claveSAT?: string;
  claveUnidad?: string;
  hasTax?: boolean;
  ivaRate?: number | null;
  iepsRate?: number | null;
}

interface InvoiceConceptsTableProps {
  items?: InvoiceItem[];
  onChange?: (items: InvoiceItem[]) => void;
  showValidationErrors?: boolean;
  onAddProduct?: (addFunction: (product: Product) => void) => void;
  clearTable?: boolean;
  onTableCleared?: () => void;
  products?: Product[];
  operationType?: OperationType;
  loading?: boolean;
}

// Interfaz para las filas internas (incluye campos adicionales)
interface Row {
  id: string;
  productId: string | null;
  codigo: string;
  descripcion: string;
  claveSAT: string; // ⭐ Campo adicional
  claveUnidad: string; // ⭐ Campo adicional
  cantidad: string;
  precio: string;
  priceId: string | null;
  subtotal: number;
  impuesto: number;
  total: number;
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

const InvoiceConceptsTable: React.FC<InvoiceConceptsTableProps> = ({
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
  // Estado de filas
  const [rows, setRows] = useState<Row[]>([{
    id: `row-${Date.now()}`,
    productId: null,
    codigo: '',
    descripcion: '',
    claveSAT: '', // ⭐
    claveUnidad: '', // ⭐
    cantidad: '1',
    precio: '0',
    priceId: null,
    subtotal: 0,
    impuesto: 0,
    total: 0,
    hasTax: false,
    ivaRate: 0,
    iepsRate: 0
  }]);

  // Estado para navegación
  const [focusedCell, setFocusedCell] = useState<{ row: number; col: string }>({ row: 0, col: 'codigo' });

  // Estado para búsqueda/autocompletado (del TypeScript)
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [activeSearchRow, setActiveSearchRow] = useState(-1);

  // Estado para valores temporales de fórmulas (del TypeScript)
  const [tempPriceValues, setTempPriceValues] = useState<{ [key: string]: string }>({});
  const [tempCantidadValues, setTempCantidadValues] = useState<{ [key: string]: string }>({});

  // Estado para posición del dropdown (Portal)
  const [dropdownPosition, setDropdownPosition] = useState<{ top: number; left: number; width: number } | null>(null);

  // Estado para autocomplete de Clave SAT
  const [claveSATSearchQuery, setClaveSATSearchQuery] = useState<{ [key: number]: string }>({});
  const [claveSATResults, setClaveSATResults] = useState<{ [key: number]: Array<{ code: string; label: string }> }>({});
  const [showClaveSATDropdown, setShowClaveSATDropdown] = useState<{ [key: number]: boolean }>({});
  const [selectedClaveSATIndex, setSelectedClaveSATIndex] = useState<{ [key: number]: number }>({});
  const [claveSATDropdownPosition, setClaveSATDropdownPosition] = useState<{ [key: number]: { top: number; left: number; width: number } }>({});

  // Estado para autocomplete de Clave Unidad
  const [claveUnidadSearchQuery, setClaveUnidadSearchQuery] = useState<{ [key: number]: string }>({});
  const [claveUnidadResults, setClaveUnidadResults] = useState<{ [key: number]: Array<{ code: string; label: string }> }>({});
  const [showClaveUnidadDropdown, setShowClaveUnidadDropdown] = useState<{ [key: number]: boolean }>({});
  const [selectedClaveUnidadIndex, setSelectedClaveUnidadIndex] = useState<{ [key: number]: number }>({});
  const [claveUnidadDropdownPosition, setClaveUnidadDropdownPosition] = useState<{ [key: number]: { top: number; left: number; width: number } }>({});

  // Estado para posición de tooltips de fórmulas
  const [formulaTooltipPosition, setFormulaTooltipPosition] = useState<{ [key: string]: { top: number; left: number; width: number } }>({});

  // Estado para modal de configuración de impuestos
  const [showTaxModal, setShowTaxModal] = useState<{ [key: number]: boolean }>({});
  const [modalContainer, setModalContainer] = useState<HTMLDivElement | null>(null);

  // Referencias
  const inputRefs = useRef<{ [key: string]: HTMLInputElement | null }>({});
  const searchTimeout = useRef<NodeJS.Timeout | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const isInternalUpdate = useRef(false);
  const onChangeRef = useRef(onChange);
  const blurTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const tableContainerRef = useRef<HTMLDivElement>(null);
  const claveSATSearchTimeout = useRef<{ [key: number]: NodeJS.Timeout | null }>({});
  const claveUnidadSearchTimeout = useRef<{ [key: number]: NodeJS.Timeout | null }>({});

  // Actualizar ref de onChange
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Crear contenedor para el modal
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const container = document.createElement('div');
      document.body.appendChild(container);
      setModalContainer(container);
      return () => {
        document.body.removeChild(container);
      };
    }
  }, []);

  // Crear fila vacía
  const createEmptyRow = (): Row => ({
    id: `row-${Date.now()}-${Math.random()}`,
    productId: null,
    codigo: '',
    descripcion: '',
    claveSAT: '', // ⭐
    claveUnidad: '', // ⭐
    cantidad: '1',
    precio: '0',
    priceId: null,
    subtotal: 0,
    impuesto: 0,
    total: 0,
    hasTax: false,
    ivaRate: 0,
    iepsRate: 0
  });

  // Calcular stock restante considerando otras filas del mismo producto
  const getRemainingAvailableForRow = useCallback((productId: string | null, rowIndex: number): number => {
    if (!productId) return 0;
    const product = products.find(p => p.id === productId);
    if (!product) return 0;
    
    const availableStock = product.stock || 0;
    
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
  }, [rows, products]);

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
      if (field === 'codigo' || field === 'descripcion' || field === 'cantidad' || field === 'precio' || field === 'claveSAT' || field === 'claveUnidad') {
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
      if (lastRow && lastRow.descripcion.trim() && parseFloat(lastRow.precio) > 0) {
        const newRows = [...prevRows, createEmptyRow()];
        setTimeout(() => {
          const newRowIndex = newRows.length - 1;
          setFocusedCell({ row: newRowIndex, col: 'codigo' });
          inputRefs.current[`${newRowIndex}-codigo`]?.focus();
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
        const newRowIndex = Math.min(rowIndex, newRows.length - 1);
        setFocusedCell({ row: newRowIndex, col: 'codigo' });
        setTimeout(() => {
          inputRefs.current[`${newRowIndex}-codigo`]?.focus();
        }, 50);
        return newRows;
      }
      return prev;
    });
  }, []);

  // Buscar Clave SAT
  const searchClaveSAT = useCallback(async (query: string, rowIndex: number) => {
    if (claveSATSearchTimeout.current[rowIndex]) {
      clearTimeout(claveSATSearchTimeout.current[rowIndex]);
    }

    setClaveSATSearchQuery(prev => ({ ...prev, [rowIndex]: query }));

    if (!query || query.trim().length === 0) {
      setShowClaveSATDropdown(prev => ({ ...prev, [rowIndex]: false }));
      setClaveSATResults(prev => ({ ...prev, [rowIndex]: [] }));
      return;
    }

    claveSATSearchTimeout.current[rowIndex] = setTimeout(async () => {
      try {
        const response = await fetch(`/api/billing/clave-sat?search=${encodeURIComponent(query)}`);
        if (response.ok) {
          const data = await response.json();
          const results = (data.options || []).map((opt: any) => ({
            code: opt.value || opt.code || opt.id,
            label: opt.label || opt.descripcion || opt.code || opt.value
          }));

          if (results.length > 0) {
            setClaveSATResults(prev => ({ ...prev, [rowIndex]: results }));
            setShowClaveSATDropdown(prev => ({ ...prev, [rowIndex]: true }));
            setSelectedClaveSATIndex(prev => ({ ...prev, [rowIndex]: 0 }));

            // Actualizar posición del dropdown
            const inputKey = `${rowIndex}-claveSAT`;
            const input = inputRefs.current[inputKey];
            if (input) {
              requestAnimationFrame(() => {
                const rect = input.getBoundingClientRect();
                if (rect && rect.width > 0 && rect.height > 0) {
                  setClaveSATDropdownPosition(prev => ({
                    ...prev,
                    [rowIndex]: {
                      top: rect.bottom + 4,
                      left: Math.max(0, rect.left),
                      width: Math.min(rect.width, 400, window.innerWidth - rect.left - 20)
                    }
                  }));
                }
              });
            }
          } else {
            setShowClaveSATDropdown(prev => ({ ...prev, [rowIndex]: false }));
            setClaveSATResults(prev => ({ ...prev, [rowIndex]: [] }));
          }
        }
      } catch (error) {
        console.error('Error al buscar Clave SAT:', error);
        setShowClaveSATDropdown(prev => ({ ...prev, [rowIndex]: false }));
      }
    }, 300);
  }, []);

  // Buscar Clave Unidad
  const searchClaveUnidad = useCallback(async (query: string, rowIndex: number) => {
    if (claveUnidadSearchTimeout.current[rowIndex]) {
      clearTimeout(claveUnidadSearchTimeout.current[rowIndex]);
    }

    setClaveUnidadSearchQuery(prev => ({ ...prev, [rowIndex]: query }));

    if (!query || query.trim().length === 0) {
      setShowClaveUnidadDropdown(prev => ({ ...prev, [rowIndex]: false }));
      setClaveUnidadResults(prev => ({ ...prev, [rowIndex]: [] }));
      return;
    }

    claveUnidadSearchTimeout.current[rowIndex] = setTimeout(async () => {
      try {
        const response = await fetch(`/api/billing/clave-unidad?search=${encodeURIComponent(query)}`);
        if (response.ok) {
          const data = await response.json();
          const results = (data.options || []).map((opt: any) => ({
            code: opt.value || opt.code || opt.id,
            label: opt.label || opt.nombre || opt.descripcion || opt.code || opt.value
          }));

          if (results.length > 0) {
            setClaveUnidadResults(prev => ({ ...prev, [rowIndex]: results }));
            setShowClaveUnidadDropdown(prev => ({ ...prev, [rowIndex]: true }));
            setSelectedClaveUnidadIndex(prev => ({ ...prev, [rowIndex]: 0 }));

            // Actualizar posición del dropdown
            const inputKey = `${rowIndex}-claveUnidad`;
            const input = inputRefs.current[inputKey];
            if (input) {
              requestAnimationFrame(() => {
                const rect = input.getBoundingClientRect();
                if (rect && rect.width > 0 && rect.height > 0) {
                  setClaveUnidadDropdownPosition(prev => ({
                    ...prev,
                    [rowIndex]: {
                      top: rect.bottom + 4,
                      left: Math.max(0, rect.left),
                      width: Math.min(rect.width, 400, window.innerWidth - rect.left - 20)
                    }
                  }));
                }
              });
            }
          } else {
            setShowClaveUnidadDropdown(prev => ({ ...prev, [rowIndex]: false }));
            setClaveUnidadResults(prev => ({ ...prev, [rowIndex]: [] }));
          }
        }
      } catch (error) {
        console.error('Error al buscar Clave Unidad:', error);
        setShowClaveUnidadDropdown(prev => ({ ...prev, [rowIndex]: false }));
      }
    }, 300);
  }, []);

  // Seleccionar Clave SAT del dropdown
  const selectClaveSAT = useCallback((option: { code: string; label: string }, rowIndex: number) => {
    updateRow(rowIndex, 'claveSAT', option.code);
    setShowClaveSATDropdown(prev => ({ ...prev, [rowIndex]: false }));
    setClaveSATResults(prev => ({ ...prev, [rowIndex]: [] }));
    setClaveSATSearchQuery(prev => ({ ...prev, [rowIndex]: '' }));

    // Avanzar al siguiente campo
    setTimeout(() => {
      inputRefs.current[`${rowIndex}-claveUnidad`]?.focus();
      inputRefs.current[`${rowIndex}-claveUnidad`]?.select();
    }, 50);
  }, [updateRow]);

  // Seleccionar Clave Unidad del dropdown
  const selectClaveUnidad = useCallback((option: { code: string; label: string }, rowIndex: number) => {
    updateRow(rowIndex, 'claveUnidad', option.code);
    setShowClaveUnidadDropdown(prev => ({ ...prev, [rowIndex]: false }));
    setClaveUnidadResults(prev => ({ ...prev, [rowIndex]: [] }));
    setClaveUnidadSearchQuery(prev => ({ ...prev, [rowIndex]: '' }));

    // Avanzar al siguiente campo
    setTimeout(() => {
      inputRefs.current[`${rowIndex}-cantidad`]?.focus();
      inputRefs.current[`${rowIndex}-cantidad`]?.select();
    }, 50);
  }, [updateRow]);

  // Buscar productos (del TypeScript - búsqueda automática con API)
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

          setTimeout(() => {
            const inputKey = `${rowIndex}-codigo`;
            const input = inputRefs.current[inputKey];

            if (input) {
              requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                  const rect = input.getBoundingClientRect();
                  if (rect && rect.width > 0 && rect.height > 0) {
                    const left = Math.max(0, rect.left);
                    const top = rect.bottom + 4;
                    const maxWidth = window.innerWidth - left - 20;
                    const width = Math.min(rect.width, maxWidth, 400);

                    setDropdownPosition({
                      top: top,
                      left: left,
                      width: Math.max(width, 200)
                    });
                  }
                });
              });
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
      // ⭐ Cargar campos adicionales del producto (camelCase desde API)
      // Los campos pueden venir como claveSat/claveUnidad (camelCase) o claveSAT/claveUnidad
      const productAny = product as any;
      row.claveSAT = productAny.claveSat || productAny.claveSAT || '';
      row.claveUnidad = productAny.claveUnidad || '';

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
      row.priceId = product.prices?.[0]?.id || null;

      newRows[rowIndex] = calculateRowTotals(row);
      return newRows;
    });

    setShowDropdown(false);
    setSearchResults([]);
    setSearchQuery('');

    // Enfocar campo cantidad
    setTimeout(() => {
      inputRefs.current[`${rowIndex}-cantidad`]?.focus();
      inputRefs.current[`${rowIndex}-cantidad`]?.select();
    }, 50);
  }, [operationType]);

  // Manejar cambio en campo código con búsqueda (del TypeScript)
  const handleCodigoChange = useCallback((e: React.ChangeEvent<HTMLInputElement>, rowIndex: number) => {
    const value = e.target.value;
    updateRow(rowIndex, 'codigo', value);
    setSearchQuery(value);

    if (searchTimeout.current) {
      clearTimeout(searchTimeout.current);
    }

    if (value.length >= 3) {
      searchTimeout.current = setTimeout(() => {
        searchProducts(value, rowIndex);
      }, 300);
    } else {
      setShowDropdown(false);
      setSearchResults([]);
    }
  }, [updateRow, searchProducts]);

  // ⭐ Validar campos obligatorios
  const validateRequiredFields = useCallback(() => {
    const errors: string[] = [];

    rows.forEach((row, index) => {
      const hasData = row.descripcion || row.precio || row.cantidad;
      if (!hasData) return;

      if (!row.claveSAT || row.claveSAT.trim() === '') {
        errors.push(`Fila ${index + 1}: Falta Clave SAT`);
      }
      if (!row.claveUnidad || row.claveUnidad.trim() === '') {
        errors.push(`Fila ${index + 1}: Falta Clave Unidad`);
      }
    });

    return {
      isValid: errors.length === 0,
      errors
    };
  }, [rows]);

  // Exponer función de validación globalmente
  useEffect(() => {
    (window as any).validateInvoiceConceptsBeforeSubmit = () => {
      return validateRequiredFields();
    };

    return () => {
      delete (window as any).validateInvoiceConceptsBeforeSubmit;
    };
  }, [validateRequiredFields]);

  // Navegación con teclado (actualizada para incluir claveSAT y claveUnidad)
  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>, rowIndex: number, colName: string) => {
    const currentRow = rows[rowIndex];

    // Si el dropdown de productos está abierto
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

    // Si el dropdown de Clave SAT está abierto
    if (showClaveSATDropdown[rowIndex] && colName === 'claveSAT') {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const results = claveSATResults[rowIndex] || [];
        setSelectedClaveSATIndex(prev => ({ ...prev, [rowIndex]: Math.min((prev[rowIndex] || 0) + 1, results.length - 1) }));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedClaveSATIndex(prev => ({ ...prev, [rowIndex]: Math.max((prev[rowIndex] || 0) - 1, 0) }));
        return;
      }
      if (e.key === 'Enter' && claveSATResults[rowIndex]?.length > 0) {
        e.preventDefault();
        const selectedIdx = selectedClaveSATIndex[rowIndex] || 0;
        selectClaveSAT(claveSATResults[rowIndex][selectedIdx], rowIndex);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowClaveSATDropdown(prev => ({ ...prev, [rowIndex]: false }));
        return;
      }
    }

    // Si el dropdown de Clave Unidad está abierto
    if (showClaveUnidadDropdown[rowIndex] && colName === 'claveUnidad') {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const results = claveUnidadResults[rowIndex] || [];
        setSelectedClaveUnidadIndex(prev => ({ ...prev, [rowIndex]: Math.min((prev[rowIndex] || 0) + 1, results.length - 1) }));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedClaveUnidadIndex(prev => ({ ...prev, [rowIndex]: Math.max((prev[rowIndex] || 0) - 1, 0) }));
        return;
      }
      if (e.key === 'Enter' && claveUnidadResults[rowIndex]?.length > 0) {
        e.preventDefault();
        const selectedIdx = selectedClaveUnidadIndex[rowIndex] || 0;
        selectClaveUnidad(claveUnidadResults[rowIndex][selectedIdx], rowIndex);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowClaveUnidadDropdown(prev => ({ ...prev, [rowIndex]: false }));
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
      const codigoTrimmed = currentRow.codigo.trim().toLowerCase();
      const productoEncontrado = products.find(p =>
        (p.sku && p.sku.toLowerCase() === codigoTrimmed) ||
        (p.name && p.name.toLowerCase() === codigoTrimmed)
      );

      if (productoEncontrado) {
        selectProduct(productoEncontrado, rowIndex);
      } else {
        const nextKey = `${rowIndex}-descripcion`;
        inputRefs.current[nextKey]?.focus();
      }
      return;
    }

    // Enter: evaluar fórmulas y avanzar
    if (e.key === 'Enter') {
      e.preventDefault();

      // Evaluar fórmula si es precio o cantidad
      if (colName === 'precio' || colName === 'cantidad') {
        const input = e.target as HTMLInputElement;
        const inputValue = input.value.trim();

        if (inputValue) {
          const evaluated = evaluateMathExpression(inputValue);
          if (evaluated !== null && evaluated >= 0) {
            let finalValue = evaluated;

            // ⭐ Validar stock si es cantidad
            if (colName === 'cantidad' && currentRow?.productId && operationType === 'sale') {
              const product = products.find(p => p.id === currentRow.productId);
              if (product && product.stock !== undefined) {
                const remainingAvailable = getRemainingAvailableForRow(product.id, rowIndex);
                if (finalValue > remainingAvailable) {
                  finalValue = remainingAvailable;
                  if (window.uiAlert?.warning) {
                    const stockTotal = product.stockTotal || 0;
                    const stockApartados = product.stockApartados || 0;
                    if (stockTotal > 0 && stockApartados > 0) {
                      window.uiAlert.warning(
                        'Cantidad ajustada',
                        `La cantidad se ajustó a ${remainingAvailable} unidades de ${product.name}. Disponible restante: ${remainingAvailable} (${stockTotal} total - ${stockApartados} apartados)`
                      );
                    } else {
                      window.uiAlert.warning(
                        'Cantidad ajustada',
                        `La cantidad se ajustó a ${remainingAvailable} unidades de ${product.name}. Disponible restante: ${remainingAvailable}`
                      );
                    }
                  }
                }
              }
            }

            const evaluatedStr = String(finalValue);
            setRows(prevRows => {
              const newRows = [...prevRows];
              const row = { ...newRows[rowIndex] };
              if (colName === 'precio') row.precio = evaluatedStr;
              if (colName === 'cantidad') row.cantidad = evaluatedStr;
              newRows[rowIndex] = calculateRowTotals(row);
              return newRows;
            });

            const inputKey = `${rowIndex}-${colName}`;
            if (colName === 'precio') {
              setTempPriceValues(prev => {
                const newTemp = { ...prev };
                delete newTemp[inputKey];
                return newTemp;
              });
            } else {
              setTempCantidadValues(prev => {
                const newTemp = { ...prev };
                delete newTemp[inputKey];
                return newTemp;
              });
            }
          }
        }
      }

      // ⭐ Navegación con todas las columnas
      const cols = ['codigo', 'descripcion', 'claveSAT', 'claveUnidad', 'cantidad', 'precio'];
      const currentColIndex = cols.indexOf(colName);

      if (currentColIndex < cols.length - 1) {
        const nextCol = cols[currentColIndex + 1];
        const nextKey = `${rowIndex}-${nextCol}`;
        inputRefs.current[nextKey]?.focus();
        inputRefs.current[nextKey]?.select();
      } else if (rowIndex < rows.length - 1) {
        const nextKey = `${rowIndex + 1}-codigo`;
        inputRefs.current[nextKey]?.focus();
      } else {
        if (currentRow?.descripcion.trim() && parseFloat(currentRow.precio) > 0) {
          addRow();
        }
      }
      return;
    }

    // Flechas para navegación
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const input = e.target as HTMLInputElement;
      const hasSelection = input.selectionStart !== input.selectionEnd;

      if (!hasSelection) {
        e.preventDefault();
        const cols = ['codigo', 'descripcion', 'claveSAT', 'claveUnidad', 'cantidad', 'precio'];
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
            const lastRow = rows[rows.length - 1];
            if (lastRow && lastRow.descripcion.trim() && parseFloat(lastRow.precio) > 0) {
              addRow();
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
  }, [rows, showDropdown, activeSearchRow, searchResults, selectedIndex, products, selectProduct, addRow, deleteRow, getRemainingAvailableForRow]);

  // Manejar cambio en precio con fórmulas
  const handlePriceChange = useCallback((e: React.ChangeEvent<HTMLInputElement>, rowIndex: number) => {
    const value = e.target.value;
    const inputKey = `${rowIndex}-precio`;
    setTempPriceValues(prev => ({ ...prev, [inputKey]: value }));
    updateRow(rowIndex, 'precio', value);
  }, [updateRow]);

  // Manejar blur en precio (evaluar fórmula)
  const handlePriceBlur = useCallback((e: React.FocusEvent<HTMLInputElement>, rowIndex: number) => {
    const inputKey = `${rowIndex}-precio`;
    const inputValue = e.target.value.trim();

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
        setTempPriceValues(prev => {
          const newTemp = { ...prev };
          delete newTemp[inputKey];
          return newTemp;
        });
      }
    }
  }, []);

  // Manejar cambio en cantidad con fórmulas y validación de stock
  const handleCantidadChange = useCallback((e: React.ChangeEvent<HTMLInputElement>, rowIndex: number) => {
    const value = e.target.value;
    const inputKey = `${rowIndex}-cantidad`;

    // Si no es una fórmula (no tiene operadores), validar stock
    if (!hasOperators(value)) {
      const cantidadNum = parseFloat(value);
      if (!isNaN(cantidadNum) && rows[rowIndex]?.productId) {
        const product = products.find(p => p.id === rows[rowIndex].productId);
        if (product && operationType === 'sale' && product.stock !== undefined) {
          const remainingAvailable = getRemainingAvailableForRow(product.id, rowIndex);
          if (cantidadNum > remainingAvailable) {
            // Ajustar al stock máximo disponible restante
            const adjustedValue = String(remainingAvailable);
            setTempCantidadValues(prev => ({ ...prev, [inputKey]: adjustedValue }));
            updateRow(rowIndex, 'cantidad', adjustedValue);
            
            if (window.uiAlert?.warning) {
              const stockTotal = product.stockTotal || 0;
              const stockApartados = product.stockApartados || 0;
              if (stockTotal > 0 && stockApartados > 0) {
                window.uiAlert.warning(
                  'Cantidad ajustada',
                  `La cantidad se ajustó a ${remainingAvailable} unidades de ${product.name}. Disponible restante: ${remainingAvailable} (${stockTotal} total - ${stockApartados} apartados)`
                );
              } else {
                window.uiAlert.warning(
                  'Cantidad ajustada',
                  `La cantidad se ajustó a ${remainingAvailable} unidades de ${product.name}. Disponible restante: ${remainingAvailable}`
                );
              }
            }
            return;
          }
        }
      }
    }

    setTempCantidadValues(prev => ({ ...prev, [inputKey]: value }));
    updateRow(rowIndex, 'cantidad', value);
  }, [updateRow, rows, products, operationType, getRemainingAvailableForRow]);

  // Manejar blur en cantidad (evaluar fórmula y validar stock)
  const handleCantidadBlur = useCallback((e: React.FocusEvent<HTMLInputElement>, rowIndex: number) => {
    const inputKey = `${rowIndex}-cantidad`;
    const inputValue = e.target.value.trim();

    if (inputValue) {
      const evaluated = evaluateMathExpression(inputValue);
      if (evaluated !== null && evaluated >= 0) {
        let finalQuantity = evaluated;

        // Validar stock después de evaluar la fórmula
        const row = rows[rowIndex];
        if (row?.productId && operationType === 'sale') {
          const product = products.find(p => p.id === row.productId);
          if (product && product.stock !== undefined) {
            const remainingAvailable = getRemainingAvailableForRow(product.id, rowIndex);
            if (finalQuantity > remainingAvailable) {
              finalQuantity = remainingAvailable;
              if (window.uiAlert?.warning) {
                const stockTotal = product.stockTotal || 0;
                const stockApartados = product.stockApartados || 0;
                if (stockTotal > 0 && stockApartados > 0) {
                  window.uiAlert.warning(
                    'Cantidad ajustada',
                    `La cantidad se ajustó a ${remainingAvailable} unidades de ${product.name}. Disponible restante: ${remainingAvailable} (${stockTotal} total - ${stockApartados} apartados)`
                  );
                } else {
                  window.uiAlert.warning(
                    'Cantidad ajustada',
                    `La cantidad se ajustó a ${remainingAvailable} unidades de ${product.name}. Disponible restante: ${remainingAvailable}`
                  );
                }
              }
            }
          }
        }

        const evaluatedStr = String(finalQuantity);
        setRows(prevRows => {
          const newRows = [...prevRows];
          const r = { ...newRows[rowIndex] };
          r.cantidad = evaluatedStr;
          newRows[rowIndex] = calculateRowTotals(r);
          return newRows;
        });
        setTempCantidadValues(prev => {
          const newTemp = { ...prev };
          delete newTemp[inputKey];
          return newTemp;
        });
      }
    }
  }, [rows, products, operationType, getRemainingAvailableForRow]);

  // Actualizar posición del dropdown de productos
  useEffect(() => {
    if (showDropdown && activeSearchRow >= 0) {
      const updatePosition = () => {
        const inputKey = `${activeSearchRow}-codigo`;
        const input = inputRefs.current[inputKey];
        if (input) {
          requestAnimationFrame(() => {
            const rect = input.getBoundingClientRect();
            if (rect && rect.width > 0 && rect.height > 0) {
              setDropdownPosition({
                top: rect.bottom + 4,
                left: Math.max(0, rect.left),
                width: Math.min(rect.width, 400, window.innerWidth - rect.left - 20)
              });
            }
          });
        }
      };

      updatePosition();
      window.addEventListener('scroll', updatePosition, true);
      window.addEventListener('resize', updatePosition);

      return () => {
        window.removeEventListener('scroll', updatePosition, true);
        window.removeEventListener('resize', updatePosition);
      };
    }
  }, [showDropdown, activeSearchRow]);

  // Actualizar posición de dropdowns de Clave SAT
  useEffect(() => {
    const updatePositions = () => {
      Object.keys(showClaveSATDropdown).forEach(rowIndexStr => {
        if (showClaveSATDropdown[parseInt(rowIndexStr)]) {
          const rowIndex = parseInt(rowIndexStr);
          const inputKey = `${rowIndex}-claveSAT`;
          const input = inputRefs.current[inputKey];
          if (input) {
            requestAnimationFrame(() => {
              const rect = input.getBoundingClientRect();
              if (rect && rect.width > 0 && rect.height > 0) {
                setClaveSATDropdownPosition(prev => ({
                  ...prev,
                  [rowIndex]: {
                    top: rect.bottom + 4,
                    left: Math.max(0, rect.left),
                    width: Math.min(rect.width, 400, window.innerWidth - rect.left - 20)
                  }
                }));
              }
            });
          }
        }
      });
    };

    updatePositions();
    window.addEventListener('scroll', updatePositions, true);
    window.addEventListener('resize', updatePositions);

    return () => {
      window.removeEventListener('scroll', updatePositions, true);
      window.removeEventListener('resize', updatePositions);
    };
  }, [showClaveSATDropdown]);

  // Actualizar posición de dropdowns de Clave Unidad
  useEffect(() => {
    const updatePositions = () => {
      Object.keys(showClaveUnidadDropdown).forEach(rowIndexStr => {
        if (showClaveUnidadDropdown[parseInt(rowIndexStr)]) {
          const rowIndex = parseInt(rowIndexStr);
          const inputKey = `${rowIndex}-claveUnidad`;
          const input = inputRefs.current[inputKey];
          if (input) {
            requestAnimationFrame(() => {
              const rect = input.getBoundingClientRect();
              if (rect && rect.width > 0 && rect.height > 0) {
                setClaveUnidadDropdownPosition(prev => ({
                  ...prev,
                  [rowIndex]: {
                    top: rect.bottom + 4,
                    left: Math.max(0, rect.left),
                    width: Math.min(rect.width, 400, window.innerWidth - rect.left - 20)
                  }
                }));
              }
            });
          }
        }
      });
    };

    updatePositions();
    window.addEventListener('scroll', updatePositions, true);
    window.addEventListener('resize', updatePositions);

    return () => {
      window.removeEventListener('scroll', updatePositions, true);
      window.removeEventListener('resize', updatePositions);
    };
  }, [showClaveUnidadDropdown]);

  // Actualizar posición de tooltips de fórmulas
  useEffect(() => {
    const updateTooltipPositions = () => {
      Object.keys(formulaTooltipPosition).forEach(key => {
        const [rowIndexStr, field] = key.split('-');
        const rowIndex = parseInt(rowIndexStr);
        if (focusedCell.row === rowIndex && focusedCell.col === field) {
          const inputKey = `${rowIndex}-${field}`;
          const input = inputRefs.current[inputKey];
          if (input) {
            requestAnimationFrame(() => {
              const rect = input.getBoundingClientRect();
              if (rect && rect.width > 0 && rect.height > 0) {
                setFormulaTooltipPosition(prev => ({
                  ...prev,
                  [key]: {
                    top: rect.top - 8,
                    left: rect.left,
                    width: rect.width
                  }
                }));
              }
            });
          }
        }
      });
    };

    updateTooltipPositions();
    window.addEventListener('scroll', updateTooltipPositions, true);
    window.addEventListener('resize', updateTooltipPositions);

    return () => {
      window.removeEventListener('scroll', updateTooltipPositions, true);
      window.removeEventListener('resize', updateTooltipPositions);
    };
  }, [formulaTooltipPosition, focusedCell]);

  // Sincronizar con items externos
  useEffect(() => {
    if (items && items.length > 0 && !isInternalUpdate.current) {
      const mappedRows = items.map((item, index) => {
        const product = item.productId ? products.find(p => p.id === item.productId) : null;
        const row: Row = {
          id: item.id || `item-${index}-${Date.now()}`,
          productId: item.productId || null,
          codigo: item.sku || '',
          descripcion: item.name || '',
          claveSAT: item.claveSAT || (product as any)?.claveSat || (product as any)?.claveSAT || '', // ⭐
          claveUnidad: item.claveUnidad || (product as any)?.claveUnidad || '', // ⭐
          cantidad: String(item.quantity || item.kilos || 1),
          precio: String(item.unitPrice || 0),
          priceId: item.priceId || null,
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

  // Notificar cambios al padre
  useEffect(() => {
    if (onChangeRef.current && !isInternalUpdate.current) {
      const validRows = rows.filter(row =>
        row.descripcion.trim() && parseFloat(row.precio) > 0 && parseFloat(row.cantidad) > 0
      );

      const invoiceItems: InvoiceItem[] = validRows.map(row => ({
        id: row.id,
        productId: row.productId || undefined,
        sku: row.codigo,
        name: row.descripcion,
        quantity: parseFloat(row.cantidad),
        kilos: parseFloat(row.cantidad),
        unitPrice: parseFloat(row.precio),
        priceId: row.priceId || undefined,
        subtotal: row.subtotal,
        impuesto: row.impuesto,
        total: row.total,
        claveSAT: row.claveSAT, // ⭐
        claveUnidad: row.claveUnidad, // ⭐
        hasTax: row.hasTax,
        ivaRate: row.ivaRate,
        iepsRate: row.iepsRate
      }));

      isInternalUpdate.current = true;
      onChangeRef.current(invoiceItems);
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

  // Obtener producto para stock display
  const getProduct = (productId: string | null) => {
    if (!productId) return null;
    return products.find(p => p.id === productId);
  };

  // Render
  return (
    <div className={styles.container}>
      <div className={styles.tableContainer} ref={tableContainerRef}>
        {loading ? (
          <div style={{ padding: 'var(--md-spacing-md)' }}>
            {/* Skeleton con 9 columnas */}
            <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
              {[...Array(9)].map((_, i) => (
                <div key={i} style={{ flex: 1, height: '20px', background: '#f0f0f0', borderRadius: '4px' }} />
              ))}
            </div>
            {[...Array(5)].map((_, i) => (
              <div key={i} style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                {[...Array(9)].map((_, j) => (
                  <div key={j} style={{ flex: 1, height: '40px', background: '#f5f5f5', borderRadius: '4px' }} />
                ))}
              </div>
            ))}
          </div>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Código</th>
                <th>Descripción</th>
                <th>Clave SAT</th>
                <th>Clave Unidad</th>
                <th>Cantidad</th>
                <th>Precio Unit.</th>
                <th>Impuestos</th>
                <th>Total</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => {
                const product = getProduct(row.productId);
                const hasData = row.descripcion || row.precio || row.cantidad;
                const isClaveSATEmpty = !row.claveSAT || row.claveSAT.trim() === '';
                const isClaveUnidadEmpty = !row.claveUnidad || row.claveUnidad.trim() === '';

                return (
                  <tr key={row.id} className={focusedCell.row === rowIndex ? styles.focusedRow : ''}>
                    {/* Código */}
                    <td>
                      <div className={styles.cellContainer}>
                        <input
                          ref={(el) => { inputRefs.current[`${rowIndex}-codigo`] = el; }}
                          type="text"
                          value={row.codigo}
                          onChange={(e) => handleCodigoChange(e, rowIndex)}
                          onKeyDown={(e) => handleKeyDown(e, rowIndex, 'codigo')}
                          onFocus={() => setFocusedCell({ row: rowIndex, col: 'codigo' })}
                          onBlur={() => {
                            blurTimeoutRef.current = setTimeout(() => {
                              setShowDropdown(false);
                              setSearchResults([]);
                              setActiveSearchRow(-1);
                              setSelectedIndex(0);
                            }, 200);
                          }}
                          className={`${styles.input} ${styles.inputWithIcon} ${focusedCell.row === rowIndex && focusedCell.col === 'codigo' ? styles.inputFocused : ''}`}
                          placeholder="Buscar producto..."
                          autoComplete="off"
                        />
                        <button
                          type="button"
                          onClick={() => {/* F2 search */ }}
                          className={styles.searchIconButton}
                          title="Buscar producto (F2)"
                        >
                          <Search size={14} />
                        </button>
                      </div>
                    </td>

                    {/* Descripción */}
                    <td>
                      <input
                        ref={(el) => { inputRefs.current[`${rowIndex}-descripcion`] = el; }}
                        type="text"
                        value={row.descripcion}
                        onChange={(e) => updateRow(rowIndex, 'descripcion', e.target.value)}
                        onKeyDown={(e) => handleKeyDown(e, rowIndex, 'descripcion')}
                        onFocus={() => setFocusedCell({ row: rowIndex, col: 'descripcion' })}
                        className={`${styles.input} ${focusedCell.row === rowIndex && focusedCell.col === 'descripcion' ? styles.inputFocused : ''}`}
                        placeholder="Descripción"
                        autoComplete="off"
                      />
                    </td>

                    {/* ⭐ Clave SAT */}
                    <td>
                      <div className={styles.cellContainer}>
                        <input
                          ref={(el) => { inputRefs.current[`${rowIndex}-claveSAT`] = el; }}
                          type="text"
                          value={row.claveSAT}
                          onChange={(e) => {
                            const value = e.target.value;
                            updateRow(rowIndex, 'claveSAT', value);
                            searchClaveSAT(value, rowIndex);
                          }}
                          onKeyDown={(e) => handleKeyDown(e, rowIndex, 'claveSAT')}
                          onFocus={() => {
                            setFocusedCell({ row: rowIndex, col: 'claveSAT' });
                            if (row.claveSAT) {
                              searchClaveSAT(row.claveSAT, rowIndex);
                            }
                          }}
                          onBlur={() => {
                            setTimeout(() => {
                              setShowClaveSATDropdown(prev => ({ ...prev, [rowIndex]: false }));
                            }, 200);
                          }}
                          className={`${styles.input} ${focusedCell.row === rowIndex && focusedCell.col === 'claveSAT' ? styles.inputFocused : ''} ${hasData && isClaveSATEmpty ? styles.inputRequired : ''}`}
                          placeholder="Buscar Clave SAT..."
                          autoComplete="off"
                        />
                        {hasData && isClaveSATEmpty && (
                          <div className={styles.requiredIndicator} title="Campo obligatorio">
                            <AlertCircle className={styles.requiredIcon} size={14} />
                          </div>
                        )}
                      </div>
                    </td>

                    {/* ⭐ Clave Unidad */}
                    <td>
                      <div className={styles.cellContainer}>
                        <input
                          ref={(el) => { inputRefs.current[`${rowIndex}-claveUnidad`] = el; }}
                          type="text"
                          value={row.claveUnidad}
                          onChange={(e) => {
                            const value = e.target.value;
                            updateRow(rowIndex, 'claveUnidad', value);
                            searchClaveUnidad(value, rowIndex);
                          }}
                          onKeyDown={(e) => handleKeyDown(e, rowIndex, 'claveUnidad')}
                          onFocus={() => {
                            setFocusedCell({ row: rowIndex, col: 'claveUnidad' });
                            if (row.claveUnidad) {
                              searchClaveUnidad(row.claveUnidad, rowIndex);
                            }
                          }}
                          onBlur={() => {
                            setTimeout(() => {
                              setShowClaveUnidadDropdown(prev => ({ ...prev, [rowIndex]: false }));
                            }, 200);
                          }}
                          className={`${styles.input} ${focusedCell.row === rowIndex && focusedCell.col === 'claveUnidad' ? styles.inputFocused : ''} ${hasData && isClaveUnidadEmpty ? styles.inputRequired : ''}`}
                          placeholder="Buscar Clave Unidad..."
                          autoComplete="off"
                        />
                        {hasData && isClaveUnidadEmpty && (
                          <div className={styles.requiredIndicator} title="Campo obligatorio">
                            <AlertCircle className={styles.requiredIcon} size={14} />
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Cantidad */}
                    <td>
                      <div className={styles.quantityContainer}>
                        <div className={styles.cellContainer}>
                          <input
                            ref={(el) => { inputRefs.current[`${rowIndex}-cantidad`] = el; }}
                            type="text"
                            value={tempCantidadValues[`${rowIndex}-cantidad`] !== undefined ? tempCantidadValues[`${rowIndex}-cantidad`] : row.cantidad}
                            onChange={(e) => handleCantidadChange(e, rowIndex)}
                            onKeyDown={(e) => handleKeyDown(e, rowIndex, 'cantidad')}
                            onBlur={(e) => handleCantidadBlur(e, rowIndex)}
                            onFocus={(e) => {
                              setFocusedCell({ row: rowIndex, col: 'cantidad' });
                              e.target.select();
                              // Actualizar posición del tooltip
                              const rect = e.target.getBoundingClientRect();
                              setFormulaTooltipPosition(prev => ({
                                ...prev,
                                [`${rowIndex}-cantidad`]: {
                                  top: rect.top - 8,
                                  left: rect.left,
                                  width: rect.width
                                }
                              }));
                            }}
                            onBlur={(e) => {
                              handleCantidadBlur(e, rowIndex);
                              // Limpiar posición del tooltip después de un delay
                              setTimeout(() => {
                                setFormulaTooltipPosition(prev => {
                                  const newPos = { ...prev };
                                  delete newPos[`${rowIndex}-cantidad`];
                                  return newPos;
                                });
                              }, 200);
                            }}
                            className={`${styles.inputNumber} ${focusedCell.row === rowIndex && focusedCell.col === 'cantidad' ? styles.inputFocused : ''} ${product && operationType === 'sale' ? styles.inputWithIcon : ''}`}
                            placeholder="Cantidad"
                            autoComplete="off"
                          />
                        </div>
                        {product && operationType === 'sale' && (() => {
                          const availableStock = product.stock || 0;
                          const stockTotal = product.stockTotal || 0;
                          const stockApartados = product.stockApartados || 0;

                          let tooltipText = '';
                          let iconColor = styles.stockAvailable;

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

                    {/* Precio */}
                    <td>
                      <div className={styles.cellContainer}>
                        <input
                          ref={(el) => { inputRefs.current[`${rowIndex}-precio`] = el; }}
                          type="text"
                          value={tempPriceValues[`${rowIndex}-precio`] !== undefined ? tempPriceValues[`${rowIndex}-precio`] : row.precio}
                          onChange={(e) => handlePriceChange(e, rowIndex)}
                          onKeyDown={(e) => handleKeyDown(e, rowIndex, 'precio')}
                          onBlur={(e) => handlePriceBlur(e, rowIndex)}
                          onFocus={(e) => {
                            setFocusedCell({ row: rowIndex, col: 'precio' });
                            e.target.select();
                            // Actualizar posición del tooltip
                            const rect = e.target.getBoundingClientRect();
                            setFormulaTooltipPosition(prev => ({
                              ...prev,
                              [`${rowIndex}-precio`]: {
                                top: rect.top - 8,
                                left: rect.left,
                                width: rect.width
                              }
                            }));
                          }}
                          onBlur={(e) => {
                            handlePriceBlur(e, rowIndex);
                            // Limpiar posición del tooltip después de un delay
                            setTimeout(() => {
                              setFormulaTooltipPosition(prev => {
                                const newPos = { ...prev };
                                delete newPos[`${rowIndex}-precio`];
                                return newPos;
                              });
                            }, 200);
                          }}
                          className={`${styles.inputNumber} ${focusedCell.row === rowIndex && focusedCell.col === 'precio' ? styles.inputFocused : ''}`}
                          placeholder="Ej: 100 + 50"
                          autoComplete="off"
                        />
                      </div>
                    </td>

                    {/* Impuestos */}
                    <td className={styles.readonlyCell} style={{ position: 'relative', padding: 0 }}>
                      {(() => {
                        const cantidad = parseFloat(row.cantidad) || 0;
                        const precio = parseFloat(row.precio) || 0;
                        const itemSubtotal = cantidad * precio;
                        const hasProduct = !!row.productId;
                        const hasTaxFlag = row.hasTax === true;
                        const hasTaxRates = (row.ivaRate > 0 || row.iepsRate > 0);
                        const productHasTaxConfigured = hasTaxFlag || hasTaxRates;

                        // Mostrar botón de warning si hay producto sin impuestos configurados
                        if (hasProduct && !productHasTaxConfigured && itemSubtotal > 0) {
                          const openModal = () => {
                            setShowTaxModal(prev => ({ ...prev, [rowIndex]: true }));
                          };

                          const handleTaxConfig = (taxConfig: { hasTax: boolean; ivaRate: number; iepsRate: number }) => {
                            setRows(prevRows => {
                              const newRows = [...prevRows];
                              const updatedRow = {
                                ...newRows[rowIndex],
                                hasTax: true,
                                ivaRate: taxConfig.ivaRate,
                                iepsRate: taxConfig.iepsRate
                              };
                              newRows[rowIndex] = calculateRowTotals(updatedRow);
                              return newRows;
                            });
                            setShowTaxModal(prev => ({ ...prev, [rowIndex]: false }));
                          };

                          return (
                            <>
                              <div
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  openModal();
                                }}
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  openModal();
                                }}
                                style={{
                                  width: '100%',
                                  height: '100%',
                                  display: 'flex',
                                  justifyContent: 'flex-end',
                                  alignItems: 'center',
                                  padding: 'var(--md-spacing-sm)',
                                  position: 'relative',
                                  zIndex: 1000,
                                  cursor: 'pointer',
                                  pointerEvents: 'auto',
                                  backgroundColor: 'transparent'
                                }}
                                title="Este producto no tiene impuestos configurados. Haga clic para configurar las tasas de IVA e IEPS."
                                data-tax-config-cell="true"
                                data-row-index={rowIndex}
                              >
                                <button
                                  className={styles.taxConfigButton}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    openModal();
                                  }}
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    openModal();
                                  }}
                                  type="button"
                                  style={{
                                    pointerEvents: 'auto',
                                    cursor: 'pointer',
                                    zIndex: 1001,
                                    position: 'relative'
                                  }}
                                >
                                  <span className={styles.taxWarning}>$0.00</span>
                                  <AlertCircle className={styles.taxWarningIcon} size={14} />
                                </button>
                              </div>
                              {modalContainer && showTaxModal[rowIndex] && createPortal(
                                <TaxConfigModal
                                  isOpen={showTaxModal[rowIndex]}
                                  onClose={() => setShowTaxModal(prev => ({ ...prev, [rowIndex]: false }))}
                                  onSave={handleTaxConfig}
                                  row={row}
                                />,
                                modalContainer
                              )}
                            </>
                          );
                        }

                        return (
                          <div style={{ padding: 'var(--md-spacing-sm)', textAlign: 'right' }}>
                            <span>
                              {formatCurrency(row.impuesto)}
                            </span>
                          </div>
                        );
                      })()}
                    </td>

                    {/* Total */}
                    <td className={styles.readonlyCell}>
                      {formatCurrency(row.total)}
                    </td>

                    {/* Acciones */}
                    <td>
                      <div className={styles.actionsContainer}>
                        {row.productId && product?.prices && product.prices.length > 1 && (
                          <PriceSelector
                            product={product}
                            selectedPriceId={row.priceId || null}
                            onPriceSelect={(priceId) => {
                              // Manejar IDs duplicados usando índice
                              const hasDuplicateIds = product.prices?.some((p, i) =>
                                product.prices?.findIndex(pr => pr.id === p.id) !== i
                              );

                              let selectedPrice;
                              if (hasDuplicateIds) {
                                const index = parseInt(priceId) || 0;
                                selectedPrice = product.prices?.[index];
                              } else {
                                selectedPrice = product.prices?.find(p => p.id === priceId);
                              }

                              if (selectedPrice) {
                                // Obtener el valor del precio manejando diferentes formatos
                                const priceValue = selectedPrice.amount !== undefined && selectedPrice.amount !== null
                                  ? (typeof selectedPrice.amount === 'number' ? selectedPrice.amount : parseFloat(selectedPrice.amount))
                                  : selectedPrice.price !== undefined && selectedPrice.price !== null
                                    ? (typeof selectedPrice.price === 'number' ? selectedPrice.price : parseFloat(selectedPrice.price))
                                    : 0;

                                updateRow(rowIndex, 'precio', String(priceValue));
                                setRows(prevRows => {
                                  const newRows = [...prevRows];
                                  const r = { ...newRows[rowIndex] };
                                  r.priceId = priceId;
                                  newRows[rowIndex] = calculateRowTotals(r);
                                  return newRows;
                                });
                              }
                            }}
                            canSelectPrice={true}
                            disabled={false}
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => deleteRow(rowIndex)}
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
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Dropdown de autocompletado de productos con Portal */}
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
            backgroundColor: 'var(--md-background-primary)',
            border: '2px solid var(--md-primary-500)',
            borderRadius: '4px',
            boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
            maxHeight: '300px',
            overflowY: 'auto',
            padding: '8px 0'
          }}
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => e.stopPropagation()}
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

      {/* Dropdowns de Clave SAT con Portal */}
      {Object.entries(showClaveSATDropdown).map(([rowIndexStr, isOpen]) => {
        if (!isOpen) return null;
        const rowIndex = parseInt(rowIndexStr);
        const results = claveSATResults[rowIndex] || [];
        const position = claveSATDropdownPosition[rowIndex];
        if (!position || results.length === 0) return null;

        return createPortal(
          <div
            key={`clave-sat-${rowIndex}`}
            className={styles.dropdown}
            style={{
              position: 'fixed',
              top: `${position.top}px`,
              left: `${position.left}px`,
              width: `${Math.max(position.width, 300)}px`,
              zIndex: 10000,
              backgroundColor: 'var(--md-background-primary)',
              border: '2px solid var(--md-primary-500)',
              borderRadius: '4px',
              boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
              maxHeight: '300px',
              overflowY: 'auto',
              padding: '8px 0'
            }}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => e.stopPropagation()}
          >
            {results.map((option, index) => (
              <div
                key={`${option.code}-${index}`}
                className={`${styles.dropdownItem} ${(selectedClaveSATIndex[rowIndex] || 0) === index ? styles.selected : ''}`}
                onClick={() => {
                  selectClaveSAT(option, rowIndex);
                }}
                onMouseEnter={() => setSelectedClaveSATIndex(prev => ({ ...prev, [rowIndex]: index }))}
              >
                <div className={styles.productName}>{option.code}</div>
                <div className={styles.productDetails}>
                  <span>{option.label}</span>
                </div>
              </div>
            ))}
          </div>,
          document.body
        );
      })}

      {/* Dropdowns de Clave Unidad con Portal */}
      {Object.entries(showClaveUnidadDropdown).map(([rowIndexStr, isOpen]) => {
        if (!isOpen) return null;
        const rowIndex = parseInt(rowIndexStr);
        const results = claveUnidadResults[rowIndex] || [];
        const position = claveUnidadDropdownPosition[rowIndex];
        if (!position || results.length === 0) return null;

        return createPortal(
          <div
            key={`clave-unidad-${rowIndex}`}
            className={styles.dropdown}
            style={{
              position: 'fixed',
              top: `${position.top}px`,
              left: `${position.left}px`,
              width: `${Math.max(position.width, 300)}px`,
              zIndex: 10000,
              backgroundColor: 'var(--md-background-primary)',
              border: '2px solid var(--md-primary-500)',
              borderRadius: '4px',
              boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
              maxHeight: '300px',
              overflowY: 'auto',
              padding: '8px 0'
            }}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => e.stopPropagation()}
          >
            {results.map((option, index) => (
              <div
                key={`${option.code}-${index}`}
                className={`${styles.dropdownItem} ${(selectedClaveUnidadIndex[rowIndex] || 0) === index ? styles.selected : ''}`}
                onClick={() => {
                  selectClaveUnidad(option, rowIndex);
                }}
                onMouseEnter={() => setSelectedClaveUnidadIndex(prev => ({ ...prev, [rowIndex]: index }))}
              >
                <div className={styles.productName}>{option.code}</div>
                <div className={styles.productDetails}>
                  <span>{option.label}</span>
                </div>
              </div>
            ))}
          </div>,
          document.body
        );
      })}

      {/* Tooltips de fórmulas con Portal */}
      {Object.entries(formulaTooltipPosition).map(([key, position]) => {
        const [rowIndex, field] = key.split('-');
        const isVisible = focusedCell.row === parseInt(rowIndex) && focusedCell.col === field;
        if (!isVisible) return null;

        return createPortal(
          <div
            key={key}
            style={{
              position: 'fixed',
              top: `${position.top - 60}px`,
              left: `${position.left}px`,
              width: `${Math.min(position.width, 300)}px`,
              zIndex: 10001,
              pointerEvents: 'none'
            }}
          >
            <FormulaTooltip show={true} position="bottom" />
          </div>,
          document.body
        );
      })}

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

export default InvoiceConceptsTable;
