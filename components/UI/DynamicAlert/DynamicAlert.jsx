import React from 'react';
import { AlertTriangle, Info, X } from 'lucide-react';
import styles from './DynamicAlert.module.css';

/**
 * Componente para mostrar alertas dinámicas durante la captura
 * Muestra errores y advertencias en tiempo real
 */
const DynamicAlert = ({ alerts = [], onDismiss }) => {
    if (alerts.length === 0) return null;

    return (
        <div className={styles.alertContainer}>
            {alerts.map((alert, index) => (
                <div
                    key={index}
                    className={`${styles.alert} ${styles[alert.type]}`}
                >
                    <div className={styles.alertIcon}>
                        {alert.type === 'error' ? (
                            <AlertTriangle size={16} />
                        ) : (
                            <Info size={16} />
                        )}
                    </div>

                    <div className={styles.alertContent}>
                        <div className={styles.alertMessage}>
                            {alert.message}
                        </div>

                        {alert.action && (
                            <div className={styles.alertAction}>
                                <strong>Acción:</strong> {alert.action}
                            </div>
                        )}

                        {alert.suggestion && (
                            <div className={styles.alertSuggestion}>
                                <strong>Sugerencia:</strong> {alert.suggestion}
                            </div>
                        )}
                    </div>

                    {onDismiss && (
                        <button
                            className={styles.dismissButton}
                            onClick={() => onDismiss(index)}
                            title="Cerrar alerta"
                        >
                            <X size={14} />
                        </button>
                    )}
                </div>
            ))}
        </div>
    );
};

export default DynamicAlert;
