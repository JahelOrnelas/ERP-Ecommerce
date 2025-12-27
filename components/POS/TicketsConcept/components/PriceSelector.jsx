'use client';

import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check, DollarSign } from 'lucide-react';
import styles from './PriceSelector.module.css';

const PriceSelector = ({
  product,
  selectedPriceId,
  onPriceSelect,
  canSelectPrice = false,
  disabled = false
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [dropdownPosition, setDropdownPosition] = useState(null);
  const dropdownRef = useRef(null);
  const buttonRef = useRef(null);

  // IMPORTANTE: Todos los hooks deben estar antes de cualquier early return
  // Actualizar posición del dropdown cuando se abre
  useEffect(() => {
    if (isOpen && buttonRef.current && (!canSelectPrice || !product?.prices || product.prices.length <= 1)) {
      return;
    }

    if (isOpen && buttonRef.current) {
      const updatePosition = () => {
        const rect = buttonRef.current.getBoundingClientRect();
        setDropdownPosition({
          top: rect.bottom + 4,
          left: rect.right - 200, // Ajustar para que se alinee a la derecha
          width: 200
        });
      };

      updatePosition();
      window.addEventListener('scroll', updatePosition, true);
      window.addEventListener('resize', updatePosition);

      return () => {
        window.removeEventListener('scroll', updatePosition, true);
        window.removeEventListener('resize', updatePosition);
      };
    } else {
      setDropdownPosition(null);
    }
  }, [isOpen, canSelectPrice, product?.prices]);

  // Cerrar dropdown al hacer clic fuera
  useEffect(() => {
    // Solo agregar el listener si el componente está visible (no hay early return)
    if (!canSelectPrice || !product?.prices || product.prices.length <= 1) {
      return;
    }

    const handleClickOutside = (event) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target) &&
        buttonRef.current &&
        !buttonRef.current.contains(event.target)
      ) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside, true);
      return () => document.removeEventListener('mousedown', handleClickOutside, true);
    }
  }, [isOpen, canSelectPrice, product?.prices]);

  // Actualizar índice seleccionado cuando cambia el precio seleccionado
  useEffect(() => {
    // Solo actualizar si el componente está visible (no hay early return)
    if (!canSelectPrice || !product?.prices || product.prices.length <= 1) {
      return;
    }

    const prices = product.prices;
    // Si hay IDs duplicados, usar el índice directamente
    const hasDuplicateIds = prices.some((price, index) =>
      prices.findIndex(p => p.id === price.id) !== index
    );

    let currentIndex = 0;
    if (hasDuplicateIds) {
      currentIndex = parseInt(selectedPriceId) || 0;
    } else {
      currentIndex = prices.findIndex(p => p.id === selectedPriceId);
    }

    if (currentIndex >= 0) {
      setSelectedIndex(currentIndex);
    }
  }, [selectedPriceId, product?.prices, canSelectPrice]);

  // Si no puede seleccionar precios o no hay múltiples precios, no mostrar el selector
  if (!canSelectPrice || !product?.prices || product.prices.length <= 1) {
    return null;
  }

  const prices = product.prices;

  // Normalizar el tipo de precio para compatibilidad con diferentes formatos de datos
  const getPriceType = (price) => {
    return price.type || price.label || price.priceListName || price.priceList?.name || 'Precio';
  };

  // Obtener el valor del precio manejando diferentes formatos
  const getPriceValue = (price) => {
    // Intentar diferentes campos comunes
    if (price.amount !== undefined && price.amount !== null) {
      return typeof price.amount === 'number' ? price.amount : parseFloat(price.amount);
    }
    if (price.price !== undefined && price.price !== null) {
      return typeof price.price === 'number' ? price.price : parseFloat(price.price);
    }
    return 0;
  };

  // Función para obtener el precio seleccionado, manejando IDs duplicados
  const getSelectedPrice = () => {
    // Si hay IDs duplicados, usar el índice en lugar del ID
    const hasDuplicateIds = prices.some((price, index) =>
      prices.findIndex(p => p.id === price.id) !== index
    );

    if (hasDuplicateIds) {
      // Si hay IDs duplicados, usar el índice del array
      const selectedIndex = parseInt(selectedPriceId) || 0;
      return prices[selectedIndex] || prices[0];
    } else {
      // Si no hay IDs duplicados, usar el ID normal
      return prices.find(p => p.id === selectedPriceId) || prices[0];
    }
  };

  const selectedPrice = getSelectedPrice();

  // Formatear moneda
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format(amount);
  };

  // Manejar selección de precio
  const handlePriceSelect = (price, index) => {
    // Si hay IDs duplicados, usar el índice en lugar del ID
    const hasDuplicateIds = prices.some((p, i) =>
      prices.findIndex(pr => pr.id === p.id) !== i
    );

    const priceIdentifier = hasDuplicateIds ? index.toString() : price.id;

    onPriceSelect(priceIdentifier);
    setIsOpen(false);
  };

  // Manejar teclado
  const handleKeyDown = (e) => {
    if (!isOpen) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex(prev =>
          prev < prices.length - 1 ? prev + 1 : 0
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex(prev =>
          prev > 0 ? prev - 1 : prices.length - 1
        );
        break;
      case 'Enter':
        e.preventDefault();
        handlePriceSelect(prices[selectedIndex], selectedIndex);
        break;
      case 'Escape':
        e.preventDefault();
        setIsOpen(false);
        buttonRef.current?.focus();
        break;
      case 'Tab':
        setIsOpen(false);
        break;
    }
  };

  return (
    <div className={styles.priceSelectorContainer} ref={dropdownRef}>
      <button
        ref={buttonRef}
        type="button"
        className={`${styles.priceSelectorButton} ${isOpen ? styles.open : ''} ${disabled ? styles.disabled : ''}`}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        title={`${getPriceType(selectedPrice)}: ${formatCurrency(getPriceValue(selectedPrice))} - Click para cambiar`}
      >
        <DollarSign size={12} />
        <span className={styles.priceCount}>+{prices.length - 1}</span>
        <ChevronDown
          size={10}
          className={`${styles.chevron} ${isOpen ? styles.rotated : ''}`}
        />
      </button>

      {isOpen && dropdownPosition && createPortal(
        <div
          ref={dropdownRef}
          className={styles.dropdown}
          style={{
            position: 'fixed',
            top: `${dropdownPosition.top}px`,
            left: `${dropdownPosition.left}px`,
            width: `${dropdownPosition.width}px`,
            zIndex: 10000
          }}
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => e.stopPropagation()}
        >
          <div className={styles.dropdownHeader}>
            <span>Seleccionar Precio</span>
          </div>
          {prices.map((price, index) => (
            <button
              key={`${price.id}-${index}`}
              type="button"
              className={`${styles.priceOption} ${index === selectedIndex ? styles.selected : ''}`}
              onClick={() => handlePriceSelect(price, index)}
              onMouseEnter={() => setSelectedIndex(index)}
            >
              <div className={styles.priceOptionInfo}>
                <span className={styles.priceOptionType}>{getPriceType(price)}</span>
                <span className={styles.priceOptionAmount}>{formatCurrency(getPriceValue(price))}</span>
              </div>
              {((() => {
                const hasDuplicateIds = prices.some((p, i) =>
                  prices.findIndex(pr => pr.id === p.id) !== i
                );
                if (hasDuplicateIds) {
                  return index.toString() === selectedPriceId;
                } else {
                  return price.id === selectedPriceId;
                }
              })()) && (
                  <Check size={12} className={styles.checkIcon} />
                )}
            </button>
          ))}
        </div>,
        document.body
      )}
    </div>
  );
};

export default PriceSelector;
