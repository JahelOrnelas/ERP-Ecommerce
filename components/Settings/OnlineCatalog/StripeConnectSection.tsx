'use client';

import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  CheckCircle,
  AlertCircle,
  ExternalLink,
  RefreshCw,
  Loader2,
  Shield,
  Wallet,
  ArrowRight,
  Info,
} from 'lucide-react';
import styles from './StripeConnectSection.module.css';

interface ConnectAccountStatus {
  hasAccount: boolean;
  stripeAccountId?: string;
  accountStatus?: 'PENDING' | 'ONBOARDING' | 'ACTIVE' | 'RESTRICTED' | 'DISABLED';
  chargesEnabled?: boolean;
  payoutsEnabled?: boolean;
  detailsSubmitted?: boolean;
  onboardingCompleted?: boolean;
  requirements?: {
    currently_due?: string[];
    eventually_due?: string[];
    past_due?: string[];
  };
}

interface StripeConnectSectionProps {
  onStatusChange?: (isActive: boolean) => void;
  hideHeader?: boolean;
}

const StripeConnectSection: React.FC<StripeConnectSectionProps> = ({ onStatusChange, hideHeader = false }) => {
  const [status, setStatus] = useState<ConnectAccountStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchStatus();
  }, []);

  useEffect(() => {
    if (status && onStatusChange) {
      onStatusChange(status.chargesEnabled === true);
    }
  }, [status, onStatusChange]);

  const fetchStatus = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch('/api/stripe-connect/account');
      
      if (!response.ok) {
        throw new Error('Error al obtener el estado de la cuenta');
      }
      
      const data = await response.json();
      setStatus(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
    } finally {
      setLoading(false);
    }
  };

  const handleActivate = async () => {
    try {
      setActionLoading(true);
      setError(null);
      
      const response = await fetch('/api/stripe-connect/account', {
        method: 'POST',
      });
      
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Error al crear la cuenta');
      }
      
      const data = await response.json();
      
      // Redirigir al onboarding de Stripe
      if (data.onboardingUrl) {
        window.location.href = data.onboardingUrl;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
      setActionLoading(false);
    }
  };

  const handleContinueOnboarding = async () => {
    try {
      setActionLoading(true);
      setError(null);
      
      const response = await fetch('/api/stripe-connect/account/onboarding');
      
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Error al generar el link');
      }
      
      const data = await response.json();
      
      if (data.onboardingUrl) {
        window.location.href = data.onboardingUrl;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
      setActionLoading(false);
    }
  };

  const getStatusBadge = () => {
    if (!status?.hasAccount) return null;

    const statusConfig = {
      ACTIVE: {
        icon: CheckCircle,
        label: 'Activo',
        className: styles.statusActive,
      },
      ONBOARDING: {
        icon: RefreshCw,
        label: 'En configuración',
        className: styles.statusOnboarding,
      },
      RESTRICTED: {
        icon: AlertCircle,
        label: 'Restringido',
        className: styles.statusRestricted,
      },
      PENDING: {
        icon: Loader2,
        label: 'Pendiente',
        className: styles.statusPending,
      },
      DISABLED: {
        icon: AlertCircle,
        label: 'Deshabilitado',
        className: styles.statusDisabled,
      },
    };

    const config = statusConfig[status.accountStatus || 'PENDING'];
    const Icon = config.icon;

    return (
      <span className={`${styles.statusBadge} ${config.className}`}>
        <Icon size={14} />
        {config.label}
      </span>
    );
  };

  if (loading) {
    return (
      <div className={styles.section}>
        <div className={styles.loadingState}>
          <Loader2 className={styles.spinner} size={24} />
          <span>Cargando configuración de pagos...</span>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.section}>
      {!hideHeader && (
        <div className={styles.header}>
          <div className={styles.titleRow}>
            <CreditCard size={24} className={styles.icon} />
            <div>
              <h3 className={styles.title}>Pagos Online</h3>
              <p className={styles.subtitle}>
                Recibe pagos con tarjeta directamente en tu catálogo
              </p>
            </div>
          </div>
          {getStatusBadge()}
        </div>
      )}
      {hideHeader && (
        <div style={{ marginBottom: '20px', display: 'flex', justifyContent: 'flex-end' }}>
          {getStatusBadge()}
        </div>
      )}

      {error && (
        <div className={styles.errorBanner}>
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {!status?.hasAccount ? (
        // Estado: Sin cuenta Connect
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}>
            <Wallet size={48} />
          </div>
          <h4>Activa los pagos online</h4>
          <p>
            Permite a tus clientes pagar con tarjeta de crédito o débito directamente
            en tu catálogo. Los fondos se depositarán en tu cuenta bancaria.
          </p>

          <div className={styles.benefits}>
            <div className={styles.benefit}>
              <Shield size={16} />
              <span>Pagos seguros con verificación 3D Secure</span>
            </div>
            <div className={styles.benefit}>
              <CreditCard size={16} />
              <span>Acepta Visa, Mastercard y American Express</span>
            </div>
            <div className={styles.benefit}>
              <Wallet size={16} />
              <span>Depósitos directos a tu cuenta bancaria</span>
            </div>
          </div>

          <button
            onClick={handleActivate}
            disabled={actionLoading}
            className={styles.activateButton}
          >
            {actionLoading ? (
              <>
                <Loader2 className={styles.spinner} size={18} />
                Activando...
              </>
            ) : (
              <>
                Activar pagos online
                <ArrowRight size={18} />
              </>
            )}
          </button>

          <p className={styles.disclaimer}>
            <Info size={14} />
            Se te pedirá información de tu negocio y cuenta bancaria para verificar
            tu identidad y poder recibir los depósitos.
          </p>
        </div>
      ) : status.accountStatus === 'ACTIVE' ? (
        // Estado: Cuenta activa
        <div className={styles.activeState}>
          <div className={styles.statusCard}>
            <CheckCircle size={24} className={styles.successIcon} />
            <div>
              <h4>Pagos habilitados</h4>
              <p>Tu catálogo puede recibir pagos con tarjeta</p>
            </div>
          </div>

          <div className={styles.capabilities}>
            <div className={`${styles.capability} ${status.chargesEnabled ? styles.capabilityEnabled : styles.capabilityDisabled}`}>
              <CreditCard size={16} />
              <span>Cobros</span>
              {status.chargesEnabled ? <CheckCircle size={14} /> : <AlertCircle size={14} />}
            </div>
            <div className={`${styles.capability} ${status.payoutsEnabled ? styles.capabilityEnabled : styles.capabilityDisabled}`}>
              <Wallet size={16} />
              <span>Depósitos</span>
              {status.payoutsEnabled ? <CheckCircle size={14} /> : <AlertCircle size={14} />}
            </div>
          </div>

          <button
            onClick={fetchStatus}
            className={styles.refreshButton}
          >
            <RefreshCw size={16} />
            Actualizar estado
          </button>
        </div>
      ) : (
        // Estado: En configuración o restringido
        <div className={styles.pendingState}>
          <div className={styles.statusCard}>
            <AlertCircle size={24} className={styles.warningIcon} />
            <div>
              <h4>
                {status.accountStatus === 'ONBOARDING'
                  ? 'Completa la configuración'
                  : 'Cuenta restringida'}
              </h4>
              <p>
                {status.accountStatus === 'ONBOARDING'
                  ? 'Se requiere información adicional para activar los pagos'
                  : 'Tu cuenta tiene restricciones. Completa los requisitos pendientes.'}
              </p>
            </div>
          </div>

          {status.requirements?.currently_due && status.requirements.currently_due.length > 0 && (
            <div className={styles.requirementsList}>
              <h5>Información pendiente:</h5>
              <ul>
                {status.requirements.currently_due.slice(0, 5).map((req, index) => (
                  <li key={index}>{formatRequirement(req)}</li>
                ))}
                {status.requirements.currently_due.length > 5 && (
                  <li>Y {status.requirements.currently_due.length - 5} requisitos más...</li>
                )}
              </ul>
            </div>
          )}

          <button
            onClick={handleContinueOnboarding}
            disabled={actionLoading}
            className={styles.continueButton}
          >
            {actionLoading ? (
              <>
                <Loader2 className={styles.spinner} size={18} />
                Cargando...
              </>
            ) : (
              <>
                Completar configuración
                <ExternalLink size={16} />
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
};

// Helper para formatear nombres de requisitos de Stripe
function formatRequirement(req: string): string {
  const mapping: Record<string, string> = {
    'business_profile.url': 'URL del negocio',
    'business_profile.mcc': 'Categoría del negocio',
    'individual.first_name': 'Nombre del representante',
    'individual.last_name': 'Apellido del representante',
    'individual.dob.day': 'Fecha de nacimiento',
    'individual.dob.month': 'Mes de nacimiento',
    'individual.dob.year': 'Año de nacimiento',
    'individual.address.line1': 'Dirección',
    'individual.address.city': 'Ciudad',
    'individual.address.state': 'Estado',
    'individual.address.postal_code': 'Código postal',
    'individual.phone': 'Teléfono',
    'individual.email': 'Email',
    'individual.id_number': 'RFC o CURP',
    'external_account': 'Cuenta bancaria',
    'tos_acceptance.date': 'Aceptación de términos',
    'tos_acceptance.ip': 'Aceptación de términos',
    'company.tax_id': 'RFC de la empresa',
    'company.name': 'Nombre de la empresa',
    'company.address.line1': 'Dirección de la empresa',
    'company.address.city': 'Ciudad de la empresa',
    'company.address.postal_code': 'Código postal de la empresa',
  };

  // Intentar encontrar una coincidencia parcial
  for (const [key, value] of Object.entries(mapping)) {
    if (req.includes(key)) {
      return value;
    }
  }

  // Formatear el string original
  return req
    .replace(/_/g, ' ')
    .replace(/\./g, ' - ')
    .replace(/\b\w/g, l => l.toUpperCase());
}

export default StripeConnectSection;

