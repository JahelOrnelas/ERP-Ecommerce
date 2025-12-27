'use client';

import React, { useState } from 'react';
import { X, Wallet, DollarSign } from 'lucide-react';
import Button from '../../UI/Button/Button';
import TextInput from '../../UI/TextInput/TextInput';
import DenominationsInput from '../DenominationsInput/DenominationsInput';
import {
  Denomination,
  initializeDenominations,
  calculateDenominationsTotal,
  validateDenominations
} from '@/lib/cashbox/cashbox-helpers';
import styles from './OpenCashboxModal.module.css';

interface OpenCashboxModalProps {
  open: boolean;
  cashboxName: string;
  onConfirm: (data: { 
    openingAmount?: number;
    denominations?: Denomination[];
    observations?: string;
  }) => Promise<void>;
  onCancel: () => void;
  loading?: boolean;
}

const OpenCashboxModal: React.FC<OpenCashboxModalProps> = ({
  open,
  cashboxName,
  onConfirm,
  onCancel,
  loading = false
}) => {
  const [useDenominations, setUseDenominations] = useState(false);
  const [openingAmount, setOpeningAmount] = useState('');
  const [denominations, setDenominations] = useState<Denomination[]>(initializeDenominations());
  const [observations, setObservations] = useState('');
  const [errors, setErrors] = useState<{ openingAmount?: string; denominations?: string }>({});

  if (!open) return null;

  const validateForm = () => {
    const newErrors: { openingAmount?: string; denominations?: string } = {};

    if (useDenominations) {
      const filteredDenominations = denominations.filter(d => d.quantity > 0);
      const validation = validateDenominations(filteredDenominations);
      if (!validation.valid) {
        newErrors.denominations = validation.error || 'Debe ingresar al menos una denominación';
      }
    } else {
      const amount = parseFloat(openingAmount);
      if (!openingAmount || openingAmount.trim() === '') {
        newErrors.openingAmount = 'El monto inicial es requerido';
      } else if (isNaN(amount)) {
        newErrors.openingAmount = 'Ingresa un monto válido';
      } else if (amount < 0) {
        newErrors.openingAmount = 'El monto no puede ser negativo';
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
        openingAmount: parseFloat(openingAmount),
        observations: observations.trim() || undefined
      });
    }

    // Reset form
    setUseDenominations(false);
    setOpeningAmount('');
    setDenominations(initializeDenominations());
    setObservations('');
    setErrors({});
  };

  const handleCancel = () => {
    setUseDenominations(false);
    setOpeningAmount('');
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
    // Solo permitir números y un punto decimal
    const regex = /^\d*\.?\d{0,2}$/;
    if (regex.test(value) || value === '') {
      setOpeningAmount(value);
      if (errors.openingAmount) {
        setErrors({ ...errors, openingAmount: undefined });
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
              <Wallet size={24} />
            </div>
            <div>
              <h3 className={styles.title}>Abrir Caja</h3>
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
          <div className={styles.infoBox}>
            <DollarSign size={20} className={styles.infoIcon} />
            <p className={styles.infoText}>
              {useDenominations
                ? 'Ingresa la cantidad de cada denominación. El total se calculará automáticamente.'
                : 'Ingresa el monto inicial con el que abrirás la caja. Este será el punto de partida para el control de efectivo de tu sesión.'}
            </p>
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
                ? 'Ingresa billetes y monedas individualmente'
                : 'Ingresa solo el monto total'}
            </p>
          </div>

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
                label="Monto Inicial"
                value={openingAmount}
                onChange={handleAmountChange}
                placeholder="0.00"
                type="text"
                required
                error={errors.openingAmount}
                disabled={loading}
                autoFocus
              />
            </div>
          )}

          <div className={styles.formGroup}>
            <TextInput
              label="Observaciones (opcional)"
              value={observations}
              onChange={setObservations}
              placeholder="Notas adicionales..."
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
            icon={<Wallet size={18} />}
          >
            {loading ? 'Abriendo...' : 'Abrir Caja'}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default OpenCashboxModal;

