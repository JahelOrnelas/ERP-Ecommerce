'use client';

import React, { useState, useEffect } from 'react';
import { X, TrendingUp, TrendingDown, Minus, DollarSign } from 'lucide-react';
import Button from '../../UI/Button/Button';
import TextInput from '../../UI/TextInput/TextInput';
import styles from './CashMovementModal.module.css';

type MovementType = 'INGRESO' | 'RETIRO' | 'GASTO';

interface CashMovementModalProps {
  open: boolean;
  type: MovementType | null;
  cashboxName: string;
  onConfirm: (data: {
    type: MovementType;
    amount: number;
    concept: string;
    note?: string;
  }) => Promise<void>;
  onCancel: () => void;
  loading?: boolean;
}

const CashMovementModal: React.FC<CashMovementModalProps> = ({
  open,
  type,
  cashboxName,
  onConfirm,
  onCancel,
  loading = false
}) => {
  const [amount, setAmount] = useState('');
  const [concept, setConcept] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<{
    amount?: string;
    concept?: string;
  }>({});

  useEffect(() => {
    if (open) {
      // Reset form when modal opens
      setAmount('');
      setConcept('');
      setNote('');
      setErrors({});
    }
  }, [open]);

  if (!open || !type) return null;

  const getTypeConfig = (movementType: MovementType) => {
    const configs = {
      INGRESO: {
        title: 'Registrar Ingreso',
        description: 'Registra un ingreso adicional de efectivo a la caja',
        icon: <TrendingUp size={24} />,
        color: '#10b981',
        gradient: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
        placeholder: 'Ej: Pago de deuda, Venta especial...'
      },
      RETIRO: {
        title: 'Registrar Retiro',
        description: 'Registra un retiro de efectivo de la caja',
        icon: <TrendingDown size={24} />,
        color: '#f59e0b',
        gradient: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
        placeholder: 'Ej: Envío a banco, Cambio...'
      },
      GASTO: {
        title: 'Registrar Gasto',
        description: 'Registra un gasto pagado desde la caja',
        icon: <Minus size={24} />,
        color: '#ef4444',
        gradient: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
        placeholder: 'Ej: Compra de insumos, Pago de servicio...'
      }
    };
    return configs[movementType];
  };

  const typeConfig = getTypeConfig(type);

  const validateForm = () => {
    const newErrors: {
      amount?: string;
      concept?: string;
    } = {};

    // Validate amount
    const parsedAmount = parseFloat(amount);
    if (!amount || amount.trim() === '') {
      newErrors.amount = 'El monto es requerido';
    } else if (isNaN(parsedAmount)) {
      newErrors.amount = 'Ingresa un monto válido';
    } else if (parsedAmount <= 0) {
      newErrors.amount = 'El monto debe ser mayor a cero';
    }

    // Validate concept
    if (!concept || concept.trim() === '') {
      newErrors.concept = 'El concepto es requerido';
    } else if (concept.trim().length < 3) {
      newErrors.concept = 'El concepto debe tener al menos 3 caracteres';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleConfirm = async () => {
    if (!validateForm()) return;

    await onConfirm({
      type,
      amount: parseFloat(amount),
      concept: concept.trim(),
      note: note.trim() || undefined
    });

    // Reset form
    setAmount('');
    setConcept('');
    setNote('');
    setErrors({});
  };

  const handleCancel = () => {
    setAmount('');
    setConcept('');
    setNote('');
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
      setAmount(value);
      if (errors.amount) {
        setErrors({ ...errors, amount: undefined });
      }
    }
  };

  const handleConceptChange = (value: string) => {
    setConcept(value);
    if (errors.concept) {
      setErrors({ ...errors, concept: undefined });
    }
  };

  return (
    <div className={styles.overlay} onClick={handleBackdropClick}>
      <div className={styles.modal}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.titleContainer}>
            <div
              className={styles.iconWrapper}
              style={{ background: typeConfig.gradient }}
            >
              {typeConfig.icon}
            </div>
            <div>
              <h3 className={styles.title}>{typeConfig.title}</h3>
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
          <div
            className={styles.infoBox}
            style={{ 
              backgroundColor: `${typeConfig.color}15`,
              borderLeftColor: typeConfig.color
            }}
          >
            <DollarSign size={20} style={{ color: typeConfig.color }} />
            <p className={styles.infoText} style={{ color: typeConfig.color }}>
              {typeConfig.description}
            </p>
          </div>

          <div className={styles.formGroup}>
            <TextInput
              label="Monto"
              value={amount}
              onChange={handleAmountChange}
              placeholder="0.00"
              type="text"
              required
              error={errors.amount}
              disabled={loading}
              autoFocus
            />
          </div>

          <div className={styles.formGroup}>
            <TextInput
              label="Concepto"
              value={concept}
              onChange={handleConceptChange}
              placeholder={typeConfig.placeholder}
              type="text"
              required
              error={errors.concept}
              disabled={loading}
            />
          </div>

          <div className={styles.formGroup}>
            <TextInput
              label="Nota Adicional (opcional)"
              value={note}
              onChange={setNote}
              placeholder="Información adicional..."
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
            variant={type === 'GASTO' || type === 'RETIRO' ? 'danger' : 'primary'}
            disabled={loading}
            loading={loading}
            icon={typeConfig.icon}
          >
            {loading ? 'Registrando...' : 'Registrar'}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default CashMovementModal;

