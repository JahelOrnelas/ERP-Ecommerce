'use client';

import { CheckCircle2, XCircle, AlertCircle, FileText, Settings } from 'lucide-react';
import CertificateStatus from './CertificateStatus';
import styles from './BillingStatusCard.module.css';

/**
 * Card con resumen visual del estado de facturación
 */
const BillingStatusCard = ({ 
  isEnabled = false,
  hasActiveEmitter = false,
  hasCertificates = false,
  certificateExpiry = null,
  activeEmitter = null,
  onToggleEnabled = null,
  onConfigure = null
}) => {
  const isReady = isEnabled && hasActiveEmitter && hasCertificates && 
                  (!certificateExpiry || new Date(certificateExpiry) > new Date());
  
  const isExpiring = certificateExpiry && new Date(certificateExpiry) <= new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const isExpired = certificateExpiry && new Date(certificateExpiry) < new Date();

  let statusColor = 'error';
  let statusIcon = <XCircle size={24} />;
  let statusText = 'No configurado';

  if (isReady && !isExpiring && !isExpired) {
    statusColor = 'success';
    statusIcon = <CheckCircle2 size={24} />;
    statusText = 'Activo y listo';
  } else if (isEnabled && hasActiveEmitter && hasCertificates && (isExpiring || isExpired)) {
    statusColor = 'warning';
    statusIcon = <AlertCircle size={24} />;
    statusText = isExpired ? 'Certificado expirado' : 'Certificado próximo a vencer';
  } else if (isEnabled && hasActiveEmitter && !hasCertificates) {
    statusColor = 'warning';
    statusIcon = <AlertCircle size={24} />;
    statusText = 'Faltan certificados';
  } else if (isEnabled && !hasActiveEmitter) {
    statusColor = 'warning';
    statusIcon = <AlertCircle size={24} />;
    statusText = 'Sin emisor activo';
  } else if (!isEnabled) {
    statusColor = 'info';
    statusIcon = <Settings size={24} />;
    statusText = 'Desactivado';
  }

  return (
    <div className={`${styles.card} ${styles[statusColor]}`}>
      <div className={styles.header}>
        <div className={styles.statusSection}>
          <div className={styles.iconWrapper}>
            {statusIcon}
          </div>
          <div className={styles.statusInfo}>
            <h3 className={styles.title}>Estado de Facturación</h3>
            <p className={styles.statusText}>{statusText}</p>
          </div>
        </div>
        {onToggleEnabled && (
          <label className={styles.toggle}>
            <input
              type="checkbox"
              checked={isEnabled}
              onChange={(e) => onToggleEnabled(e.target.checked)}
            />
            <span className={styles.toggleLabel}>
              {isEnabled ? 'Activado' : 'Desactivado'}
            </span>
          </label>
        )}
      </div>

      {activeEmitter && (
        <div className={styles.emitterInfo}>
          <div className={styles.emitterRow}>
            <span className={styles.emitterLabel}>Emisor:</span>
            <span className={styles.emitterValue}>
              {activeEmitter.rfc} - {activeEmitter.razonSocial}
            </span>
          </div>
        </div>
      )}

      {hasActiveEmitter && (
        <div className={styles.certificateSection}>
          <CertificateStatus
            hasCertificates={hasCertificates}
            validFrom={activeEmitter?.certValidFrom}
            validTo={activeEmitter?.certValidTo}
            noCertificado={activeEmitter?.noCertificado}
            showDetails={true}
          />
        </div>
      )}

      {!hasActiveEmitter && onConfigure && (
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.configureButton}
            onClick={onConfigure}
          >
            <FileText size={16} />
            Configurar Facturación
          </button>
        </div>
      )}
    </div>
  );
};

export default BillingStatusCard;

