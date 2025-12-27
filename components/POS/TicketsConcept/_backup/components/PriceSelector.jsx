'use client';

import React, { useState, useRef, useEffect } from 'react';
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
  const dropdownRef = useRef(null);
  const buttonRef = useRef(null);

  // Si no puede seleccionar precios o no hay múltiples precios, no mostrar el selector
  if (!canSelectPrice || !product?.prices || product.prices.length <= 1) {
    return null;
  }

  const prices = product.prices;

  // Normalizar el tipo de precio para compatibilidad con diferentes formatos de datos
  const getPriceType = (price) => {
    return price.type || price.label || 'Precio';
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

  // Cerrar dropdown al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen]);

  // Actualizar índice seleccionado cuando cambia el precio seleccionado
  useEffect(() => {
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
  }, [selectedPriceId, prices]);

  return (
    <div className={styles.priceSelectorContainer} ref={dropdownRef}>
      <button
        ref={buttonRef}
        type="button"
        className={`${styles.priceSelectorButton} ${isOpen ? styles.open : ''} ${disabled ? styles.disabled : ''}`}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        title={`${getPriceType(selectedPrice)}: ${formatCurrency(selectedPrice.amount)} - Click para cambiar`}
      >
        <DollarSign size={12} />
        <span className={styles.priceCount}>+{prices.length - 1}</span>
        <ChevronDown
          size={10}
          className={`${styles.chevron} ${isOpen ? styles.rotated : ''}`}
        />
      </button>

      {isOpen && (
        <div className={styles.dropdown}>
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
                <span className={styles.priceOptionAmount}>{formatCurrency(price.amount)}</span>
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
        </div>
      )}
    </div>
  );
};

export default PriceSelector;
