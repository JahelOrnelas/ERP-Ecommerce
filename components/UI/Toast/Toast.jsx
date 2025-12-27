'use client';

import { useEffect } from 'react';
import { CheckCircle, AlertTriangle, Info, XCircle, X } from 'lucide-react';
import styles from './Toast.module.css';

const iconByType = {
  success: <CheckCircle size={18} />,
  error: <XCircle size={18} />,
  warning: <AlertTriangle size={18} />,
  info: <Info size={18} />
};

const Toast = ({
  id,
  type = 'info',
  title,
  message,
  autoClose = false,
  autoCloseMs = 0,
  onClose
}) => {
  useEffect(() => {
    if (!autoClose || !autoCloseMs) return undefined;

    const timer = setTimeout(() => {
      onClose?.(id);
    }, autoCloseMs);

    return () => clearTimeout(timer);
  }, [autoClose, autoCloseMs, id, onClose]);

  return (
    <div className={`${styles.toast} ${styles[type] || ''}`}>
      <div className={styles.icon}>
        {iconByType[type] || iconByType.info}
      </div>
      <div className={styles.content}>
        {title && <p className={styles.title}>{title}</p>}
        {message && <p className={styles.message}>{message}</p>}
      </div>
      <button
        className={styles.closeButton}
        type="button"
        aria-label="Cerrar notificación"
        onClick={() => onClose?.(id)}
      >
        <X size={14} />
      </button>
    </div>
  );
};

export default Toast;

