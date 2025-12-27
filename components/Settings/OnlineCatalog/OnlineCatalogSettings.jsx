'use client';

import React, { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import styles from './OnlineCatalogSettings.module.css';

// Importar componentes nuevos
import OnlineCatalogWizard from './OnlineCatalogWizard';
import OnlineCatalogAdvancedSettings from './OnlineCatalogAdvancedSettings';
import ModuleAccessDenied from '../../UI/ModuleAccessDenied/ModuleAccessDenied';
import UpgradeModal from '../../UI/UpgradeModal';

/**
 * Componente orquestador que decide qué vista mostrar:
 * - ModuleAccessDenied: Si el módulo no está disponible en el plan
 * - OnlineCatalogWizard: Si no existe catálogo (primera vez)
 * - OnlineCatalogAdvancedSettings: Si ya existe catálogo (configuración avanzada)
 */
const OnlineCatalogSettings = () => {
  const [loading, setLoading] = useState(true);
  const [catalog, setCatalog] = useState(null);
  const [tenantName, setTenantName] = useState('');
  const [error, setError] = useState(null);
  const [accessDenied, setAccessDenied] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  useEffect(() => {
    loadCatalog();
    loadTenantInfo();
  }, []);

  const loadTenantInfo = async () => {
    try {
      // Intentar obtener info del tenant desde el contexto o API
      const response = await fetch('/api/auth/session');
      if (response.ok) {
        const data = await response.json();
        if (data.tenant?.name) {
          setTenantName(data.tenant.name);
        }
      }
    } catch (error) {
      console.error('Error cargando info del tenant:', error);
    }
  };

  const loadCatalog = async () => {
    try {
      setLoading(true);
      setAccessDenied(false);
      const response = await fetch('/api/online-catalog/config');

      if (response.status === 403) {
        // Acceso denegado - módulo no disponible en el plan
        let errorMessage = 'El catálogo en línea no está disponible en tu plan actual';
        try {
          const data = await response.json();
          errorMessage = data.error || errorMessage;
        } catch (e) {
          // Si no hay JSON, usar mensaje por defecto
        }
        setAccessDenied(true);
        setError(errorMessage);
        return;
      } else if (response.status === 404) {
        // No existe catálogo, mostrar wizard de activación
        setCatalog(null);
      } else if (response.ok) {
        const data = await response.json();
        setCatalog(data.catalog);
        // Si el catálogo existe pero el onboarding no está completo, mostrar wizard
        if (data.catalog && !data.catalog.onboardingCompleted) {
          // Mantener el catálogo para pre-llenar datos, pero mostrar wizard
          setCatalog(data.catalog);
        }
      } else {
        throw new Error('Error al cargar el catálogo');
      }
    } catch (error) {
      console.error('Error cargando catálogo:', error);
      setError('Error al cargar la configuración del catálogo');
    } finally {
      setLoading(false);
    }
  };

  const handleWizardComplete = (newCatalog) => {
    setCatalog(newCatalog);
    // Opcionalmente mostrar un mensaje de éxito
  };

  const handleSave = (updatedCatalog) => {
    setCatalog(updatedCatalog);
  };

  const getCurrentDomain = () => {
    if (typeof window !== 'undefined') {
      return window.location.origin;
    }
    return 'localhost:3000';
  };

  const catalogUrl = catalog ? `${getCurrentDomain()}/shop/${catalog.subdomain}` : null;

  // Loading state
  if (loading) {
    return (
      <div className={styles.loadingContainer}>
        <Loader2 className={styles.spinner} />
        <p>Cargando configuración...</p>
      </div>
    );
  }

  // Access denied state
  if (accessDenied) {
    return (
      <>
        <ModuleAccessDenied
          moduleName="Catálogo en Línea"
          message={error || 'El catálogo en línea no está disponible en tu plan actual.'}
          moduleCode="ONLINE_CATALOG_ENABLED"
        />
        <UpgradeModal
          isOpen={showUpgradeModal}
          onClose={() => setShowUpgradeModal(false)}
          featureName="Catálogo en Línea"
          message="El catálogo en línea no está disponible en tu plan actual. Actualiza tu plan para acceder a esta funcionalidad."
        />
      </>
    );
  }

  // No catalog or onboarding not completed - show wizard
  if (!catalog || !catalog.onboardingCompleted) {
    return (
      <OnlineCatalogWizard
        tenantName={tenantName}
        onComplete={handleWizardComplete}
        onCancel={null}
      />
    );
  }

  // Catalog exists and onboarding completed - show advanced settings
  return (
    <>
      <OnlineCatalogAdvancedSettings
        catalog={catalog}
        onSave={handleSave}
      />
    </>
  );
};

export default OnlineCatalogSettings;
