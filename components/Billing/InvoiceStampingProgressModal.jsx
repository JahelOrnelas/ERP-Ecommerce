'use client';

import React from 'react';
import { X, CheckCircle, AlertCircle, Download, Loader2 } from 'lucide-react';
import styles from './InvoiceStampingProgressModal.module.css';

const InvoiceStampingProgressModal = ({
  isOpen,
  onClose,
  status, // 'idle' | 'validating' | 'stamping' | 'generating-pdf' | 'success' | 'error'
  error,
  invoice,
  onDownloadPDF,
  onDownloadXML,
  loadingPDF = false,
  loadingXML = false,
}) => {
  if (!isOpen) return null;

  const getStatusMessage = () => {
    switch (status) {
      case 'validating':
        return {
          title: 'Validando datos...',
          message: 'Verificando que todos los datos estén correctos para el timbrado',
          icon: <Loader2 size={24} className={styles.spinner} />,
        };
      case 'stamping':
        return {
          title: 'Timbrando factura...',
          message: 'Enviando la factura al PAC para su timbrado fiscal',
          icon: <Loader2 size={24} className={styles.spinner} />,
        };
      case 'generating-pdf':
        return {
          title: 'Generando PDF...',
          message: 'Creando el PDF de la factura con la plantilla configurada',
          icon: <Loader2 size={24} className={styles.spinner} />,
        };
      case 'success':
        return {
          title: '¡Factura timbrada exitosamente!',
          message: 'La factura ha sido timbrada correctamente y está lista para descargar',
          icon: <CheckCircle size={24} className={styles.successIcon} />,
        };
      case 'error':
        return {
          title: 'Error al timbrar la factura',
          message: error || 'Ocurrió un error durante el proceso de timbrado',
          icon: <AlertCircle size={24} className={styles.errorIcon} />,
        };
      default:
        return {
          title: 'Preparando...',
          message: 'Iniciando el proceso de timbrado',
          icon: <Loader2 size={24} className={styles.spinner} />,
        };
    }
  };

  const statusInfo = getStatusMessage();
  const isProcessing = status === 'validating' || status === 'stamping' || status === 'generating-pdf';
  const isComplete = status === 'success';
  const hasError = status === 'error';

  return (
    <div className={styles.modalOverlay} onClick={hasError || isComplete ? onClose : undefined}>
      <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <h2 className={styles.modalTitle}>Proceso de Timbrado</h2>
          {(hasError || isComplete) && (
            <button className={styles.closeButton} onClick={onClose}>
              <X size={20} />
            </button>
          )}
        </div>

        <div className={styles.modalBody}>
          <div className={styles.statusContainer}>
            <div className={`${styles.statusIcon} ${styles[status]}`}>
              {statusInfo.icon}
            </div>
            <h3 className={styles.statusTitle}>{statusInfo.title}</h3>
            <p className={styles.statusMessage} style={{ whiteSpace: 'pre-line' }}>
              {statusInfo.message}
            </p>

            {invoice && isComplete && (
              <div className={styles.invoiceInfo}>
                <div className={styles.infoItem}>
                  <span className={styles.infoLabel}>UUID:</span>
                  <span className={styles.infoValue}>{invoice.uuid}</span>
                </div>
                {invoice.serie && invoice.folio && (
                  <div className={styles.infoItem}>
                    <span className={styles.infoLabel}>Folio:</span>
                    <span className={styles.infoValue}>
                      {invoice.serie}-{invoice.folio}
                    </span>
                  </div>
                )}
                <div className={styles.infoItem}>
                  <span className={styles.infoLabel}>Total:</span>
                  <span className={styles.infoValue}>
                    ${parseFloat(invoice.total || '0').toLocaleString('es-MX', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>
              </div>
            )}

            {/* Barra de progreso */}
            {isProcessing && (
              <div className={styles.progressBar}>
                <div className={styles.progressFill} />
              </div>
            )}

            {/* Botones de descarga */}
            {isComplete && invoice && (
              <div className={styles.downloadButtons}>
                <button
                  className={styles.downloadButton}
                  onClick={onDownloadPDF}
                  disabled={loadingPDF}
                >
                  {loadingPDF ? (
                    <Loader2 size={18} className={styles.spinner} />
                  ) : (
                    <Download size={18} />
                  )}
                  <span>Descargar PDF</span>
                </button>
                <button
                  className={styles.downloadButton}
                  onClick={onDownloadXML}
                  disabled={loadingXML}
                >
                  {loadingXML ? (
                    <Loader2 size={18} className={styles.spinner} />
                  ) : (
                    <Download size={18} />
                  )}
                  <span>Descargar XML</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {hasError && (
          <div className={styles.modalFooter}>
            <button className={styles.closeButtonFooter} onClick={onClose}>
              Cerrar
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default InvoiceStampingProgressModal;
