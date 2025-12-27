'use client';

import React, { useState, useEffect } from 'react';
import { X, AlertCircle } from 'lucide-react';
import styles from './InvoiceCancelModal.module.css';

const CANCELACION_MOTIVOS = [
  {
    value: '01',
    label: '01 - Comprobante emitido con errores con relación',
    description: 'El comprobante fue emitido con errores y será reemplazado por otro comprobante',
    requiresFolio: true
  },
  {
    value: '02',
    label: '02 - Comprobante emitido con errores sin relación',
    description: 'El comprobante fue emitido con errores y no será reemplazado',
    requiresFolio: false
  },
  {
    value: '03',
    label: '03 - No se llevó a cabo la operación',
    description: 'La operación comercial no se realizó',
    requiresFolio: false
  },
  {
    value: '04',
    label: '04 - Operación nominativa relacionada en la factura global',
    description: 'La operación se incluirá en una factura global',
    requiresFolio: false
  }
];

const InvoiceCancelModal = ({
  isOpen,
  onClose,
  onConfirm,
  invoiceId,
  invoiceUuid
}) => {
  const [motivo, setMotivo] = useState('');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('');
  const [activeInvoices, setActiveInvoices] = useState([]);
  const [loadingInvoices, setLoadingInvoices] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen && motivo === '01') {
      fetchActiveInvoices();
    }
  }, [isOpen, motivo]);

  const fetchActiveInvoices = async () => {
    setLoadingInvoices(true);
    setError(null);
    try {
      const response = await fetch('/api/billing/invoices?status=ACTIVE&limit=500');
      if (!response.ok) {
        throw new Error('Error al cargar facturas activas');
      }

      const data = await response.json();
      if (data.ok && data.data) {
        // Filtrar la factura actual y solo facturas que tengan UUID
        const filtered = (data.data.invoices || []).filter(
          inv => inv.id !== invoiceId && inv.uuid && inv.status === 'ACTIVE'
        );
        setActiveInvoices(filtered);
      } else {
        throw new Error(data.error || 'Error al cargar facturas');
      }
    } catch (err) {
      setError(err.message);
      console.error('Error fetching active invoices:', err);
    } finally {
      setLoadingInvoices(false);
    }
  };

  const handleMotivoChange = (e) => {
    const newMotivo = e.target.value;
    setMotivo(newMotivo);
    setSelectedInvoiceId(''); // Reset selección al cambiar motivo
    setError(null);
  };

  const handleConfirm = () => {
    // Validar
    if (!motivo) {
      setError('Debes seleccionar un motivo de cancelación');
      return;
    }

    if (motivo === '01' && !selectedInvoiceId) {
      setError('El motivo 01 requiere seleccionar una factura de sustitución');
      return;
    }

    const motivoData = motivo;
    const folioSustitucion = motivo === '01'
      ? activeInvoices.find(inv => inv.id === selectedInvoiceId)?.uuid
      : undefined;

    onConfirm({
      motivo: motivoData,
      folioSustitucion
    });
  };

  const handleClose = () => {
    if (!loading) {
      setMotivo('');
      setSelectedInvoiceId('');
      setError(null);
      onClose();
    }
  };

  if (!isOpen) return null;

  const selectedMotivo = CANCELACION_MOTIVOS.find(m => m.value === motivo);
  const showFolioSelector = motivo === '01';

  return (
    <div className={styles.modalOverlay} onClick={handleClose}>
      <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className={styles.modalHeader}>
          <h2 className={styles.modalTitle}>Cancelar Factura</h2>
          <button
            onClick={handleClose}
            className={styles.closeButton}
            disabled={loading}
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className={styles.modalBody}>
          {error && (
            <div className={styles.errorMessage}>
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <div className={styles.formSection}>
            <label className={styles.label}>
              Motivo de Cancelación (SAT) *
            </label>
            <p className={styles.helpText}>
              Selecciona el motivo de cancelación según el catálogo del SAT
            </p>

            <select
              value={motivo}
              onChange={handleMotivoChange}
              className={styles.select}
              disabled={loading}
            >
              <option value="">Selecciona un motivo...</option>
              {CANCELACION_MOTIVOS.map((motivoOption) => (
                <option key={motivoOption.value} value={motivoOption.value}>
                  {motivoOption.label}
                </option>
              ))}
            </select>

            {selectedMotivo && (
              <div className={styles.motivoDescription}>
                <p className={styles.descriptionText}>
                  {selectedMotivo.description}
                </p>
              </div>
            )}
          </div>

          {showFolioSelector && (
            <div className={styles.formSection}>
              <label className={styles.label}>
                Factura de Sustitución *
              </label>
              <p className={styles.helpText}>
                Selecciona la factura que sustituirá a esta factura cancelada
              </p>

              {loadingInvoices ? (
                <div className={styles.loadingMessage}>
                  Cargando facturas activas...
                </div>
              ) : activeInvoices.length === 0 ? (
                <div className={styles.emptyMessage}>
                  No hay facturas activas disponibles para sustitución
                </div>
              ) : (
                <select
                  value={selectedInvoiceId}
                  onChange={(e) => {
                    setSelectedInvoiceId(e.target.value);
                    setError(null);
                  }}
                  className={styles.select}
                  disabled={loading}
                >
                  <option value="">Selecciona una factura...</option>
                  {activeInvoices.map((invoice) => (
                    <option key={invoice.id} value={invoice.id}>
                      {invoice.serie && invoice.folio
                        ? `${invoice.serie}-${invoice.folio}`
                        : 'Sin folio'} - {invoice.nombreReceptor} - ${parseFloat(invoice.total).toLocaleString('es-MX', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2
                        })} - UUID: {invoice.uuid?.substring(0, 8)}...
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className={styles.modalFooter}>
          <button
            onClick={handleClose}
            className={styles.cancelButton}
            disabled={loading}
          >
            Cancelar
          </button>
          <button
            onClick={handleConfirm}
            className={styles.confirmButton}
            disabled={loading || !motivo || (motivo === '01' && !selectedInvoiceId)}
          >
            {loading ? 'Procesando...' : 'Continuar'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default InvoiceCancelModal;
