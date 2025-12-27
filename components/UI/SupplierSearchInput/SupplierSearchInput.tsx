import { useState, useRef, useEffect, useCallback, forwardRef } from 'react';
import { createPortal } from 'react-dom';
import { Search, Truck, X, Phone, Mail } from 'lucide-react';
import { useSuppliers } from '../../../hooks/useSuppliers';
import styles from './SupplierSearchInput.module.css';

interface Supplier {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  contactName?: string | null;
}

interface SupplierSearchInputProps {
  label?: string;
  value?: string;
  onChange?: (value: string) => void;
  onSupplierSelect?: (supplier: Supplier | null) => void;
  placeholder?: string;
  required?: boolean;
}

const SupplierSearchInput = forwardRef<HTMLInputElement, SupplierSearchInputProps>(({
  label = "Proveedor",
  value = "",
  onChange,
  onSupplierSelect,
  placeholder = "Buscar proveedor...",
  required = false
}, ref) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isFocused, setIsFocused] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [dropdownPosition, setDropdownPosition] = useState<{ top: number; left: number; width: number } | null>(null);
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const debounceTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const blurTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Hook real para búsqueda de proveedores
  const {
    suppliers,
    loading,
    error,
    fetchSuppliers
  } = useSuppliers({
    search: searchTerm,
    page: 1,
    limit: 20,
    autoFetch: false // No cargar automáticamente, controlamos manualmente
  });

  // Función de búsqueda con debouncing (mínimo 3 caracteres)
  const debouncedSearch = useCallback((query: string) => {
    if (debounceTimeoutRef.current) {
      clearTimeout(debounceTimeoutRef.current);
    }
    
    debounceTimeoutRef.current = setTimeout(() => {
      const trimmedQuery = query.trim();
      
      if (trimmedQuery.length >= 3) {
        // Solo buscar si hay al menos 3 caracteres
        fetchSuppliers({ search: trimmedQuery, page: 1, limit: 20 });
        setShowDropdown(true);
        setSelectedIndex(0);
      } else {
        // Si hay menos de 3 caracteres, ocultar dropdown
        setShowDropdown(false);
        setSelectedIndex(0);
      }
    }, 300); // Debounce de 300ms para evitar spamear el endpoint
  }, [fetchSuppliers]);

  // Actualizar posición del dropdown
  const updateDropdownPosition = useCallback(() => {
    const input = (ref && typeof ref !== 'function' && ref.current) || inputRef.current;
    if (input && showDropdown) {
      requestAnimationFrame(() => {
        const rect = input.getBoundingClientRect();
        if (rect && rect.width > 0 && rect.height > 0) {
          const left = Math.max(0, rect.left);
          const top = rect.bottom + 4;
          const maxWidth = window.innerWidth - left - 20;
          const width = Math.min(rect.width, maxWidth, 500);

          setDropdownPosition({
            top: top,
            left: left,
            width: Math.max(width, 300)
          });
        }
      });
    }
  }, [showDropdown, ref]);

  // Actualizar posición cuando cambia el estado
  useEffect(() => {
    if (showDropdown) {
      updateDropdownPosition();

      const handleUpdate = () => {
        updateDropdownPosition();
      };

      window.addEventListener('scroll', handleUpdate, true);
      window.addEventListener('resize', handleUpdate);

      return () => {
        window.removeEventListener('scroll', handleUpdate, true);
        window.removeEventListener('resize', handleUpdate);
      };
    } else {
      setDropdownPosition(null);
    }
  }, [showDropdown, updateDropdownPosition]);

  // Manejar cambio en el input (solo si no hay proveedor seleccionado)
  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (selectedSupplier) return; // No permitir escribir si hay proveedor seleccionado
    
    const newValue = e.target.value;
    setSearchTerm(newValue);
    if (onChange) {
      onChange(newValue);
    }
    debouncedSearch(newValue);
  }, [onChange, debouncedSearch, selectedSupplier]);

  // Manejar focus
  const handleFocus = useCallback(() => {
    if (selectedSupplier) return; // No permitir focus si hay proveedor seleccionado
    setIsFocused(true);
    // Solo mostrar dropdown si hay al menos 3 caracteres y resultados
    if (searchTerm.trim().length >= 3 && suppliers.length > 0) {
      setShowDropdown(true);
    }
  }, [searchTerm, suppliers.length, selectedSupplier]);

  // Manejar blur
  const handleBlur = useCallback(() => {
    setIsFocused(false);
    // Delay para permitir clicks en el dropdown
    blurTimeoutRef.current = setTimeout(() => {
      setShowDropdown(false);
      setSelectedIndex(0);
    }, 200);
  }, []);

  // Seleccionar proveedor
  const selectSupplier = useCallback((supplier: Supplier) => {
    setSelectedSupplier(supplier);
    setSearchTerm('');
    setShowDropdown(false);
    setSelectedIndex(0);
    
    if (onChange) {
      onChange(supplier.name);
    }
    if (onSupplierSelect) {
      onSupplierSelect(supplier);
    }
    
    // Limpiar timeout de blur
    if (blurTimeoutRef.current) {
      clearTimeout(blurTimeoutRef.current);
      blurTimeoutRef.current = null;
    }
  }, [onChange, onSupplierSelect]);

  // Desasignar proveedor
  const clearSupplier = useCallback(() => {
    setSelectedSupplier(null);
    setSearchTerm('');
    setShowDropdown(false);
    setSelectedIndex(0);
    
    if (onChange) {
      onChange('');
    }
    if (onSupplierSelect) {
      onSupplierSelect(null);
    }
    
    // Enfocar el input después de limpiar
    setTimeout(() => {
      const input = (ref && typeof ref !== 'function' && ref.current) || inputRef.current;
      if (input) {
        input.focus();
      }
    }, 50);
  }, [onChange, onSupplierSelect, ref]);

  // Manejar teclado
  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (showDropdown && suppliers.length > 0) {
      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setSelectedIndex(prev => Math.min(prev + 1, suppliers.length - 1));
          break;
        case 'ArrowUp':
          e.preventDefault();
          setSelectedIndex(prev => Math.max(prev - 1, 0));
          break;
        case 'Enter':
          e.preventDefault();
          if (suppliers[selectedIndex]) {
            selectSupplier(suppliers[selectedIndex]);
          }
          break;
        case 'Escape':
          e.preventDefault();
          setShowDropdown(false);
          setSelectedIndex(0);
          break;
      }
    } else if (e.key === 'F2') {
      e.preventDefault();
      const input = (ref && typeof ref !== 'function' && ref.current) || inputRef.current;
      if (input) {
        input.focus();
        handleFocus();
      }
    }
  }, [showDropdown, suppliers, selectedIndex, selectSupplier, ref, handleFocus]);

  // Scroll automático en la lista
  useEffect(() => {
    if (showDropdown && suppliers.length > 0 && dropdownRef.current) {
      const selectedElement = dropdownRef.current.querySelector(`[data-index="${selectedIndex}"]`);
      if (selectedElement) {
        selectedElement.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedIndex, showDropdown, suppliers.length]);

  // Exponer función global para F2
  useEffect(() => {
    const handleGlobalF2 = (e: KeyboardEvent) => {
      if (e.key === 'F2' && document.activeElement?.getAttribute('data-supplier-input') === 'true') {
        e.preventDefault();
        const input = (ref && typeof ref !== 'function' && ref.current) || inputRef.current;
        if (input) {
          input.focus();
          handleFocus();
        }
      }
    };

    window.addEventListener('keydown', handleGlobalF2);
    return () => {
      window.removeEventListener('keydown', handleGlobalF2);
    };
  }, [ref, handleFocus]);

  // Sincronizar selectedSupplier cuando onSupplierSelect se llama externamente
  // Esto maneja el caso cuando el padre pasa un proveedor seleccionado
  useEffect(() => {
    // Si el valor cambia a vacío y hay un proveedor seleccionado, limpiarlo
    if (!value && selectedSupplier) {
      setSelectedSupplier(null);
    }
  }, [value, selectedSupplier]);

  const inputClasses = `${styles.input} ${isFocused ? styles.inputFocused : ''} ${selectedSupplier ? styles.inputDisabled : ''}`;
  const labelClasses = `${styles.label} ${(isFocused || value || selectedSupplier) ? styles.labelFloating : ''}`;

  return (
    <div className={styles.container}>
      <div className={styles.inputContainer}>
        <Truck className={styles.icon} size={20} />
        <input
          ref={(node) => {
            inputRef.current = node;
            if (typeof ref === 'function') {
              ref(node);
            } else if (ref) {
              (ref as React.MutableRefObject<HTMLInputElement | null>).current = node;
            }
          }}
          className={inputClasses}
          type="text"
          value={selectedSupplier ? selectedSupplier.name : value}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholder={!selectedSupplier && isFocused ? (placeholder || 'Escribe al menos 3 caracteres...') : ''}
          autoComplete="off"
          data-supplier-input="true"
          disabled={!!selectedSupplier}
          readOnly={!!selectedSupplier}
        />
        <label className={labelClasses}>
          {label} {required && <span className={styles.required}>*</span>}
        </label>
        {selectedSupplier ? (
          <button
            type="button"
            className={styles.clearButton}
            onClick={clearSupplier}
            title="Quitar proveedor"
          >
            <X size={16} />
          </button>
        ) : (
          <button
            type="button"
            className={styles.searchButton}
            onClick={handleFocus}
            title="Buscar proveedor (F2)"
          >
            <Search size={16} />
          </button>
        )}
      </div>

      {/* Dropdown renderizado con Portal */}
      {showDropdown && dropdownPosition && (suppliers.length > 0 || loading) && createPortal(
        <div
          ref={dropdownRef}
          className={styles.dropdown}
          style={{
            position: 'fixed',
            top: `${dropdownPosition.top}px`,
            left: `${dropdownPosition.left}px`,
            width: `${dropdownPosition.width}px`,
            zIndex: 10000,
          }}
          onMouseDown={(e) => {
            e.preventDefault();
          }}
          onClick={(e) => {
            e.stopPropagation();
          }}
        >
          {loading ? (
            <div className={styles.loading}>
              <div className={styles.spinner}></div>
              <p>Buscando proveedores...</p>
            </div>
          ) : error ? (
            <div className={styles.noResults}>
              <Truck size={48} className={styles.emptyIcon} />
              <p>Error al buscar proveedores: {error}</p>
            </div>
          ) : suppliers.length === 0 ? (
            <div className={styles.noResults}>
              <Truck size={48} className={styles.emptyIcon} />
              <p>No se encontraron proveedores</p>
              {searchTerm.trim() && (
                <p className={styles.noResultsHint}>
                  Intenta buscar por nombre, teléfono o correo electrónico
                </p>
              )}
            </div>
          ) : (
            suppliers.map((supplier, index) => (
              <div
                key={supplier.id}
                data-index={index}
                className={`${styles.dropdownItem} ${index === selectedIndex ? styles.selected : ''}`}
                onClick={() => {
                  if (blurTimeoutRef.current) {
                    clearTimeout(blurTimeoutRef.current);
                    blurTimeoutRef.current = null;
                  }
                  selectSupplier(supplier);
                }}
                onMouseEnter={() => setSelectedIndex(index)}
              >
                <div className={styles.supplierInfo}>
                  <div className={styles.supplierName}>
                    <Truck size={14} />
                    {supplier.name}
                  </div>
                  <div className={styles.supplierDetails}>
                    {supplier.contactName && (
                      <span className={styles.contactDetail}>
                        Contacto: {supplier.contactName}
                      </span>
                    )}
                    {supplier.phone && (
                      <span className={styles.phoneDetail}>
                        <Phone size={12} />
                        {supplier.phone}
                      </span>
                    )}
                    {supplier.email && (
                      <span className={styles.emailDetail}>
                        <Mail size={12} />
                        {supplier.email}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>,
        document.body
      )}
    </div>
  );
});

SupplierSearchInput.displayName = 'SupplierSearchInput';

export default SupplierSearchInput;
