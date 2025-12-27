import React, { useState, useEffect } from 'react';
import styles from './PriceRangeFilter.module.css';

interface PriceRangeFilterProps {
  minPrice: number | null;
  maxPrice: number | null;
  onPriceChange: (min: number | null, max: number | null) => void;
}

export const PriceRangeFilter: React.FC<PriceRangeFilterProps> = ({
  minPrice,
  maxPrice,
  onPriceChange
}) => {
  const [localMin, setLocalMin] = useState<string>(minPrice?.toString() || '');
  const [localMax, setLocalMax] = useState<string>(maxPrice?.toString() || '');
  const [error, setError] = useState<string>('');

  useEffect(() => {
    setLocalMin(minPrice?.toString() || '');
    setLocalMax(maxPrice?.toString() || '');
  }, [minPrice, maxPrice]);

  const validateAndApply = () => {
    const min = localMin ? parseFloat(localMin) : null;
    const max = localMax ? parseFloat(localMax) : null;

    // Validaciones
    if (min !== null && isNaN(min)) {
      setError('El precio mínimo debe ser un número válido');
      return;
    }

    if (max !== null && isNaN(max)) {
      setError('El precio máximo debe ser un número válido');
      return;
    }

    if (min !== null && min < 0) {
      setError('El precio mínimo no puede ser negativo');
      return;
    }

    if (max !== null && max < 0) {
      setError('El precio máximo no puede ser negativo');
      return;
    }

    if (min !== null && max !== null && min > max) {
      setError('El precio mínimo no puede ser mayor que el máximo');
      return;
    }

    setError('');
    onPriceChange(min, max);
  };

  const handleClear = () => {
    setLocalMin('');
    setLocalMax('');
    setError('');
    onPriceChange(null, null);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      validateAndApply();
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h4>Rango de Precio</h4>
        {(minPrice !== null || maxPrice !== null) && (
          <button className={styles.clearButton} onClick={handleClear}>
            Limpiar
          </button>
        )}
      </div>

      <div className={styles.inputs}>
        <div className={styles.inputGroup}>
          <label htmlFor="price-min">Mínimo</label>
          <div className={styles.inputWrapper}>
            <span className={styles.currency}>$</span>
            <input
              id="price-min"
              type="number"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={localMin}
              onChange={(e) => setLocalMin(e.target.value)}
              onBlur={validateAndApply}
              onKeyPress={handleKeyPress}
              className={styles.input}
            />
          </div>
        </div>

        <div className={styles.separator}>-</div>

        <div className={styles.inputGroup}>
          <label htmlFor="price-max">Máximo</label>
          <div className={styles.inputWrapper}>
            <span className={styles.currency}>$</span>
            <input
              id="price-max"
              type="number"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={localMax}
              onChange={(e) => setLocalMax(e.target.value)}
              onBlur={validateAndApply}
              onKeyPress={handleKeyPress}
              className={styles.input}
            />
          </div>
        </div>
      </div>

      {error && (
        <div className={styles.error}>
          {error}
        </div>
      )}

      <button
        className={styles.applyButton}
        onClick={validateAndApply}
      >
        Aplicar Filtro
      </button>
    </div>
  );
};

