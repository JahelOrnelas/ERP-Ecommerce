import React from 'react';
import { CheckCircle, AlertTriangle, Info, XCircle, X, Check } from 'lucide-react';
import styles from './ConfirmationAlert.module.css';

const iconsByType = {
  success: <CheckCircle size={20} />,
  error: <XCircle size={20} />,
  warning: <AlertTriangle size={20} />,
  info: <Info size={20} />,
};

const ConfirmationAlert = ({
  open = false,
  type = 'info',
  title,
  message,
  onClose,
  onConfirm,
  onCancel,
  showActions = false,
  confirmText = 'Confirmar',
  cancelText = 'Cancelar',
  autoCloseMs = 0,
}) => {
  React.useEffect(() => {
    if (!open || !autoCloseMs || showActions) return;
    const t = setTimeout(() => {
      onClose && onClose();
    }, autoCloseMs);
    return () => clearTimeout(t);
  }, [open, autoCloseMs, onClose, showActions]);

  if (!open) return null;

  const handleConfirm = () => {
    if (onConfirm) onConfirm();
    if (onClose) onClose();
  };

  const handleCancel = () => {
    if (onCancel) onCancel();
    if (onClose) onClose();
  };

  return (
    <div className={styles.overlay}>
      <div className={`${styles.container} ${styles[type]}`} role="alert">
        <div className={styles.icon}>{iconsByType[type] || iconsByType.info}</div>
        <div className={styles.content}>
          {title && <div className={styles.title}>{title}</div>}
          {message && <div className={styles.message}>{message}</div>}
        </div>

        <div className={styles.actions}>
          {showActions ? (
            <>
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
            </>
          ) : (
            onClose && (
              <button className={styles.closeBtn} onClick={onClose} aria-label="Cerrar">
                <X size={16} />
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
};

export default ConfirmationAlert;
