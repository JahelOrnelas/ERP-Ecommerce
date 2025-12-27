import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown } from 'lucide-react';
import styles from './PriceListSelector.module.css';

const PriceListSelector = ({
  label,
  value = [],
  onChange,
  error,
  placeholder = "Selecciona listas de precios",
  required = false,
  disabled = false,
  multiple = false,
  showPrices = false,
  showMargin = false,
  productPrices = [],
  cost = 0
}) => {
  const [priceLists, setPriceLists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const dropdownRef = useRef(null);

  // Cargar listas de precios disponibles
  useEffect(() => {
    const fetchPriceLists = async () => {
      try {
        setLoading(true);
        const response = await fetch('/api/price-lists?isActive=true');
        const data = await response.json();

        if (response.ok) {
          setPriceLists(data.priceLists || []);
        } else {
          console.error('Error al cargar listas de precios:', data.error);
        }
      } catch (error) {
        console.error('Error al cargar listas de precios:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchPriceLists();
  }, []);

  // Cerrar dropdown al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const filteredPriceLists = priceLists.filter(list =>
    list.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleSelect = (priceList) => {
    if (disabled) return;

    if (multiple) {
      const isSelected = value.some(v => v.priceListId === priceList.id);
      let newValue;

      if (isSelected) {
        // Remover de la selección
        newValue = value.filter(v => v.priceListId !== priceList.id);
      } else {
        // Agregar a la selección
        const existingPrice = productPrices.find(pp => pp.priceList.id === priceList.id);
        newValue = [...value, {
          priceListId: priceList.id,
          priceList: priceList,
          price: existingPrice ? existingPrice.price : ''
        }];
      }
      onChange(newValue);
    } else {
      onChange([{
        priceListId: priceList.id,
        priceList: priceList,
        price: productPrices.find(pp => pp.priceList.id === priceList.id)?.price || ''
      }]);
      setIsOpen(false);
    }
  };

  const handlePriceChange = (priceListId, newPrice) => {
    if (disabled) return;

    const newValue = value.map(item => {
      if (item.priceListId === priceListId) {
        return { ...item, price: newPrice };
      }
      return item;
    });
    onChange(newValue);
  };

  const removePriceList = (priceListId) => {
    if (disabled) return;

    const newValue = value.filter(item => item.priceListId !== priceListId);
    onChange(newValue);
  };

  const getDisplayText = () => {
    if (value.length === 0) return placeholder;
    if (value.length === 1) return value[0].priceList.name;
    return `${value.length} listas seleccionadas`;
  };

  const getSelectedPriceLists = () => {
    return value.map(item => priceLists.find(list => list.id === item.priceListId)).filter(Boolean);
  };

  const calculateMargin = (price) => {
    if (!cost || cost <= 0 || !price || price <= 0) return 0;
    return ((price - cost) / price) * 100;
  };

  const calculateProfit = (price) => {
    if (!cost || cost <= 0 || !price || price <= 0) return 0;
    return price - cost;
  };

  return (
    <div className={styles.container}>
      {label && (
        <label className={styles.label}>
          {label}
          {required && <span className={styles.required}>*</span>}
        </label>
      )}

      {/* Selector principal */}
      <div className={styles.selector} ref={dropdownRef}>
        <button
          type="button"
          className={`${styles.trigger} ${error ? styles.error : ''} ${disabled ? styles.disabled : ''}`}
          onClick={() => !disabled && setIsOpen(!isOpen)}
          disabled={disabled}
        >
          <span className={styles.triggerText}>{getDisplayText()}</span>
          <ChevronDown size={16} className={`${styles.chevron} ${isOpen ? styles.open : ''}`} />
        </button>

        {/* Dropdown */}
        {isOpen && (
          <div className={styles.dropdown}>
            {loading ? (
              <div className={styles.loading}>Cargando listas de precios...</div>
            ) : (
              <>
                {/* Buscador */}
                <div className={styles.searchContainer}>
                  <input
                    type="text"
                    placeholder="Buscar listas de precios..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className={styles.searchInput}
                  />
                </div>

                {/* Lista de opciones */}
                <div className={styles.options}>
                  {filteredPriceLists.length === 0 ? (
                    <div className={styles.noOptions}>
                      {searchTerm ? 'No se encontraron listas de precios' : 'No hay listas de precios disponibles'}
                    </div>
                  ) : (
                    filteredPriceLists.map((priceList) => {
                      const isSelected = value.some(v => v.priceListId === priceList.id);
                      return (
                        <div
                          key={priceList.id}
                          className={`${styles.option} ${isSelected ? styles.selected : ''}`}
                          onClick={() => handleSelect(priceList)}
                        >
                          <div className={styles.optionContent}>
                            <span className={styles.optionName}>{priceList.name}</span>
                            {priceList.isDefault && (
                              <span className={styles.defaultBadge}>Por Defecto</span>
                            )}
                          </div>
                          {multiple && (
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleSelect(priceList)}
                              className={styles.checkbox}
                            />
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Lista de seleccionados */}
      {value.length > 0 && (
        <div className={styles.selectedList}>
          {value.map((item) => (
            <div key={item.priceListId} className={styles.selectedItem}>
              <div className={styles.selectedItemContent}>
                <span className={styles.selectedItemName}>{item.priceList.name}</span>
                {item.priceList.isDefault && (
                  <span className={styles.defaultBadge}>Por Defecto</span>
                )}
              </div>

              {showPrices && (
                <div className={styles.priceInputContainer}>
                  <label className={styles.priceLabel}>Precio:</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={item.price}
                    onChange={(e) => handlePriceChange(item.priceListId, e.target.value)}
                    className={styles.priceInput}
                    placeholder="0.00"
                    disabled={disabled}
                  />
                </div>
              )}

              {showMargin && showPrices && cost > 0 && item.price > 0 && (
                <div className={styles.marginInfo}>
                  <div className={styles.marginItem}>
                    <span className={styles.marginLabel}>Margen:</span>
                    <span className={styles.marginValue}>
                      {calculateMargin(parseFloat(item.price)).toFixed(2)}%
                    </span>
                  </div>
                  <div className={styles.marginItem}>
                    <span className={styles.marginLabel}>Ganancia:</span>
                    <span className={styles.marginValue}>
                      ${calculateProfit(parseFloat(item.price)).toFixed(2)}
                    </span>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => removePriceList(item.priceListId)}
                className={styles.removeButton}
                disabled={disabled || item.priceList.isDefault}
                title={item.priceList.isDefault ? 'No se puede remover la lista por defecto' : 'Remover'}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      {error && <span className={styles.errorText}>{error}</span>}
    </div>
  );
};

export default PriceListSelector;
