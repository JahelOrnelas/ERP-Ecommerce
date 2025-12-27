import React from 'react';
import { Navigate } from 'react-router-dom';
import { useUser } from '../../contexts/UserContext';
import styles from './ProtectedRouteWithUser.module.css';

const ProtectedRouteWithUser = ({
    children,
    redirectTo = "/login",
    fallbackComponent = null,
}) => {
    const { isAuthenticated, userExists, userLoading, userError } = useUser();

    // Si no está autenticado, redirigir al login
    if (!isAuthenticated && !userLoading) {
        return <Navigate to={redirectTo} replace />;
    }

    // Si está cargando, mostrar loading
    if (userLoading) {
        return (
            <div className={styles.container}>
                <div className={styles.content}>
                    <div className={styles.loadingSpinner}></div>
                    <p className={styles.loadingText}>Verificando usuario...</p>
                </div>
            </div>
        );
    }

    // Si hay error, mostrar error
    if (userError) {
        return (
            <div className={styles.container}>
                <div className={styles.content}>
                    <div className={styles.errorContainer}>
                        <h3 className={styles.errorTitle}>Error de conexión</h3>
                        <p className={styles.errorMessage}>{userError}</p>
                    </div>
                    <button
                        onClick={() => window.location.reload()}
                        className={styles.button}
                    >
                        Reintentar
                    </button>
                </div>
            </div>
        );
    }

    // Si el usuario no existe en Eureka-Center, mostrar componente de fallback
    if (!userExists) {
        if (fallbackComponent) {
            return fallbackComponent;
        }

        return (
            <div className={styles.container}>
                <div className={styles.content}>
                    <div className={styles.warningContainer}>
                        <h3 className={styles.warningTitle}>Usuario no registrado</h3>
                        <p className={styles.warningMessage}>
                            Tu cuenta no está registrada en el sistema.
                            Contacta al administrador para obtener acceso.
                        </p>
                    </div>
                    <button
                        onClick={() => window.location.href = redirectTo}
                        className={styles.button}
                    >
                        Volver al login
                    </button>
                </div>
            </div>
        );
    }

    // Si todo está bien, mostrar el contenido
    return children;
};

export default ProtectedRouteWithUser; 