'use client';

import React, { useEffect } from 'react';
import { CheckCircle, AlertTriangle, Info, XCircle, X } from 'lucide-react';
import styles from './Alert.module.css';

const iconsByType = {
    success: <CheckCircle size={20} />,
    error: <XCircle size={20} />,
    warning: <AlertTriangle size={20} />,
    info: <Info size={20} />,
};

const Alert = ({
    open = false,
    type = 'info',
    title,
    message,
    onClose,
    autoCloseMs = 0,
}) => {
    useEffect(() => {
        if (!open || !autoCloseMs) return;
        const t = setTimeout(() => {
            onClose && onClose();
        }, autoCloseMs);
        return () => clearTimeout(t);
    }, [open, autoCloseMs, onClose]);

    if (!open) return null;

    return (
        <div className={`${styles.container} ${styles[type]}`} role="alert">
            <div className={styles.icon}>{iconsByType[type] || iconsByType.info}</div>
            <div className={styles.content}>
                {title && <div className={styles.title}>{title}</div>}
                {message && <div className={styles.message}>{message}</div>}
            </div>
            {onClose && (
                <button className={styles.closeBtn} onClick={onClose} aria-label="Cerrar">
                    <X size={16} />
                </button>
            )}
        </div>
    );
};

export default Alert;


