import React from 'react';
import { CheckCircle, Clock, AlertCircle } from 'lucide-react';
import styles from './ProgressBar.module.css';

/**
 * Componente de barra de progreso para procesos largos
 * Muestra pasos, progreso y estado actual
 */
const ProgressBar = ({
    isVisible = false,
    currentStep = '',
    progress = 0,
    steps = [],
    type = 'primary' // primary, success, error
}) => {
    if (!isVisible) return null;

    const getIcon = () => {
        if (progress >= 100) return <CheckCircle size={16} />;
        if (type === 'error') return <AlertCircle size={16} />;
        return <Clock size={16} />;
    };

    const getProgressColor = () => {
        if (type === 'error') return 'var(--md-error-500)';
        if (progress >= 100) return 'var(--md-success-500)';
        return 'var(--md-primary-500)';
    };

    return (
        <div className={`${styles.overlay} ${isVisible ? styles.visible : ''}`}>
            <div className={styles.progressContainer}>
                <div className={styles.header}>
                    <div className={styles.iconContainer}>
                        {getIcon()}
                    </div>
                    <h3 className={styles.title}>
                        {progress >= 100 ? 'Proceso Completado' : 'Procesando...'}
                    </h3>
                </div>

                <div className={styles.progressBar}>
                    <div
                        className={styles.progressFill}
                        style={{
                            width: `${Math.min(progress, 100)}%`,
                            backgroundColor: getProgressColor()
                        }}
                    />
                </div>

                <div className={styles.progressText}>
                    {Math.round(progress)}% - {currentStep}
                </div>

                {steps.length > 0 && (
                    <div className={styles.stepsContainer}>
                        <h4 className={styles.stepsTitle}>Pasos del proceso:</h4>
                        <ul className={styles.stepsList}>
                            {steps.map((step, index) => {
                                const stepProgress = (100 / steps.length) * (index + 1);
                                const isCompleted = progress >= stepProgress;
                                const isCurrent = progress >= (stepProgress - (100 / steps.length)) && progress < stepProgress;

                                return (
                                    <li
                                        key={index}
                                        className={`${styles.step} ${isCompleted ? styles.completed : ''
                                            } ${isCurrent ? styles.current : ''}`}
                                    >
                                        <div className={styles.stepNumber}>
                                            {isCompleted ? '✓' : index + 1}
                                        </div>
                                        <span className={styles.stepText}>{step}</span>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                )}

                <div className={styles.note}>
                    {progress < 100 ? (
                        <span>Por favor espere, no cierre esta ventana ni actualice la página</span>
                    ) : (
                        <span>Redirigiendo automáticamente...</span>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ProgressBar;
