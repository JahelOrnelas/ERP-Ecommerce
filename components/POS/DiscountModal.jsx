import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import styles from './DiscountModal.module.css';
import { formatCurrency } from './utils/helpers';

const DEFAULT_MODE = 'amount';

const DiscountModal = ({
  isOpen,
  onClose,
  onSave,
  currentDiscount,
  subtotal,
  totalWithTaxes
}) => {
  const [mode, setMode] = useState(DEFAULT_MODE);
  const [valueInput, setValueInput] = useState('');
  const [reason, setReason] = useState('');
  const [hasTriedSubmit, setHasTriedSubmit] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const type = currentDiscount?.type ?? DEFAULT_MODE;
      setMode(type);

      if (currentDiscount?.type === 'amount') {
        setValueInput(
          currentDiscount.value !== undefined && currentDiscount.value !== null
            ? String(currentDiscount.value)
            : ''
        );
      } else if (currentDiscount?.type === 'percentage') {
        setValueInput(
          currentDiscount.value !== undefined && currentDiscount.value !== null
            ? String(currentDiscount.value)
            : ''
        );
      } else {
        setValueInput('');
      }

      setReason(currentDiscount?.reason || '');
      setHasTriedSubmit(false);
    } else {
      setValueInput('');
      setReason('');
      setHasTriedSubmit(false);
      setMode(DEFAULT_MODE);
    }
  }, [isOpen, currentDiscount]);

  const parsedValue = useMemo(() => {
    const parsed = parseFloat(
      valueInput?.toString().replace(',', '.') ?? ''
    );
    return Number.isFinite(parsed) ? parsed : NaN;
  }, [valueInput]);

  const sanitizedValue = useMemo(() => {
    if (!Number.isFinite(parsedValue)) return NaN;
    if (mode === 'amount') {
      const maxTotal = Math.max(totalWithTaxes || 0, 0);
      return Math.min(Math.max(parsedValue, 0), maxTotal);
    }
    return Math.min(Math.max(parsedValue, 0), 100);
  }, [mode, parsedValue, totalWithTaxes]);

  const discountAmount = useMemo(() => {
    const baseTotal = Math.max(totalWithTaxes || 0, 0);
    if (!Number.isFinite(sanitizedValue) || baseTotal <= 0) {
      return 0;
    }

    if (mode === 'amount') {
      return Math.min(sanitizedValue, baseTotal);
    }

    return Math.min((baseTotal * sanitizedValue) / 100, baseTotal);
  }, [mode, sanitizedValue, totalWithTaxes]);

  const totalAfterDiscount = useMemo(() => {
    const baseTotal = Math.max(totalWithTaxes || 0, 0);
    return Math.max(baseTotal - discountAmount, 0);
  }, [discountAmount, totalWithTaxes]);

  const errorMessage = useMemo(() => {
    if (!isOpen) return '';

    if (valueInput === '') {
      return 'Ingresa un valor para aplicar el descuento.';
    }

    if (!Number.isFinite(parsedValue)) {
      return 'El valor ingresado no es válido.';
    }

    if (mode === 'amount') {
      if (parsedValue <= 0) {
        return 'El monto del descuento debe ser mayor a 0.';
      }
      if (parsedValue > Math.max(totalWithTaxes || 0, 0)) {
        return 'El descuento no puede ser mayor al total actual.';
      }
    } else {
      if (parsedValue <= 0 || parsedValue > 100) {
        return 'El porcentaje debe estar entre 0 y 100.';
      }
    }

    if (discountAmount <= 0) {
      return 'El descuento debe generar una reducción en el total.';
    }

    return '';
  }, [discountAmount, isOpen, mode, parsedValue, totalWithTaxes, valueInput]);

  const canSave = errorMessage === '';

  const handleModeChange = (nextMode) => {
    if (nextMode === mode) return;

    const baseTotal = Math.max(totalWithTaxes || 0, 0);

    if (nextMode === 'percentage') {
      const amount = Number.isFinite(parsedValue) ? Math.min(parsedValue, baseTotal) : 0;
      const percentage = baseTotal > 0 && amount > 0 ? (amount / baseTotal) * 100 : '';
      setValueInput(
        percentage === '' ? '' : percentage.toFixed(2).replace(/\.?0+$/, '')
      );
    } else {
      const percentage = Number.isFinite(parsedValue) ? Math.min(parsedValue, 100) : 0;
      const amount = baseTotal > 0 && percentage > 0 ? (baseTotal * percentage) / 100 : '';
      setValueInput(
        amount === '' ? '' : amount.toFixed(2).replace(/\.?0+$/, '')
      );
    }

    setMode(nextMode);
  };

  const handleClose = () => {
    onClose();
  };

  const handleSave = () => {
    setHasTriedSubmit(true);
    if (!canSave) {
      return;
    }

    const trimmedReason = reason.trim();
    const payload = {
      type: mode,
      value: mode === 'amount'
        ? Number(sanitizedValue.toFixed(2))
        : Number(sanitizedValue.toFixed(2)),
      reason: trimmedReason.length > 0 ? trimmedReason : null
    };

    onSave(payload);
  };

  if (!isOpen) return null;

  return (
    <div className={styles.overlay}>
      <div className={styles.modal} role="dialog" aria-modal="true">
        <div className={styles.header}>
          <h2 className={styles.title}>Aplicar descuento</h2>
          <button
            type="button"
            className={styles.closeButton}
            onClick={handleClose}
            aria-label="Cerrar"
          >
            <X size={18} />
          </button>
        </div>

        <div className={styles.body}>
          <div className={styles.modeToggle}>
            <button
              type="button"
              className={`${styles.modeButton} ${mode === 'amount' ? styles.active : ''}`}
              onClick={() => handleModeChange('amount')}
            >
              Cantidad fija
            </button>
            <button
              type="button"
              className={`${styles.modeButton} ${mode === 'percentage' ? styles.active : ''}`}
              onClick={() => handleModeChange('percentage')}
            >
              Porcentaje
            </button>
          </div>

          <label className={styles.inputLabel}>
            {mode === 'amount' ? 'Monto a descontar (IVA incluido)' : 'Porcentaje de descuento'}
          </label>
          <div className={`${styles.valueInput} ${hasTriedSubmit && errorMessage ? styles.invalid : ''}`}>
            {mode === 'amount' ? (
              <span className={styles.valuePrefix}>$</span>
            ) : (
              <span className={styles.valuePrefix}>%</span>
            )}
            <input
              type="number"
              inputMode="decimal"
              step={mode === 'amount' ? '0.01' : '0.1'}
              min="0"
              max={mode === 'percentage' ? '100' : undefined}
              className={styles.valueControl}
              value={valueInput}
              onChange={(event) => setValueInput(event.target.value)}
              placeholder={mode === 'amount' ? '0.00' : '0'}
            />
          </div>
          {hasTriedSubmit && errorMessage && (
            <p className={styles.errorMessage}>{errorMessage}</p>
          )}

          <label className={styles.inputLabel}>
            Motivo del descuento (opcional)
          </label>
          <textarea
            className={styles.textArea}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={3}
            placeholder="Escribe el motivo para este descuento"
          />

          <div className={styles.summaryCard}>
            <div className={styles.summaryRow}>
              <span className={styles.summaryLabel}>Total actual</span>
              <span className={styles.summaryValue}>{formatCurrency(totalWithTaxes || 0)}</span>
            </div>
            <div className={styles.summaryRow}>
              <span className={styles.summaryLabel}>
                Descuento {mode === 'percentage' && Number.isFinite(sanitizedValue) ? `(${sanitizedValue.toFixed(2)}%)` : ''}
              </span>
              <span className={styles.summaryValueDanger}>
                -{formatCurrency(discountAmount)}
              </span>
            </div>
            <div className={`${styles.summaryRow} ${styles.summaryTotal}`}>
              <span className={styles.summaryLabelStrong}>Total con descuento</span>
              <span className={styles.summaryValueStrong}>{formatCurrency(totalAfterDiscount)}</span>
            </div>
          </div>
        </div>

        <div className={styles.footer}>
          {currentDiscount && (
            <button
              type="button"
              className={styles.removeButton}
              onClick={() => onSave(null)}
            >
              Quitar descuento
            </button>
          )}
          <div className={styles.footerButtons}>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={handleClose}
            >
              Cancelar
            </button>
            <button
              type="button"
              className={styles.primaryButton}
              onClick={handleSave}
              disabled={!canSave}
            >
              Guardar descuento
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DiscountModal;

