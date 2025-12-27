import React from 'react';
import { AlertTriangle, Check, X } from 'lucide-react';
import styles from './SimpleConfirm.module.css';

const SimpleConfirm = ({
  open = false,
  title,
  message,
  onConfirm,
  onCancel,
  confirmText = 'Confirmar',
  cancelText = 'Cancelar'
}) => {
  if (!open) return null;

  const handleConfirm = () => {
    if (onConfirm) onConfirm();
  };

  const handleCancel = () => {
    if (onCancel) onCancel();
  };

  return (
    <div className={styles.overlay} onClick={handleCancel}>
      <div className={styles.dialog} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <div className={styles.icon}>
            <AlertTriangle size={24} />
          </div>
          <h3 className={styles.title}>{title}</h3>
        </div>

        <div className={styles.content}>
          <p className={styles.message}>{message}</p>
        </div>

        <div className={styles.actions}>
          <button
            className={`${styles.button} ${styles.cancelButton}`}
            onClick={handleCancel}
          >
            {cancelText}
          </button>
          <button
            className={`${styles.button} ${styles.confirmButton}`}
            onClick={handleConfirm}
          >
            <Check size={16} />
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SimpleConfirm;
