'use client';

import React, { useState, useEffect } from 'react';
import { X, Receipt, AlertTriangle, DollarSign, TrendingUp, TrendingDown } from 'lucide-react';
import Button from '../../UI/Button/Button';
import TextInput from '../../UI/TextInput/TextInput';
import DenominationsInput from '../DenominationsInput/DenominationsInput';
import {
  Denomination,
  initializeDenominations,
  calculateDenominationsTotal,
  validateDenominations,
  formatCurrency as formatCurrencyHelper
} from '@/lib/cashbox/cashbox-helpers';
import styles from './CloseCashboxModal.module.css';

interface CloseCashboxModalProps {
  open: boolean;
  cashboxName: string;
  sessionData: {
    openingAmount: number;
    salesCash: number;
    salesCard: number;
    incomes: number;
    withdrawals: number;
    expenses: number;
    expectedAmount: number;
  };
  onConfirm: (data: { 
    closingAmount?: number;
    denominations?: Denomination[];
    observations?: string;
  }) => Promise<void>;
  onCancel: () => void;
  loading?: boolean;
}

const CloseCashboxModal: React.FC<CloseCashboxModalProps> = ({
  open,
  cashboxName,
  sessionData,
  onConfirm,
  onCancel,
  loading = false
}) => {
  const [useDenominations, setUseDenominations] = useState(false);
  const [closingAmount, setClosingAmount] = useState('');
  const [denominations, setDenominations] = useState<Denomination[]>(initializeDenominations());
  const [observations, setObservations] = useState('');
  const [errors, setErrors] = useState<{ closingAmount?: string; denominations?: string }>({});
  const [difference, setDifference] = useState(0);

  // Calcular diferencia cuando cambia el monto o denominaciones
  useEffect(() => {
    if (useDenominations) {
      const total = calculateDenominationsTotal(denominations.filter(d => d.quantity > 0));
      const diff = total - sessionData.expectedAmount;
      setDifference(diff);
    } else {
      if (closingAmount && !isNaN(parseFloat(closingAmount))) {
        const diff = parseFloat(closingAmount) - sessionData.expectedAmount;
        setDifference(diff);
      } else {
        setDifference(0);
      }
    }
  }, [closingAmount, denominations, useDenominations, sessionData.expectedAmount]);

  if (!open) return null;

  const formatCurrency = (amount: number) => {
    return formatCurrencyHelper(amount);
  };

  const validateForm = () => {
    const newErrors: { closingAmount?: string; denominations?: string } = {};

    if (useDenominations) {
      const filteredDenominations = denominations.filter(d => d.quantity > 0);
      const validation = validateDenominations(filteredDenominations);
      if (!validation.valid) {
        newErrors.denominations = validation.error || 'Debe ingresar al menos una denominación';
      }
    } else {
      const amount = parseFloat(closingAmount);
      if (!closingAmount || closingAmount.trim() === '') {
        newErrors.closingAmount = 'El monto de cierre es requerido';
      } else if (isNaN(amount)) {
        newErrors.closingAmount = 'Ingresa un monto válido';
      } else if (amount < 0) {
        newErrors.closingAmount = 'El monto no puede ser negativo';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleConfirm = async () => {
    if (!validateForm()) return;

    if (useDenominations) {
      const filteredDenominations = denominations.filter(d => d.quantity > 0);
      await onConfirm({
        denominations: filteredDenominations,
        observations: observations.trim() || undefined
      });
    } else {
      await onConfirm({
        closingAmount: parseFloat(closingAmount),
        observations: observations.trim() || undefined
      });
    }

    // Reset form
    setUseDenominations(false);
    setClosingAmount('');
    setDenominations(initializeDenominations());
    setObservations('');
    setErrors({});
  };

  const handleCancel = () => {
    setUseDenominations(false);
    setClosingAmount('');
    setDenominations(initializeDenominations());
    setObservations('');
    setErrors({});
    onCancel();
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget && !loading) {
      handleCancel();
    }
  };

  const handleAmountChange = (value: string) => {
    const regex = /^\d*\.?\d{0,2}$/;
    if (regex.test(value) || value === '') {
      setClosingAmount(value);
      if (errors.closingAmount) {
        setErrors({ ...errors, closingAmount: undefined });
      }
    }
  };

  return (
    <div className={styles.overlay} onClick={handleBackdropClick}>
      <div className={styles.modal}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.titleContainer}>
            <div className={styles.iconWrapper}>
              <Receipt size={24} />
            </div>
            <div>
              <h3 className={styles.title}>Corte de Caja</h3>
              <p className={styles.subtitle}>{cashboxName}</p>
            </div>
          </div>
          <button
            onClick={handleCancel}
            className={styles.closeButton}
            disabled={loading}
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className={styles.content}>
          {/* Summary */}
          <div className={styles.summaryBox}>
            <h4 className={styles.summaryTitle}>Resumen de Sesión</h4>
            <div className={styles.summaryGrid}>
              <div className={styles.summaryItem}>
                <span className={styles.summaryLabel}>Monto Apertura:</span>
                <span className={styles.summaryValue}>
                  {formatCurrency(sessionData.openingAmount)}
                </span>
              </div>
              <div className={styles.summaryItem}>
                <span className={styles.summaryLabel}>Ventas Efectivo:</span>
                <span className={`${styles.summaryValue} ${styles.positive}`}>
                  + {formatCurrency(sessionData.salesCash)}
                </span>
              </div>
              <div className={styles.summaryItem}>
                <span className={styles.summaryLabel}>Ventas Tarjeta:</span>
                <span className={styles.summaryValue}>
                  {formatCurrency(sessionData.salesCard)}
                </span>
              </div>
              <div className={styles.summaryItem}>
                <span className={styles.summaryLabel}>Ingresos:</span>
                <span className={`${styles.summaryValue} ${styles.positive}`}>
                  + {formatCurrency(sessionData.incomes)}
                </span>
              </div>
              <div className={styles.summaryItem}>
                <span className={styles.summaryLabel}>Retiros:</span>
                <span className={`${styles.summaryValue} ${styles.negative}`}>
                  - {formatCurrency(sessionData.withdrawals)}
                </span>
              </div>
              <div className={styles.summaryItem}>
                <span className={styles.summaryLabel}>Gastos:</span>
                <span className={`${styles.summaryValue} ${styles.negative}`}>
                  - {formatCurrency(sessionData.expenses)}
                </span>
              </div>
            </div>
            <div className={styles.expectedBox}>
              <DollarSign size={20} />
              <div>
                <p className={styles.expectedLabel}>Monto Esperado en Caja</p>
                <p className={styles.expectedValue}>
                  {formatCurrency(sessionData.expectedAmount)}
                </p>
              </div>
            </div>
          </div>

          {/* Toggle Switch */}
          <div className={styles.toggleGroup}>
            <label className={styles.toggleLabel}>
              <span className={styles.toggleText}>
                {useDenominations ? 'Modo Denominaciones' : 'Modo Simple'}
              </span>
              <input
                type="checkbox"
                checked={useDenominations}
                onChange={(e) => setUseDenominations(e.target.checked)}
                disabled={loading}
                className={styles.toggleInput}
              />
              <span className={styles.toggleSwitch} />
            </label>
            <p className={styles.toggleDescription}>
              {useDenominations
                ? 'Cuenta billetes y monedas individualmente'
                : 'Ingresa solo el monto total contado'}
            </p>
          </div>

          {/* Closing Amount Input */}
          {useDenominations ? (
            <div className={styles.formGroup}>
              <DenominationsInput
                value={denominations}
                onChange={setDenominations}
                disabled={loading}
                error={errors.denominations}
              />
            </div>
          ) : (
            <div className={styles.formGroup}>
              <TextInput
                label="Monto Contado en Caja"
                value={closingAmount}
                onChange={handleAmountChange}
                placeholder="0.00"
                type="text"
                required
                error={errors.closingAmount}
                disabled={loading}
                autoFocus
              />
            </div>
          )}

          {/* Difference Display */}
          {((useDenominations && denominations.some(d => d.quantity > 0)) || 
            (!useDenominations && closingAmount && !isNaN(parseFloat(closingAmount)))) && (
            <div className={`${styles.differenceBox} ${
              difference === 0 ? styles.differenceNeutral :
              difference > 0 ? styles.differencePositive :
              styles.differenceNegative
            }`}>
              {difference === 0 ? (
                <>
                  <TrendingUp size={20} />
                  <div>
                    <p className={styles.differenceLabel}>Diferencia</p>
                    <p className={styles.differenceValue}>Sin diferencia</p>
                  </div>
                </>
              ) : difference > 0 ? (
                <>
                  <TrendingUp size={20} />
                  <div>
                    <p className={styles.differenceLabel}>Sobrante</p>
                    <p className={styles.differenceValue}>
                      + {formatCurrency(Math.abs(difference))}
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <TrendingDown size={20} />
                  <div>
                    <p className={styles.differenceLabel}>Faltante</p>
                    <p className={styles.differenceValue}>
                      - {formatCurrency(Math.abs(difference))}
                    </p>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Warning if difference */}
          {difference !== 0 && closingAmount && (
            <div className={styles.warningBox}>
              <AlertTriangle size={20} className={styles.warningIcon} />
              <p className={styles.warningText}>
                Existe una diferencia entre el monto esperado y el contado. 
                Por favor verifica antes de continuar.
              </p>
            </div>
          )}

          {/* Observations */}
          <div className={styles.formGroup}>
            <TextInput
              label="Observaciones (opcional)"
              value={observations}
              onChange={setObservations}
              placeholder="Notas sobre el corte de caja..."
              multiline
              rows={3}
              disabled={loading}
            />
          </div>
        </div>

        {/* Actions */}
        <div className={styles.actions}>
          <Button
            onClick={handleCancel}
            variant="secondary"
            disabled={loading}
          >
            Cancelar
          </Button>
          <Button
            onClick={handleConfirm}
            variant="primary"
            disabled={loading}
            loading={loading}
            icon={<Receipt size={18} />}
          >
            {loading ? 'Cerrando...' : 'Cerrar Caja'}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default CloseCashboxModal;

