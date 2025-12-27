import React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import Button from '../Button/Button';
import styles from './ConfirmDialog.module.css';

const ConfirmDialog = ({
    open = false,
    title = 'Confirmar acción',
    message,
    confirmText = 'Confirmar',
    cancelText = 'Cancelar',
    variant = 'danger', // 'danger', 'warning', 'info'
    onConfirm,
    onCancel,
    loading = false
}) => {
    if (!open) return null;

    const iconsByVariant = {
        danger: <AlertTriangle size={24} className={styles.iconDanger} />,
        warning: <AlertTriangle size={24} className={styles.iconWarning} />,
        info: <AlertTriangle size={24} className={styles.iconInfo} />
    };

    const handleBackdropClick = (e) => {
        if (e.target === e.currentTarget) {
            e.stopPropagation(); // Detener propagación para no cerrar modales padres
            onCancel();
        }
    };

    const handleDialogClick = (e) => {
        e.stopPropagation(); // Detener propagación en el contenido del diálogo
    };

    return (
        <div className={styles.overlay} onClick={handleBackdropClick}>
            <div className={`${styles.dialog} ${styles[variant]}`} onClick={handleDialogClick}>
                {/* Header */}
                <div className={styles.header}>
                    <div className={styles.titleContainer}>
                        {iconsByVariant[variant]}
                        <h3 className={styles.title}>{title}</h3>
                    </div>
                    <button
                        onClick={onCancel}
                        className={styles.closeButton}
                        disabled={loading}
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Content */}
                <div className={styles.content}>
                    <p className={styles.message}>{message}</p>
                </div>

                {/* Actions */}
                <div className={styles.actions}>
                    <Button
                        onClick={onCancel}
                        variant="secondary"
                        disabled={loading}
                    >
                        {cancelText}
                    </Button>
                    <Button
                        onClick={onConfirm}
                        variant={variant === 'danger' ? 'danger' : 'primary'}
                        disabled={loading}
                    >
                        {loading ? 'Procesando...' : confirmText}
                    </Button>
                </div>
            </div>
        </div>
    );
};

export default ConfirmDialog;
