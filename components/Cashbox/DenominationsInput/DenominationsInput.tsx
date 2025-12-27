'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  getMexicanDenominations,
  Denomination,
  calculateDenominationsTotal,
  validateDenominations
} from '@/lib/cashbox/cashbox-helpers';
import { formatCurrency } from '@/lib/cashbox/cashbox-helpers';
import styles from './DenominationsInput.module.css';

interface DenominationsInputProps {
  value: Denomination[];
  onChange: (denominations: Denomination[]) => void;
  disabled?: boolean;
  error?: string;
}

const DenominationsInput: React.FC<DenominationsInputProps> = ({
  value,
  onChange,
  disabled = false,
  error
}) => {
  const [denominations, setDenominations] = useState<Denomination[]>(value);
  const [errors, setErrors] = useState<Record<number, string>>({});
  const isUserChange = useRef(false);
  const isInitialMount = useRef(true);

  const denominationDefinitions = getMexicanDenominations();

  // Calcular total
  const total = calculateDenominationsTotal(denominations);

  // Sincronizar con el valor externo (solo cuando NO es un cambio del usuario)
  useEffect(() => {
    if (!isUserChange.current) {
      setDenominations(value);
    }
    if (isInitialMount.current) {
      isInitialMount.current = false;
    }
  }, [value]);

  // Notificar al padre cuando cambien las denominaciones (solo cuando cambian por interacción del usuario)
  useEffect(() => {
    if (isInitialMount.current) {
      return;
    }

    if (isUserChange.current) {
      // Usar setTimeout para evitar actualizar durante el render
      setTimeout(() => {
        onChange(denominations);
        isUserChange.current = false;
      }, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [denominations]);

  // Actualizar denominación específica
  const handleQuantityChange = useCallback((denomValue: number, quantity: number) => {
    isUserChange.current = true;
    const numQuantity = parseFloat(quantity.toString()) || 0;
    
    setDenominations(prev => {
      const updated = prev.map(denom => {
        if (denom.value === denomValue) {
          const newTotal = denomValue * numQuantity;
          return {
            value: denomValue,
            quantity: numQuantity,
            total: newTotal
          };
        }
        return denom;
      });

      // Validar
      const filtered = updated.filter(d => d.quantity > 0);
      if (filtered.length > 0) {
        const validation = validateDenominations(filtered);

        if (!validation.valid) {
          setErrors(prev => ({
            ...prev,
            [denomValue]: validation.error || 'Error de validación'
          }));
        } else {
          setErrors(prev => {
            const newErrors = { ...prev };
            delete newErrors[denomValue];
            return newErrors;
          });
        }
      } else {
        // Si no hay denominaciones con cantidad > 0, limpiar errores
        setErrors({});
      }

      return updated;
    });
  }, []);

  // Limpiar todas las cantidades
  const handleClear = () => {
    isUserChange.current = true;
    const cleared = denominations.map(d => ({
      ...d,
      quantity: 0,
      total: 0
    }));
    setDenominations(cleared);
    setErrors({});
  };

  // Agrupar por tipo (billetes y monedas)
  const bills = denominationDefinitions.filter(d => d.type === 'bill');
  const coins = denominationDefinitions.filter(d => d.type === 'coin');

  const renderDenominationRow = (def: { label: string; value: number; type: 'bill' | 'coin' }) => {
    const denomination = denominations.find(d => d.value === def.value) || {
      value: def.value,
      quantity: 0,
      total: 0
    };

    const fieldError = errors[def.value];
    const hasError = !!fieldError;

    return (
      <div key={def.value} className={styles.denominationRow}>
        <div className={styles.denominationLabel}>
          <span className={`${styles.label} ${def.type === 'bill' ? styles.bill : styles.coin}`}>
            {def.label}
          </span>
        </div>
        <div className={styles.denominationInputWrapper}>
          <input
            type="number"
            value={denomination.quantity || ''}
            onChange={(e) => handleQuantityChange(def.value, parseFloat(e.target.value) || 0)}
            placeholder="0"
            min="0"
            step="1"
            disabled={disabled}
            className={`${styles.quantityInput} ${hasError ? styles.inputError : ''}`}
          />
        </div>
        <div className={styles.denominationSubtotal}>
          <span className={styles.subtotalLabel}>
            {formatCurrency(denomination.total)}
          </span>
        </div>
        {hasError && (
          <div className={styles.rowError}>
            {fieldError}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={styles.container}>
      {error && (
        <div className={styles.errorBanner}>
          <span>{error}</span>
        </div>
      )}

      <div className={styles.header}>
        <h4 className={styles.title}>Ingresar Denominaciones</h4>
        <button
          type="button"
          onClick={handleClear}
          disabled={disabled}
          className={styles.clearButton}
        >
          Limpiar
        </button>
      </div>

      <div className={styles.denominationsGrid}>
        {/* Billetes */}
        <div className={styles.section}>
          <h5 className={styles.sectionTitle}>Billetes</h5>
          <div className={styles.denominationsList}>
            {bills.map(def => renderDenominationRow(def))}
          </div>
        </div>

        {/* Monedas */}
        <div className={styles.section}>
          <h5 className={styles.sectionTitle}>Monedas</h5>
          <div className={styles.denominationsList}>
            {coins.map(def => renderDenominationRow(def))}
          </div>
        </div>
      </div>

      <div className={styles.totalBox}>
        <div className={styles.totalLabel}>Total Calculado:</div>
        <div className={styles.totalValue}>
          {formatCurrency(total)}
        </div>
      </div>
    </div>
  );
};

export default DenominationsInput;

