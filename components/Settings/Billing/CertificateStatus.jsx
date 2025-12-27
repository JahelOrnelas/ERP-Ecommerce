'use client';

import { CheckCircle2, XCircle, AlertCircle, Clock } from 'lucide-react';
import styles from './CertificateStatus.module.css';

/**
 * Componente para mostrar el estado y vigencia de certificados CSD
 */
const CertificateStatus = ({ 
  hasCertificates = false,
  validFrom = null,
  validTo = null,
  noCertificado = null,
  showDetails = true 
}) => {
  if (!hasCertificates) {
    return (
      <div className={styles.container}>
        <div className={styles.statusBadge}>
          <XCircle size={20} className={styles.iconError} />
          <span className={styles.statusText}>Sin certificados</span>
        </div>
        {showDetails && (
          <p className={styles.detailText}>
            No se han cargado los certificados CSD (.cer y .key)
          </p>
        )}
      </div>
    );
  }

  const now = new Date();
  const validFromDate = validFrom ? new Date(validFrom) : null;
  const validToDate = validTo ? new Date(validTo) : null;
  
  let status = 'unknown';
  let statusText = 'Estado desconocido';
  let statusIcon = <AlertCircle size={20} className={styles.iconWarning} />;
  let daysUntilExpiry = null;

  if (validToDate) {
    const daysDiff = Math.floor((validToDate - now) / (1000 * 60 * 60 * 24));
    
    if (validToDate < now) {
      status = 'expired';
      statusText = 'Certificado expirado';
      statusIcon = <XCircle size={20} className={styles.iconError} />;
    } else if (daysDiff <= 30) {
      status = 'expiring';
      statusText = `Expira en ${daysDiff} día${daysDiff !== 1 ? 's' : ''}`;
      statusIcon = <AlertCircle size={20} className={styles.iconWarning} />;
      daysUntilExpiry = daysDiff;
    } else {
      status = 'valid';
      statusText = 'Certificado vigente';
      statusIcon = <CheckCircle2 size={20} className={styles.iconSuccess} />;
      daysUntilExpiry = daysDiff;
    }
  }

  return (
    <div className={styles.container}>
      <div className={`${styles.statusBadge} ${styles[status]}`}>
        {statusIcon}
        <span className={styles.statusText}>{statusText}</span>
      </div>
      
      {showDetails && (
        <div className={styles.details}>
          {noCertificado && (
            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>Número de Certificado:</span>
              <span className={styles.detailValue}>{noCertificado}</span>
            </div>
          )}
          
          {validFromDate && (
            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>Válido desde:</span>
              <span className={styles.detailValue}>
                {validFromDate.toLocaleDateString('es-MX', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })}
              </span>
            </div>
          )}
          
          {validToDate && (
            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>Válido hasta:</span>
              <span className={styles.detailValue}>
                {validToDate.toLocaleDateString('es-MX', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })}
                {daysUntilExpiry !== null && daysUntilExpiry > 0 && (
                  <span className={styles.daysRemaining}>
                    {' '}({daysUntilExpiry} día{daysUntilExpiry !== 1 ? 's' : ''} restante{daysUntilExpiry !== 1 ? 's' : ''})
                  </span>
                )}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default CertificateStatus;

