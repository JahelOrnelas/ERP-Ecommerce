import { useState, useRef, useEffect, useCallback, forwardRef } from 'react';
import { Search, User, X, RefreshCw, Phone, Mail, DollarSign, Shield, Plus, AlertCircle, RotateCcw } from 'lucide-react';
import { useCustomers } from '../../../hooks/useCustomers';
import QuickCreateCustomer from './QuickCreateCustomer';
import styles from './CustomerSearchInput.module.css';

const CustomerSearchInput = forwardRef(({
  label = "Cliente",
  value = "",
  onChange,
  onCustomerSelect,
  placeholder = "Buscar cliente...",
  required = false,
  onExposeOpenModal,
  disableAutoSelect = false
}, ref) => {
  const [showModal, setShowModal] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isFocused, setIsFocused] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [defaultCustomer, setDefaultCustomer] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);

  const searchInputRef = useRef(null);
  const inputRef = useRef(null);
  const debounceTimeoutRef = useRef(null);

  // Hook real para búsqueda de clientes
  const {
    customers,
    loading,
    error,
    fetchCustomers,
    createCustomer
  } = useCustomers({
    search: searchTerm,
    page: 1,
    limit: 20,
    autoFetch: false // No cargar automáticamente, controlamos manualmente
  });

  // Cargar cliente por defecto "PÚBLICO GENERAL" al montar
  useEffect(() => {
    const loadDefaultCustomer = async () => {
      try {
        const response = await fetch('/api/customers?search=PÚBLICO GENERAL&limit=50');
        if (response.ok) {
          const data = await response.json();
          const publicCustomer = data.customers.find(c => c.isSystem && !c.deletedAt);
          if (publicCustomer) {
            setDefaultCustomer(publicCustomer);
            // Si no hay valor actual, no está deshabilitado el auto-select, y hay callback,
            // establecer el cliente por defecto
            if (!value && onCustomerSelect && !disableAutoSelect) {
              onCustomerSelect(publicCustomer);
            }
          }
        }
      } catch (error) {
        console.error('Error cargando cliente por defecto:', error);
      }
    };
    loadDefaultCustomer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disableAutoSelect]);

  // Función de búsqueda con debouncing
  const debouncedSearch = useCallback((query) => {
    if (debounceTimeoutRef.current) {
      clearTimeout(debounceTimeoutRef.current);
    }

    debounceTimeoutRef.current = setTimeout(() => {
      if (query.trim()) {
        fetchCustomers({ search: query.trim(), page: 1, limit: 20 });
      } else {
        // Si el query está vacío, buscar el cliente por defecto
        if (defaultCustomer) {
          fetchCustomers({ search: 'PÚBLICO GENERAL', page: 1, limit: 20 });
        }
      }
    }, 300);
  }, [fetchCustomers, defaultCustomer]);

  // Actualizar búsqueda cuando cambia el término
  useEffect(() => {
    if (showModal) {
      debouncedSearch(searchTerm);
    }
  }, [searchTerm, showModal, debouncedSearch]);

  // Abrir modal de búsqueda
  const openSearchModal = () => {
    setShowModal(true);
    setSearchTerm('');
    setSelectedIndex(0);
    // Cargar clientes iniciales (mostrar algunos por defecto)
    if (defaultCustomer) {
      fetchCustomers({ search: '', page: 1, limit: 20 });
    }
    setTimeout(() => {
      searchInputRef.current?.focus();
    }, 100);
  };

  // Cerrar modal
  const closeModal = () => {
    setShowModal(false);
    setSearchTerm('');
    if (debounceTimeoutRef.current) {
      clearTimeout(debounceTimeoutRef.current);
    }
    setTimeout(() => {
      inputRef.current?.focus();
    }, 100);
  };

  // Seleccionar cliente
  const selectCustomer = (customer) => {
    if (onChange) {
      onChange(customer.name);
    }
    if (onCustomerSelect) {
      onCustomerSelect(customer);
    }
    closeModal();
  };

  // Manejar búsqueda
  const handleSearch = (e) => {
    const query = e.target.value;
    setSearchTerm(query);
    setSelectedIndex(0);
  };

  // Formatear moneda
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format(amount || 0);
  };

  // Manejar creación de cliente
  const handleCustomerCreated = (newCustomer) => {
    // Seleccionar el nuevo cliente automáticamente
    selectCustomer(newCustomer);
    setShowCreateForm(false);
    // Recargar lista de clientes
    fetchCustomers({ search: searchTerm || '', page: 1, limit: 20 });
  };

  // Manejar reactivación de cliente eliminado
  const handleReactivateCustomer = async (customerId, e) => {
    e.stopPropagation(); // Prevenir que se seleccione el cliente al hacer click
    
    try {
      const response = await fetch(`/api/customers/${customerId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'reactivate' }),
      });

      if (response.ok) {
        // Recargar lista de clientes
        fetchCustomers({ search: searchTerm || '', page: 1, limit: 20 });
      } else {
        const data = await response.json();
        alert(data.error || 'Error al reactivar el cliente');
      }
    } catch (error) {
      console.error('Error al reactivar cliente:', error);
      alert('Error al reactivar el cliente');
    }
  };

  // Navegación con teclado en modal
  const handleModalKeyDown = (e) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex(prev =>
          prev < customers.length - 1 ? prev + 1 : 0
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex(prev =>
          prev > 0 ? prev - 1 : customers.length - 1
        );
        break;
      case 'Enter':
        e.preventDefault();
        if (customers[selectedIndex] && !customers[selectedIndex].deletedAt) {
          selectCustomer(customers[selectedIndex]);
        }
        break;
      case 'Escape':
        closeModal();
        break;
    }
  };

  // Manejar teclado en el input principal
  const handleInputKeyDown = (e) => {
    switch (e.key) {
      case 'F2':
        e.preventDefault();
        openSearchModal();
        break;
      case 'Enter':
        e.preventDefault();
        // Si hay texto, intentar buscar coincidencia exacta
        if (value.trim()) {
          const exactMatch = customers.find(customer =>
            customer.name?.toLowerCase() === value.toLowerCase() && !customer.deletedAt
          );
          if (exactMatch && onCustomerSelect) {
            onCustomerSelect(exactMatch);
          }
        }
        break;
    }
  };

  // Exponer función global para F2
  useEffect(() => {
    window.openCustomerSearch = openSearchModal;
    return () => {
      delete window.openCustomerSearch;
    };
  }, []);

  useEffect(() => {
    if (onExposeOpenModal) {
      onExposeOpenModal(openSearchModal);
    }
  }, [onExposeOpenModal, openSearchModal]);

  // Scroll automático en la lista
  useEffect(() => {
    if (showModal && customers.length > 0) {
      const selectedElement = document.querySelector(`.${styles.customerItem}.${styles.customerItemActive}`);
      if (selectedElement) {
        selectedElement.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedIndex, showModal, customers]);

  const inputClasses = `${styles.input} ${isFocused ? styles.inputFocused : ''} ${required ? styles.required : ''}`;
  const labelClasses = `${styles.label} ${(isFocused || value) ? styles.labelFloating : ''}`;

  return (
    <div className={styles.container}>
      <div className={styles.inputContainer}>
        <User className={styles.icon} size={20} />
        <input
          ref={ref || inputRef}
          className={inputClasses}
          type="text"
          value={value}
          onChange={(e) => onChange && onChange(e.target.value)}
          onKeyDown={handleInputKeyDown}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          placeholder={isFocused ? placeholder : ''}
          autoComplete="off"
          data-customer-input="true"
        />
        <label className={labelClasses}>
          {label} {required && <span className={styles.required}>*</span>}
        </label>
        <button
          type="button"
          className={styles.searchButton}
          onClick={openSearchModal}
          title="Buscar cliente (F2)"
        >
          <Search size={16} />
        </button>
      </div>

      {/* Modal de búsqueda - igual que TicketsConcept */}
      {showModal && (
        <div className={styles.searchOverlay} onClick={closeModal}>
          <div className={styles.searchModal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.searchHeader}>
              <h4>
                <User size={20} />
                Buscar Cliente
              </h4>
              <button
                className={styles.closeButton}
                onClick={closeModal}
                title="Cerrar (Esc)"
              >
                ×
              </button>
            </div>

            <div className={styles.searchInputContainer}>
              <Search className={styles.searchIcon} size={16} />
              <input
                ref={searchInputRef}
                className={styles.searchInput}
                type="text"
                value={searchTerm}
                onChange={handleSearch}
                onKeyDown={handleModalKeyDown}
                placeholder="Buscar por nombre, email o teléfono..."
                autoComplete="off"
              />
            </div>

            {showCreateForm ? (
              <div className={styles.createFormContainer}>
                <QuickCreateCustomer
                  onCustomerCreated={handleCustomerCreated}
                  onCancel={() => setShowCreateForm(false)}
                />
              </div>
            ) : (
              <>
                <div className={styles.searchResults}>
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
                    customers.map((customer, index) => {
                      const isDeleted = customer.deletedAt !== null && customer.deletedAt !== undefined;
                      
                      return (
                        <div
                          key={customer.id}
                          className={`${styles.customerItem} ${index === selectedIndex ? styles.customerItemActive : ''} ${customer.isSystem ? styles.systemCustomer : ''} ${isDeleted ? styles.deletedCustomer : ''}`}
                          onClick={() => !isDeleted && selectCustomer(customer)}
                        >
                          <div className={styles.customerInfo}>
                            <div className={styles.customerName}>
                              {customer.isSystem && <Shield size={14} className={styles.systemIcon} />}
                              <User size={14} />
                              {customer.name}
                              {isDeleted && (
                                <span className={styles.deletedBadge} title="Cuenta eliminada">
                                  <AlertCircle size={12} />
                                  Eliminado
                                </span>
                              )}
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
                              {customer.totalSales !== undefined && customer.totalSales > 0 && (
                                <span className={styles.salesDetail}>
                                  <DollarSign size={12} />
                                  {formatCurrency(customer.totalSales)} en compras
                                </span>
                              )}
                            </div>
                          </div>
                          {isDeleted && (
                            <button
                              className={styles.reactivateButton}
                              onClick={(e) => handleReactivateCustomer(customer.id, e)}
                              title="Reactivar cuenta"
                            >
                              <RotateCcw size={14} />
                              Reactivar
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
                <div className={styles.createButtonContainer}>
                  <button
                    className={styles.createButton}
                    onClick={() => setShowCreateForm(true)}
                    type="button"
                  >
                    <Plus size={16} />
                    Crear Nuevo Cliente
                  </button>
                </div>
              </>
            )}

            <div className={styles.modalFooter}>
              <div className={styles.shortcuts}>
                <span><kbd>↑↓</kbd> Navegar</span>
                <span><kbd>Enter</kbd> Seleccionar</span>
                <span><kbd>Esc</kbd> Cerrar</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

CustomerSearchInput.displayName = 'CustomerSearchInput';

export default CustomerSearchInput;
