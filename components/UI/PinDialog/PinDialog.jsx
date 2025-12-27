import React, { useState, useRef, useEffect } from 'react';
import { Lock, X, AlertCircle } from 'lucide-react';
import Button from '../Button/Button';
import styles from './PinDialog.module.css';

/**
 * Modal para ingresar PIN de 4 dígitos
 */
const PinDialog = ({
  open,
  onConfirm,
  onCancel,
  loading = false,
  title = 'Ingresa el PIN de Aprobación',
  description = 'Ingresa el código PIN de 4 dígitos para aprobar esta remisión'
}) => {
  const [pin, setPin] = useState(['', '', '', '']);
  const [error, setError] = useState('');
  const inputRefs = [useRef(null), useRef(null), useRef(null), useRef(null)];

  // Focus en el primer input cuando se abre el modal
  useEffect(() => {
    if (open && inputRefs[0].current) {
      setTimeout(() => {
        inputRefs[0].current?.focus();
      }, 100);
    }
  }, [open]);

  // Limpiar cuando se cierra
  useEffect(() => {
    if (!open) {
      setPin(['', '', '', '']);
      setError('');
    }
  }, [open]);

  const handleChange = (index, value) => {
    // Solo permitir números
    if (value && !/^\d$/.test(value)) {
      return;
    }

    const newPin = [...pin];
    newPin[index] = value;
    setPin(newPin);
    setError('');

    // Auto-focus al siguiente input
    if (value && index < 3) {
      inputRefs[index + 1].current?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    // Backspace: borrar y volver al anterior
    if (e.key === 'Backspace' && !pin[index] && index > 0) {
      inputRefs[index - 1].current?.focus();
    }

    // Enter: intentar enviar si está completo
    if (e.key === 'Enter') {
      handleSubmit();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text');
    const numbers = pastedData.replace(/\D/g, '').slice(0, 4);

    if (numbers.length > 0) {
      const newPin = numbers.split('').concat(['', '', '', '']).slice(0, 4);
      setPin(newPin);

      // Focus en el último dígito ingresado o el siguiente vacío
      const nextIndex = Math.min(numbers.length, 3);
      inputRefs[nextIndex].current?.focus();
    }
  };

  const handleSubmit = () => {
    const pinValue = pin.join('');

    if (pinValue.length !== 4) {
      setError('Debes ingresar los 4 dígitos del PIN');
      return;
    }

    onConfirm(pinValue);
  };

  const handleClose = () => {
    if (!loading) {
      onCancel();
    }
  };

  if (!open) return null;

  const isPinComplete = pin.every(digit => digit !== '');

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.titleContainer}>
            <Lock className={styles.icon} size={24} />
            <h2 className={styles.title}>{title}</h2>
          </div>
          <button
            className={styles.closeButton}
            onClick={handleClose}
            disabled={loading}
            type="button"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className={styles.content}>
          <p className={styles.description}>{description}</p>

          {/* PIN Inputs */}
          <div className={styles.pinContainer}>
            {pin.map((digit, index) => (
              <input
                key={index}
                ref={inputRefs[index]}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(e) => handleChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                onPaste={handlePaste}
                className={styles.pinInput}
                disabled={loading}
                autoComplete="off"
              />
            ))}
          </div>

          {/* Error Message */}
          {error && (
            <div className={styles.errorMessage}>
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          {/* Helper Text */}
          <p className={styles.helperText}>
            Ingresa el código PIN de 4 dígitos proporcionado por el administrador
          </p>
        </div>

        {/* Footer */}
        <div className={styles.footer}>
          <Button
            onClick={handleClose}
            variant="secondary"
            disabled={loading}
          >
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            variant="primary"
            disabled={loading || !isPinComplete}
          >
            {loading ? 'Verificando...' : 'Confirmar'}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default PinDialog;

