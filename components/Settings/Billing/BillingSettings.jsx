'use client';

import React, { useState, useEffect } from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
import { useBilling } from '../../../hooks/useBilling';
import { usePlanPermissions } from '../../../hooks/usePlanPermissions';
import ModuleAccessDenied from '../../UI/ModuleAccessDenied/ModuleAccessDenied';
import BillingOnboardingWizard from './BillingOnboardingWizard';
import BillingManagement from './BillingManagement';
import styles from './BillingSettings.module.css';

/**
 * Componente principal de configuración de facturación
 * Detecta si es primera vez y muestra wizard o vista de gestión
 */
const BillingSettings = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [billingStatus, setBillingStatus] = useState(null);
  const [isFirstTime, setIsFirstTime] = useState(false);
  const [wizardCompleted, setWizardCompleted] = useState(false);

  const { getBillingStatus } = useBilling();
  const { hasModuleAccess, isLoading: isLoadingPermissions } = usePlanPermissions();

  useEffect(() => {
    loadBillingStatus();
  }, []);

  const loadBillingStatus = async () => {
    try {
      setLoading(true);
      setError(null);
      const status = await getBillingStatus();
      setBillingStatus(status);
      setIsFirstTime(!status.hasActiveEmitter || !status.hasCertificates);
    } catch (err) {
      console.error('Error cargando estado de facturación:', err);
      setError(err.message || 'Error al cargar la configuración de facturación');
    } finally {
      setLoading(false);
    }
  };

  const handleWizardComplete = () => {
    setWizardCompleted(true);
    setIsFirstTime(false);
    loadBillingStatus();
  };

  // Verificar acceso al módulo de facturación
  if (!isLoadingPermissions && !hasModuleAccess('BILLING_ENABLED')) {
    return (
      <ModuleAccessDenied
        moduleName="Facturación Electrónica"
        message="El módulo de facturación electrónica no está disponible en tu plan actual."
        moduleCode="BILLING_ENABLED"
      />
    );
  }

  if (loading || isLoadingPermissions) {
    return (
      <div className={styles.loadingContainer}>
        <Loader2 size={32} className={styles.spinner} />
        <p>Cargando configuración de facturación...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.errorContainer}>
        <AlertCircle size={32} className={styles.errorIcon} />
        <h3>Error</h3>
        <p>{error}</p>
        <button
          className={styles.retryButton}
          onClick={loadBillingStatus}
        >
          Reintentar
        </button>
      </div>
    );
  }

  // Mostrar wizard si es primera vez y no se ha completado
  if (isFirstTime && !wizardCompleted) {
    return (
      <BillingOnboardingWizard
        onComplete={handleWizardComplete}
        initialBillingStatus={billingStatus}
      />
    );
  }

  // Mostrar vista de gestión
  return (
    <BillingManagement
      billingStatus={billingStatus}
      onRefresh={loadBillingStatus}
    />
  );
};

export default BillingSettings;

