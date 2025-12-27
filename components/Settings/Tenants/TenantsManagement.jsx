import React, { useState, useEffect } from 'react';
import { Building2, Globe, User, Calendar, Edit, Trash2, ToggleLeft, ToggleRight, Key, Copy, RefreshCw } from 'lucide-react';
import EntityList from '../../EntityList/EntityList';
import ConfirmDialog from '../../UI/ConfirmDialog/ConfirmDialog';
import styles from './TenantsManagement.module.css';

const TenantsManagement = ({ onNavigateToForm }) => {
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Estados para diálogos de confirmación
  const [confirmDialog, setConfirmDialog] = useState({
    open: false,
    type: null, // 'delete', 'toggle', o 'security-key'
    tenant: null,
    loading: false
  });

  // Estado para el modal de clave de seguridad
  const [securityKeyModal, setSecurityKeyModal] = useState({
    open: false,
    tenant: null,
    securityKey: null,
    loading: false,
    error: null
  });

  // Cargar tenants al montar el componente
  useEffect(() => {
    loadTenants();
  }, []);

  const loadTenants = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/tenants');
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al cargar tenants');
      }

      setTenants(data.tenants || []);
    } catch (err) {
      console.error('Error al cargar tenants:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    if (onNavigateToForm) {
      onNavigateToForm('tenant-form', {
        title: 'Nuevo Tenant',
        mode: 'create'
      });
    }
  };

  const handleEdit = (tenant) => {
    if (onNavigateToForm) {
      onNavigateToForm('tenant-form', {
        title: 'Editar Tenant',
        mode: 'edit',
        tenantId: tenant.id,
        tenantData: tenant
      });
    }
  };

  const handleDelete = (tenant) => {
    setConfirmDialog({
      open: true,
      type: 'delete',
      tenant: tenant,
      loading: false
    });
  };

  const handleToggleStatus = (tenant) => {
    setConfirmDialog({
      open: true,
      type: 'toggle',
      tenant: tenant,
      loading: false
    });
  };

  const handleSecurityKey = async (tenant) => {
    setSecurityKeyModal({
      open: true,
      tenant: tenant,
      securityKey: null,
      loading: true,
      error: null
    });

    try {
      const response = await fetch(`/api/admin/tenants/${tenant.id}/security-key`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al obtener la clave de seguridad');
      }

      setSecurityKeyModal(prev => ({
        ...prev,
        securityKey: data.securityKey,
        loading: false
      }));
    } catch (err) {
      console.error('Error al obtener clave de seguridad:', err);
      setSecurityKeyModal(prev => ({
        ...prev,
        loading: false,
        error: err.message
      }));
    }
  };

  const handleGenerateSecurityKey = async () => {
    if (!securityKeyModal.tenant) return;

    setSecurityKeyModal(prev => ({ ...prev, loading: true, error: null }));

    try {
      const response = await fetch(`/api/admin/tenants/${securityKeyModal.tenant.id}/security-key`, {
        method: 'POST'
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al generar la clave de seguridad');
      }

      setSecurityKeyModal(prev => ({
        ...prev,
        securityKey: data.securityKey,
        loading: false
      }));
    } catch (err) {
      console.error('Error al generar clave de seguridad:', err);
      setSecurityKeyModal(prev => ({
        ...prev,
        loading: false,
        error: err.message
      }));
    }
  };

  const handleCopySecurityKey = async () => {
    if (!securityKeyModal.securityKey) return;

    try {
      await navigator.clipboard.writeText(securityKeyModal.securityKey);
      // Mostrar feedback visual (podrías usar un toast aquí)
      alert('Clave copiada al portapapeles');
    } catch (err) {
      console.error('Error al copiar:', err);
      alert('Error al copiar la clave');
    }
  };

  const handleCloseSecurityKeyModal = () => {
    setSecurityKeyModal({
      open: false,
      tenant: null,
      securityKey: null,
      loading: false,
      error: null
    });
  };

  // Función para cerrar el diálogo
  const handleCloseDialog = () => {
    setConfirmDialog({
      open: false,
      type: null,
      tenant: null,
      loading: false
    });
  };

  // Función para confirmar eliminación
  const handleConfirmDelete = async () => {
    if (!confirmDialog.tenant) return;

    setConfirmDialog(prev => ({ ...prev, loading: true }));

    try {
      const response = await fetch(`/api/tenants/${confirmDialog.tenant.id}`, {
        method: 'DELETE'
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al eliminar tenant');
      }

      // Recargar la lista
      await loadTenants();
      handleCloseDialog();
    } catch (err) {
      console.error('Error al eliminar tenant:', err);
      setConfirmDialog(prev => ({ ...prev, loading: false }));
      alert(err.message);
    }
  };

  // Función para confirmar cambio de estado
  const handleConfirmToggle = async () => {
    if (!confirmDialog.tenant) return;

    setConfirmDialog(prev => ({ ...prev, loading: true }));

    try {
      const newStatus = confirmDialog.tenant.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';

      const response = await fetch(`/api/tenants/${confirmDialog.tenant.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ status: newStatus })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al cambiar estado del tenant');
      }

      // Recargar la lista
      await loadTenants();
      handleCloseDialog();
    } catch (err) {
      console.error('Error al cambiar estado:', err);
      setConfirmDialog(prev => ({ ...prev, loading: false }));
      alert(err.message);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getStatusBadge = (status) => {
    const statusConfig = {
      ACTIVE: { label: 'Activo', className: styles.statusActive },
      INACTIVE: { label: 'Inactivo', className: styles.statusInactive }
    };

    const config = statusConfig[status] || statusConfig.INACTIVE;

    return (
      <span className={`${styles.statusBadge} ${config.className}`}>
        {config.label}
      </span>
    );
  };

  const columns = [
    {
      key: 'name',
      label: 'Tenant',
      accessor: (tenant) => (
        <div className={styles.tenantName}>
          <Building2 size={16} className={styles.icon} />
          <span>{tenant.name}</span>
        </div>
      )
    },
    {
      key: 'subdomain',
      label: 'Subdominio',
      accessor: (tenant) => (
        <div className={styles.subdomain}>
          {tenant.onlineCatalog?.subdomain ? (
            <>
              <Globe size={14} className={styles.icon} />
              <span className={styles.subdomainText}>
                {tenant.onlineCatalog.subdomain}
              </span>
              {tenant.onlineCatalog.isActive && (
                <span className={styles.activeIndicator}>●</span>
              )}
            </>
          ) : (
            <span className={styles.noSubdomain}>Sin subdominio</span>
          )}
        </div>
      )
    },
    {
      key: 'owner',
      label: 'Propietario',
      accessor: (tenant) => (
        <div className={styles.owner}>
          {tenant.owner ? (
            <>
              <User size={14} className={styles.icon} />
              <div className={styles.ownerInfo}>
                <span className={styles.ownerName}>{tenant.owner.displayName}</span>
                <span className={styles.ownerEmail}>{tenant.owner.email}</span>
              </div>
            </>
          ) : (
            <span className={styles.noOwner}>Sin propietario</span>
          )}
        </div>
      )
    },
    {
      key: 'status',
      label: 'Estado',
      accessor: (tenant) => getStatusBadge(tenant.status)
    },
    {
      key: 'createdAt',
      label: 'Creado',
      accessor: (tenant) => (
        <div className={styles.date}>
          <Calendar size={14} className={styles.icon} />
          <span>{formatDate(tenant.createdAt)}</span>
        </div>
      )
    }
  ];

  const renderActions = (tenant) => (
    <div className={styles.actionsContainer}>
      <button
        onClick={() => handleEdit(tenant)}
        className={styles.actionButton}
        title="Editar tenant"
      >
        <Edit size={16} />
      </button>

      <button
        onClick={() => handleSecurityKey(tenant)}
        className={styles.actionButton}
        title="Ver/Generar clave de seguridad"
      >
        <Key size={16} />
      </button>

      <button
        onClick={() => handleToggleStatus(tenant)}
        className={styles.actionButton}
        title={tenant.status === 'ACTIVE' ? 'Desactivar tenant' : 'Activar tenant'}
      >
        {tenant.status === 'ACTIVE' ? <ToggleLeft size={16} /> : <ToggleRight size={16} />}
      </button>

      <button
        onClick={() => handleDelete(tenant)}
        className={`${styles.actionButton} ${styles.deleteButton}`}
        title="Eliminar tenant"
      >
        <Trash2 size={16} />
      </button>
    </div>
  );

  if (error) {
    return (
      <div className={styles.errorContainer}>
        <h3 className={styles.errorTitle}>Error</h3>
        <p className={styles.errorMessage}>{error}</p>
        <button
          onClick={loadTenants}
          className={styles.retryButton}
        >
          Reintentar
        </button>
      </div>
    );
  }

  // Función para obtener la configuración del diálogo
  const getDialogConfig = () => {
    if (confirmDialog.type === 'delete') {
      return {
        title: 'Eliminar tenant',
        message: `¿Estás seguro de que quieres eliminar el tenant "${confirmDialog.tenant?.name}"? Esta acción no se puede deshacer.`,
        confirmText: 'Eliminar',
        variant: 'danger',
        onConfirm: handleConfirmDelete,
        onCancel: handleCloseDialog
      };
    }

    if (confirmDialog.type === 'toggle') {
      const newStatus = confirmDialog.tenant?.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
      const action = newStatus === 'ACTIVE' ? 'activar' : 'desactivar';

      return {
        title: `${action.charAt(0).toUpperCase() + action.slice(1)} tenant`,
        message: `¿Estás seguro de que quieres ${action} el tenant "${confirmDialog.tenant?.name}"?`,
        confirmText: action.charAt(0).toUpperCase() + action.slice(1),
        variant: 'warning',
        onConfirm: handleConfirmToggle,
        onCancel: handleCloseDialog
      };
    }

    return null;
  };

  const dialogConfig = getDialogConfig();

  return (
    <div className={styles.container}>
      <EntityList
        items={tenants}
        columns={columns}
        title="Tenants"
        subtitle="Gestiona los tenants de la plataforma"
        onAdd={handleAdd}
        onEdit={handleEdit}
        onDelete={handleDelete}
        renderActions={renderActions}
        loading={loading}
        emptyMessage="No hay tenants registrados. Agrega el primer tenant para comenzar."
        addButtonText="Agregar Tenant"
        itemKey="id"
        enableSearch={true}
        enableAdd={true}
      />

      {/* Diálogo de confirmación */}
      {dialogConfig && (
        <ConfirmDialog
          open={confirmDialog.open}
          title={dialogConfig.title}
          message={dialogConfig.message}
          confirmText={dialogConfig.confirmText}
          cancelText="Cancelar"
          variant={dialogConfig.variant}
          onConfirm={dialogConfig.onConfirm}
          onCancel={dialogConfig.onCancel}
          loading={confirmDialog.loading}
        />
      )}

      {/* Modal de clave de seguridad */}
      {securityKeyModal.open && (
        <div className={styles.modalOverlay} onClick={handleCloseSecurityKeyModal}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>Clave de Seguridad</h2>
              <button
                onClick={handleCloseSecurityKeyModal}
                className={styles.modalCloseButton}
              >
                ×
              </button>
            </div>

            <div className={styles.modalBody}>
              {securityKeyModal.tenant && (
                <div style={{ marginBottom: 'var(--md-spacing-md)' }}>
                  <p><strong>Tenant:</strong> {securityKeyModal.tenant.name}</p>
                  {securityKeyModal.tenant.owner && (
                    <p><strong>Propietario:</strong> {securityKeyModal.tenant.owner.email}</p>
                  )}
                </div>
              )}

              {securityKeyModal.loading && (
                <div style={{ textAlign: 'center', padding: 'var(--md-spacing-lg)' }}>
                  <p>Cargando...</p>
                </div>
              )}

              {securityKeyModal.error && (
                <div className={styles.errorMessage} style={{ marginBottom: 'var(--md-spacing-md)', color: 'var(--error-color)' }}>
                  {securityKeyModal.error}
                </div>
              )}

              {!securityKeyModal.loading && securityKeyModal.securityKey && (
                <div>
                  <label className={styles.inputLabel} style={{ display: 'block', marginBottom: 'var(--md-spacing-xs)' }}>
                    Clave de Seguridad
                  </label>
                  <div style={{
                    display: 'flex',
                    gap: 'var(--md-spacing-sm)',
                    alignItems: 'center'
                  }}>
                    <input
                      type="text"
                      value={securityKeyModal.securityKey}
                      readOnly
                      style={{
                        fontFamily: 'monospace',
                        letterSpacing: '0.1em',
                        textTransform: 'uppercase',
                        flex: 1,
                        padding: '0.75rem',
                        border: '1px solid var(--border-color)',
                        borderRadius: '6px',
                        fontSize: '0.875rem'
                      }}
                    />
                    <button
                      onClick={handleCopySecurityKey}
                      className={styles.actionButton}
                      title="Copiar clave"
                    >
                      <Copy size={16} />
                    </button>
                  </div>
                  <p style={{ marginTop: 'var(--md-spacing-sm)', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                    Esta clave permite al propietario iniciar sesión sin necesidad de correo electrónico.
                    Comparte esta clave de forma segura.
                  </p>
                </div>
              )}

              {!securityKeyModal.loading && !securityKeyModal.securityKey && !securityKeyModal.error && (
                <div style={{ textAlign: 'center', padding: 'var(--md-spacing-lg)' }}>
                  <p>Este tenant no tiene una clave de seguridad asignada.</p>
                  <button
                    onClick={handleGenerateSecurityKey}
                    style={{
                      marginTop: 'var(--md-spacing-md)',
                      padding: '0.75rem 1.5rem',
                      background: 'var(--primary-color)',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontWeight: 500
                    }}
                    disabled={securityKeyModal.loading}
                  >
                    Generar Clave
                  </button>
                </div>
              )}
            </div>

            <div className={styles.modalFooter} style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 'var(--md-spacing-sm)',
              padding: 'var(--md-spacing-md)',
              borderTop: '1px solid var(--border-color)'
            }}>
              {securityKeyModal.securityKey && (
                <button
                  onClick={handleGenerateSecurityKey}
                  className={styles.actionButton}
                  disabled={securityKeyModal.loading}
                  style={{ display: 'flex', alignItems: 'center', gap: 'var(--md-spacing-xs)', padding: '0.5rem 1rem' }}
                >
                  <RefreshCw size={16} />
                  Regenerar Clave
                </button>
              )}
              <button
                onClick={handleCloseSecurityKeyModal}
                style={{
                  padding: '0.75rem 1.5rem',
                  background: 'var(--primary-color)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontWeight: 500
                }}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TenantsManagement;
