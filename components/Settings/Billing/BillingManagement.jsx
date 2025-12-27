'use client';

import React, { useState, useEffect } from 'react';
import {
  Plus,
  Edit,
  Trash2,
  CheckCircle2,
  XCircle,
  Settings,
  RefreshCw,
  FileText,
  AlertCircle,
  Building2,
  MapPin,
  Hash,
  FileEdit
} from 'lucide-react';
import { usePlanPermissions } from '../../../hooks/usePlanPermissions';
import { usePermissions } from '../../../hooks/usePermissions';
import ModuleAccessDenied from '../../UI/ModuleAccessDenied/ModuleAccessDenied';
import PermissionGate from '../../UI/PermissionGate/PermissionGate';
import { useBilling } from '../../../hooks/useBilling';
import CertificateStatus from './CertificateStatus';
import EmitterForm from './EmitterForm';
import InvoiceTemplatesSettings from './InvoiceTemplates/InvoiceTemplatesSettings';
import Button from '../../UI/Button/Button';
import styles from './BillingManagement.module.css';

/**
 * Vista de gestión de facturación para usuarios ya configurados
 */
const BillingManagement = ({ billingStatus, onRefresh }) => {
  const { hasModuleAccess, isLoading: isLoadingPermissions } = usePlanPermissions();
  const { hasPermission } = usePermissions();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [showEmitterForm, setShowEmitterForm] = useState(false);
  const [editingEmitter, setEditingEmitter] = useState(null);
  const [emitters, setEmitters] = useState([]);
  const [currentView, setCurrentView] = useState('emitters'); // 'emitters' o 'templates'

  const {
    getEmitters,
    deleteEmitter,
    activateEmitter,
    updateBillingConfig
  } = useBilling();

  useEffect(() => {
    loadEmitters();
  }, []);

  const loadEmitters = async () => {
    try {
      setLoading(true);
      const data = await getEmitters();
      setEmitters(data || []);
    } catch (err) {
      setError(err.message || 'Error al cargar los emisores');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleEnabled = async (enabled) => {
    try {
      setLoading(true);
      setError(null);
      await updateBillingConfig({ isEnabled: enabled });
      setSuccess(`Facturación ${enabled ? 'activada' : 'desactivada'} correctamente`);
      if (onRefresh) {
        onRefresh();
      }
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err.message || 'Error al actualizar la configuración');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteEmitter = async (id) => {
    if (!confirm('¿Estás seguro de eliminar este emisor? Esta acción no se puede deshacer.')) {
      return;
    }

    try {
      setLoading(true);
      setError(null);
      await deleteEmitter(id);
      setSuccess('Emisor eliminado correctamente');
      await loadEmitters();
      if (onRefresh) {
        onRefresh();
      }
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err.message || 'Error al eliminar el emisor');
    } finally {
      setLoading(false);
    }
  };

  const handleActivateEmitter = async (id) => {
    try {
      setLoading(true);
      setError(null);
      await activateEmitter(id);
      setSuccess('Emisor activado correctamente');
      await loadEmitters();
      if (onRefresh) {
        onRefresh();
      }
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err.message || 'Error al activar el emisor');
    } finally {
      setLoading(false);
    }
  };

  const handleEmitterSaved = () => {
    setShowEmitterForm(false);
    setEditingEmitter(null);
    loadEmitters();
    if (onRefresh) {
      onRefresh();
    }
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

  const activeEmitter = emitters.find(e => e.isActive) || billingStatus?.activeEmitter;
  const isEnabled = billingStatus?.isEnabled || false;

  const getEmitterStatus = (emitter) => {
    const hasCertificates = emitter?.hasCertificates || false;
    const certificateExpiry = emitter?.certValidTo || null;
    const isActive = emitter?.isActive || false;

    const isReady = isEnabled && isActive && hasCertificates &&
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
    } else if (isEnabled && isActive && hasCertificates && (isExpiring || isExpired)) {
      statusColor = 'warning';
      statusIcon = <AlertCircle size={24} />;
      statusText = isExpired ? 'Certificado expirado' : 'Certificado próximo a vencer';
    } else if (isEnabled && isActive && !hasCertificates) {
      statusColor = 'warning';
      statusIcon = <AlertCircle size={24} />;
      statusText = 'Faltan certificados';
    } else if (isEnabled && !isActive) {
      statusColor = 'info';
      statusIcon = <Settings size={24} />;
      statusText = 'Inactivo';
    } else if (!isEnabled) {
      statusColor = 'info';
      statusIcon = <Settings size={24} />;
      statusText = 'Desactivado';
    }

    return { statusColor, statusIcon, statusText };
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h2 className={styles.title}>Facturación Electrónica</h2>
          <p className={styles.subtitle}>
            Gestiona tus emisores fiscales y configuración de facturación CFDI 4.0
          </p>
        </div>
        <div className={styles.headerActions}>
          <PermissionGate permission="BILLING_MANAGE_EMITTERS">
            {currentView === 'emitters' && (
              <Button
                onClick={() => {
                  setEditingEmitter(null);
                  setShowEmitterForm(true);
                }}
                variant="primary"
              >
                <Plus size={16} />
                Agregar Emisor
              </Button>
            )}
          </PermissionGate>
          <PermissionGate permission="BILLING_MANAGE_TEMPLATES">
            {currentView === 'emitters' && (
              <Button
                onClick={() => setCurrentView('templates')}
                variant="secondary"
              >
                <FileEdit size={16} />
                Plantillas de Factura
              </Button>
            )}
          </PermissionGate>
        </div>
      </div>

      {error && (
        <div className={styles.alertError}>
          <AlertCircle size={20} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className={styles.alertSuccess}>
          <CheckCircle2 size={20} />
          <span>{success}</span>
        </div>
      )}

      {currentView === 'templates' ? (
        <PermissionGate permission="BILLING_MANAGE_TEMPLATES">
          <InvoiceTemplatesSettings
            onBack={() => setCurrentView('emitters')}
          />
        </PermissionGate>
      ) : (
        <div className={styles.content}>
          {loading && emitters.length === 0 ? (
            <div className={styles.loadingState}>
              <RefreshCw size={32} className={styles.spinner} />
              <p>Cargando emisores...</p>
            </div>
          ) : emitters.length === 0 ? (
            <div className={styles.emptyState}>
              <FileText size={48} />
              <h3>No hay emisores configurados</h3>
              <p>Agrega tu primer emisor para comenzar a facturar</p>
              <Button
                onClick={() => {
                  setEditingEmitter(null);
                  setShowEmitterForm(true);
                }}
                variant="primary"
              >
                <Plus size={16} />
                Agregar Emisor
              </Button>
            </div>
          ) : (
            <div className={styles.emittersList}>
              {emitters.map((emitter) => {
                const { statusColor, statusIcon, statusText } = getEmitterStatus(emitter);
                return (
                  <div
                    key={emitter.id}
                    className={`${styles.emitterCard} ${styles[statusColor]} ${emitter.isActive ? styles.active : ''}`}
                  >
                    <div className={styles.cardHeader}>
                      <div className={styles.statusSection}>
                        <div className={styles.iconWrapper}>
                          {statusIcon}
                        </div>
                        <div className={styles.statusInfo}>
                          <h3 className={styles.cardTitle}>Estado de Facturación</h3>
                          <p className={styles.statusText}>{statusText}</p>
                        </div>
                      </div>
                      {emitter.isActive && (
                        <label className={styles.toggle}>
                          <input
                            type="checkbox"
                            checked={isEnabled}
                            onChange={(e) => handleToggleEnabled(e.target.checked)}
                          />
                          <span className={styles.toggleLabel}>
                            {isEnabled ? 'Activado' : 'Desactivado'}
                          </span>
                        </label>
                      )}
                    </div>

                    <div className={styles.emitterDetails}>
                      <div className={styles.detailRow}>
                        <div className={styles.detailItem}>
                          <Hash size={16} className={styles.detailIcon} />
                          <div>
                            <span className={styles.detailLabel}>RFC</span>
                            <span className={styles.detailValue}>{emitter.rfc}</span>
                          </div>
                        </div>
                        <div className={styles.detailItem}>
                          <Building2 size={16} className={styles.detailIcon} />
                          <div>
                            <span className={styles.detailLabel}>Razón Social</span>
                            <span className={styles.detailValue}>{emitter.razonSocial}</span>
                          </div>
                        </div>
                      </div>

                      <div className={styles.detailRow}>
                        <div className={styles.detailItem}>
                          <FileText size={16} className={styles.detailIcon} />
                          <div>
                            <span className={styles.detailLabel}>Régimen Fiscal</span>
                            <span className={styles.detailValue}>{emitter.regimenFiscal}</span>
                          </div>
                        </div>
                        <div className={styles.detailItem}>
                          <MapPin size={16} className={styles.detailIcon} />
                          <div>
                            <span className={styles.detailLabel}>Código Postal</span>
                            <span className={styles.detailValue}>{emitter.domicilioFiscal}</span>
                          </div>
                        </div>
                      </div>

                      {emitter.isActive && (
                        <div className={styles.activeBadge}>
                          <CheckCircle2 size={14} />
                          <span>Emisor Activo</span>
                        </div>
                      )}
                    </div>

                    <div className={styles.certificateSection}>
                      <CertificateStatus
                        hasCertificates={emitter.hasCertificates}
                        validFrom={emitter.certValidFrom}
                        validTo={emitter.certValidTo}
                        noCertificado={emitter.noCertificado}
                        showDetails={true}
                      />
                    </div>

                    <div className={styles.cardActions}>
                      <PermissionGate permission="BILLING_MANAGE_EMITTERS">
                        {!emitter.isActive && (
                          <Button
                            onClick={() => handleActivateEmitter(emitter.id)}
                            variant="secondary"
                            size="small"
                          >
                            Activar
                          </Button>
                        )}
                        <Button
                          onClick={() => {
                            setEditingEmitter(emitter);
                            setShowEmitterForm(true);
                          }}
                          variant="secondary"
                          size="small"
                        >
                          <Edit size={14} />
                          Editar
                        </Button>
                        <Button
                          onClick={() => handleDeleteEmitter(emitter.id)}
                          variant="secondary"
                          size="small"
                        >
                          <Trash2 size={14} />
                          Eliminar
                        </Button>
                      </PermissionGate>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {showEmitterForm && (
        <EmitterForm
          emitter={editingEmitter}
          onClose={() => {
            setShowEmitterForm(false);
            setEditingEmitter(null);
          }}
          onSave={handleEmitterSaved}
        />
      )}
    </div>
  );
};

export default BillingManagement;

