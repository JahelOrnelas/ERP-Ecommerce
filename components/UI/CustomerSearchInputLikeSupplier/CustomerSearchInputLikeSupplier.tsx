import { useState, useRef, useEffect, useCallback, forwardRef } from 'react';
import { createPortal } from 'react-dom';
import { Search, User, X, Phone, Mail } from 'lucide-react';
import { useCustomers } from '../../../hooks/useCustomers';
import styles from './CustomerSearchInputLikeSupplier.module.css';

interface Customer {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  taxId?: string | null;
}

interface CustomerSearchInputLikeSupplierProps {
  label?: string;
  value?: string;
  onChange?: (value: string) => void;
  onCustomerSelect?: (customer: Customer | null) => void;
  placeholder?: string;
  required?: boolean;
}

const CustomerSearchInputLikeSupplier = forwardRef<HTMLInputElement, CustomerSearchInputLikeSupplierProps>(({
  label = "Cliente",
  value = "",
  onChange,
  onCustomerSelect,
  placeholder = "Buscar cliente...",
  required = false
}, ref) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isFocused, setIsFocused] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [dropdownPosition, setDropdownPosition] = useState<{ top: number; left: number; width: number } | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const debounceTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const blurTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Hook real para búsqueda de clientes
  const {
    customers,
    loading,
    error,
    fetchCustomers
  } = useCustomers({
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
        fetchCustomers({ search: trimmedQuery, page: 1, limit: 20 });
        setShowDropdown(true);
        setSelectedIndex(0);
      } else {
        // Si hay menos de 3 caracteres, ocultar dropdown
        setShowDropdown(false);
        setSelectedIndex(0);
      }
    }, 300); // Debounce de 300ms para evitar spamear el endpoint
  }, [fetchCustomers]);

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

  // Manejar cambio en el input (solo si no hay cliente seleccionado)
  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (selectedCustomer) return; // No permitir escribir si hay cliente seleccionado

    const newValue = e.target.value;
    setSearchTerm(newValue);
    if (onChange) {
      onChange(newValue);
    }
    debouncedSearch(newValue);
  }, [onChange, debouncedSearch, selectedCustomer]);

  // Manejar focus
  const handleFocus = useCallback(() => {
    if (selectedCustomer) return; // No permitir focus si hay cliente seleccionado
    setIsFocused(true);
    // Solo mostrar dropdown si hay al menos 3 caracteres y resultados
    if (searchTerm.trim().length >= 3 && customers.length > 0) {
      setShowDropdown(true);
    }
  }, [searchTerm, customers.length, selectedCustomer]);

  // Manejar blur
  const handleBlur = useCallback(() => {
    setIsFocused(false);
    // Delay para permitir clicks en el dropdown
    blurTimeoutRef.current = setTimeout(() => {
      setShowDropdown(false);
      setSelectedIndex(0);
    }, 200);
  }, []);

  // Seleccionar cliente
  const selectCustomer = useCallback((customer: Customer) => {
    setSelectedCustomer(customer);
    setSearchTerm('');
    setShowDropdown(false);
    setSelectedIndex(0);

    if (onChange) {
      onChange(customer.name);
    }
    if (onCustomerSelect) {
      onCustomerSelect(customer);
    }

    // Limpiar timeout de blur
    if (blurTimeoutRef.current) {
      clearTimeout(blurTimeoutRef.current);
      blurTimeoutRef.current = null;
    }
  }, [onChange, onCustomerSelect]);

  // Desasignar cliente
  const clearCustomer = useCallback(() => {
    setSelectedCustomer(null);
    setSearchTerm('');
    setShowDropdown(false);
    setSelectedIndex(0);

    if (onChange) {
      onChange('');
    }
    if (onCustomerSelect) {
      onCustomerSelect(null);
    }

    // Enfocar el input después de limpiar
    setTimeout(() => {
      const input = (ref && typeof ref !== 'function' && ref.current) || inputRef.current;
      if (input) {
        input.focus();
      }
    }, 50);
  }, [onChange, onCustomerSelect, ref]);

  // Manejar teclado
  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (showDropdown && customers.length > 0) {
      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setSelectedIndex(prev => Math.min(prev + 1, customers.length - 1));
          break;
        case 'ArrowUp':
          e.preventDefault();
          setSelectedIndex(prev => Math.max(prev - 1, 0));
          break;
        case 'Enter':
          e.preventDefault();
          if (customers[selectedIndex]) {
            selectCustomer(customers[selectedIndex]);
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
  }, [showDropdown, customers, selectedIndex, selectCustomer, ref, handleFocus]);

  // Scroll automático en la lista
  useEffect(() => {
    if (showDropdown && customers.length > 0 && dropdownRef.current) {
      const selectedElement = dropdownRef.current.querySelector(`[data-index="${selectedIndex}"]`);
      if (selectedElement) {
        selectedElement.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedIndex, showDropdown, customers.length]);

  // Exponer función global para F2
  useEffect(() => {
    const handleGlobalF2 = (e: KeyboardEvent) => {
      if (e.key === 'F2' && document.activeElement?.getAttribute('data-customer-input-supplier') === 'true') {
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

  // Sincronizar selectedCustomer cuando onCustomerSelect se llama externamente
  useEffect(() => {
    // Si el valor cambia a vacío y hay un cliente seleccionado, limpiarlo
    if (!value && selectedCustomer) {
      setSelectedCustomer(null);
    }
  }, [value, selectedCustomer]);

  const inputClasses = `${styles.input} ${isFocused ? styles.inputFocused : ''} ${selectedCustomer ? styles.inputDisabled : ''}`;
  const labelClasses = `${styles.label} ${(isFocused || value || selectedCustomer) ? styles.labelFloating : ''}`;

  return (
    <div className={styles.container}>
      <div className={styles.inputContainer}>
        <User className={styles.icon} size={20} />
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
          value={selectedCustomer ? selectedCustomer.name : value}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholder={!selectedCustomer && isFocused ? (placeholder || 'Escribe al menos 3 caracteres...') : ''}
          autoComplete="off"
          data-customer-input-supplier="true"
          disabled={!!selectedCustomer}
          readOnly={!!selectedCustomer}
        />
        <label className={labelClasses}>
          {label} {required && <span className={styles.required}>*</span>}
        </label>
        {selectedCustomer ? (
          <button
            type="button"
            className={styles.clearButton}
            onClick={clearCustomer}
            title="Quitar cliente"
          >
            <X size={16} />
          </button>
        ) : (
          <button
            type="button"
            className={styles.searchButton}
            onClick={handleFocus}
            title="Buscar cliente (F2)"
          >
            <Search size={16} />
          </button>
        )}
      </div>

      {/* Dropdown renderizado con Portal */}
      {showDropdown && dropdownPosition && (customers.length > 0 || loading) && createPortal(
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
              <p>Buscando clientes...</p>
            </div>
          ) : error ? (
            <div className={styles.noResults}>
              <User size={48} className={styles.emptyIcon} />
              <p>Error al buscar clientes: {error}</p>
            </div>
          ) : customers.length === 0 ? (
            <div className={styles.noResults}>
              <User size={48} className={styles.emptyIcon} />
              <p>No se encontraron clientes</p>
              {searchTerm.trim() && (
                <p className={styles.noResultsHint}>
                  Intenta buscar por nombre, teléfono o correo electrónico
                </p>
              )}
            </div>
          ) : (
            customers.map((customer, index) => (
              <div
                key={customer.id}
                data-index={index}
                className={`${styles.dropdownItem} ${index === selectedIndex ? styles.selected : ''}`}
                onClick={() => {
                  if (blurTimeoutRef.current) {
                    clearTimeout(blurTimeoutRef.current);
                    blurTimeoutRef.current = null;
                  }
                  selectCustomer(customer);
                }}
                onMouseEnter={() => setSelectedIndex(index)}
              >
                <div className={styles.customerInfo}>
                  <div className={styles.customerName}>
                    <User size={14} />
                    {customer.name}
                  </div>
                  <div className={styles.customerDetails}>
                    {customer.phone && (
                      <span className={styles.phoneDetail}>
                        <Phone size={12} />
                        {customer.phone}
                      </span>
                    )}
                    {customer.email && (
                      <span className={styles.emailDetail}>
                        <Mail size={12} />
                        {customer.email}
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

CustomerSearchInputLikeSupplier.displayName = 'CustomerSearchInputLikeSupplier';

export default CustomerSearchInputLikeSupplier;
