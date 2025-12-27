'use client';

import React, { useState, useMemo } from 'react';
import { Building2, TrendingUp, UserPlus, AlertCircle, Edit, Trash2, Plus, Eye, Globe, Infinity, Crown, Package, Power, PowerOff, Key, Copy, RefreshCw, MessageSquare } from 'lucide-react';
import KPIsSlide from '../../UI/KPIsSlide/KPIsSlide';
import DataTable from '../../Tabla/DataTable';
import Avatar from '../../UI/Avatar/Avatar';
import ConfirmDialog from '../../UI/ConfirmDialog/ConfirmDialog';
import { useTenants } from '../../../hooks/useTenants';
import TenantForm from './TenantForm';
import TenantDetails from './TenantDetails';
import styles from './TenantsList.module.css';

const TenantsList = () => {
  const [showForm, setShowForm] = useState(false);
  const [editingTenant, setEditingTenant] = useState(null);
  const [selectedTenant, setSelectedTenant] = useState(null);
  const [showTenantDetails, setShowTenantDetails] = useState(false);
  const [clearSelection, setClearSelection] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState({
    open: false,
    title: '',
    message: '',
    type: null, // 'single' o 'bulk'
    items: null
  });

  // Estado para el modal de clave de seguridad
  const [securityKeyModal, setSecurityKeyModal] = useState({
    open: false,
    tenant: null,
    securityKey: null,
    loading: false,
    error: null
  });

  // Usar el hook de tenants
  const {
    tenants,
    loading,
    error,
    deleteTenant,
    toggleTenantStatus,
    bulkDeleteTenants,
    refetch
  } = useTenants({ autoFetch: true });

  // Usar todos los tenants
  const displayTenants = tenants;

  // Calcular KPIs
  const kpis = useMemo(() => {
    const totalTenants = displayTenants.length;
    const activeTenants = displayTenants.filter(t => t.status === 'ACTIVE').length;
    const inactiveTenants = displayTenants.filter(t => t.status === 'INACTIVE').length;

    // Calcular tenants nuevos del mes actual
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const newTenantsThisMonth = displayTenants.filter(t => {
      const createdAt = new Date(t.createdAt);
      return createdAt >= startOfMonth;
    }).length;

    return [
      {
        label: 'Total de Tenants',
        value: totalTenants,
        icon: <Building2 size={28} />,
        color: 'primary',
        subtitle: `${activeTenants} activos`
      },
      {
        label: 'Tenants Activos',
        value: activeTenants,
        icon: <TrendingUp size={28} />,
        color: 'success',
        subtitle: 'En funcionamiento'
      },
      {
        label: 'Tenants Inactivos',
        value: inactiveTenants,
        icon: <AlertCircle size={28} />,
        color: 'warning',
        subtitle: 'Requieren atención'
      },
      {
        label: 'Tenants Nuevos',
        value: newTenantsThisMonth,
        icon: <UserPlus size={28} />,
        color: 'info',
        subtitle: 'Este mes'
      }
    ];
  }, [displayTenants]);

  // Configuración de columnas
  const columns = [
    {
      key: 'tenant',
      label: 'Tenant',
      accessor: 'name',
      sortable: true,
      width: '30%',
      render: (value, item) => (
        <div className={styles.tenantCell}>
          <Avatar
            src={null}
            name={value}
            size="md"
            variant="rounded"
          />
          <div className={styles.tenantInfo}>
            <div className={styles.tenantNameRow}>
              <span className={styles.tenantName}>{value}</span>
              {item.pendingTicketsCount > 0 && (
                <span className={styles.ticketBadge} title={`${item.pendingTicketsCount} ticket(s) de soporte pendiente(s)`}>
                  <MessageSquare size={14} />
                  {item.pendingTicketsCount}
                </span>
              )}
            </div>
            {item.onlineCatalog?.subdomain && (
              <span className={styles.subdomain}>{item.onlineCatalog.subdomain}</span>
            )}
          </div>
        </div>
      )
    },
    {
      key: 'owner',
      label: 'Propietario',
      accessor: 'owner',
      sortable: true,
      width: '25%',
      render: (value) => (
        <div className={styles.ownerCell}>
          <span className={styles.ownerName}>{value?.displayName || 'Sin propietario'}</span>
          <span className={styles.ownerEmail}>{value?.email || ''}</span>
        </div>
      )
    },
    {
      key: 'status',
      label: 'Estado',
      accessor: 'status',
      sortable: true,
      align: 'center',
      width: '12%',
      render: (value) => {
        const isActive = value === 'ACTIVE';
        return (
          <span className={`${styles.statusBadge} ${isActive ? styles.active : styles.inactive}`}>
            {isActive ? 'Activo' : 'Inactivo'}
          </span>
        );
      }
    },
    {
      key: 'plan',
      label: 'Plan',
      accessor: 'subscriptions',
      sortable: false,
      align: 'left',
      width: '20%',
      render: (value, item) => {
        const activeSubscription = value?.[0];
        const hasUnlimited = item.hasUnlimitedAccess;

        return (
          <div className={styles.planCell}>
            {hasUnlimited ? (
              <span className={`${styles.badge} ${styles.unlimitedBadge}`}>
                <Infinity size={14} />
                Sin Límites
              </span>
            ) : activeSubscription ? (
              <>
                <span className={`${styles.badge} ${styles.planBadge}`}>
                  <Package size={14} />
                  {activeSubscription.plan?.name || 'Sin nombre'}
                </span>
                {activeSubscription.isLifetime && (
                  <span className={`${styles.badge} ${styles.lifetimeBadge}`}>
                    <Crown size={14} />
                    Vitalicio
                  </span>
                )}
              </>
            ) : (
              <span className={styles.noPlan}>Trial</span>
            )}
          </div>
        );
      }
    },
    {
      key: 'onlineCatalog',
      label: 'Catálogo Online',
      accessor: 'onlineCatalog',
      sortable: false,
      align: 'left',
      width: '18%',
      render: (value) => {
        if (value?.subdomain) {
          return (
            <div className={styles.catalogCell}>
              <Globe size={14} className={styles.catalogIcon} />
              <span className={styles.catalogSubdomain}>{value.subdomain}</span>
            </div>
          );
        }
        return (
          <span className={styles.noCatalog}>Sin catálogo</span>
        );
      }
    },
    {
      key: 'createdAt',
      label: 'Fecha Creación',
      accessor: 'createdAt',
      sortable: true,
      align: 'left',
      width: '15%',
      render: (value) => {
        const date = new Date(value);
        return (
          <span className={styles.date}>
            {date.toLocaleDateString('es-MX', {
              year: 'numeric',
              month: 'short',
              day: 'numeric'
            })}
          </span>
        );
      }
    }
  ];

  // Configuración de filtros
  const filters = [
    {
      key: 'status',
      label: 'Estado',
      type: 'select',
      options: [
        { value: 'ACTIVE', label: 'Activo' },
        { value: 'INACTIVE', label: 'Inactivo' }
      ],
      filterFunction: (item, value) => {
        if (!value) return true;
        return item.status === value;
      }
    },
    {
      key: 'hasCatalog',
      label: 'Catálogo Online',
      type: 'select',
      options: [
        { value: 'yes', label: 'Con catálogo' },
        { value: 'no', label: 'Sin catálogo' }
      ],
      filterFunction: (item, value) => {
        if (!value) return true;
        const hasCatalog = !!item.onlineCatalog?.subdomain;
        return value === 'yes' ? hasCatalog : !hasCatalog;
      }
    }
  ];

  const handleAddTenant = () => {
    setEditingTenant(null);
    setShowForm(true);
  };

  const handleEditTenant = (tenant) => {
    setEditingTenant(tenant);
    setShowForm(true);
  };

  const handleDeleteTenant = (tenant) => {
    setConfirmDialog({
      open: true,
      title: 'Eliminar Tenant',
      message: `¿Estás seguro de eliminar el tenant "${tenant.name}"? Esta acción no se puede deshacer.`,
      type: 'single',
      items: [tenant]
    });
  };

  const handleBulkDelete = (selectedTenants) => {
    setConfirmDialog({
      open: true,
      title: 'Eliminar Tenants',
      message: `¿Estás seguro de eliminar ${selectedTenants.length} tenants seleccionados? Esta acción no se puede deshacer.`,
      type: 'bulk',
      items: selectedTenants
    });
  };

  const handleFormBack = () => {
    setShowForm(false);
    setEditingTenant(null);
    refetch();
  };

  const handleViewTenant = (tenant) => {
    setSelectedTenant(tenant);
    setShowTenantDetails(true);
  };

  const handleDetailsBack = () => {
    setShowTenantDetails(false);
    setSelectedTenant(null);
  };

  const handleConfirmDelete = async () => {
    try {
      const { type, items } = confirmDialog;

      if (type === 'single') {
        await deleteTenant(items[0].id);
      } else if (type === 'bulk') {
        const tenantIds = items.map(t => t.id);
        const result = await bulkDeleteTenants(tenantIds);

        // Mostrar información sobre tenants que no se pudieron eliminar
        if (result.results.failed.length > 0) {
          const failedNames = result.results.failed.map(f => f.name || f.id).join(', ');
          console.warn(`No se pudieron eliminar: ${failedNames}`);
        }

        // Limpiar selección después de eliminar
        setClearSelection(true);
        setTimeout(() => setClearSelection(false), 100);
      }
    } catch (error) {
      console.error('Error deleting tenants:', error);
    } finally {
      setConfirmDialog({
        open: false,
        title: '',
        message: '',
        type: null,
        items: null
      });
    }
  };

  const handleCancelDelete = () => {
    setConfirmDialog({
      open: false,
      title: '',
      message: '',
      type: null,
      items: null
    });
  };

  const handleToggleStatus = async (tenant) => {
    const newStatus = tenant.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    const action = newStatus === 'ACTIVE' ? 'habilitar' : 'deshabilitar';

    if (confirm(`¿Estás seguro de ${action} el tenant "${tenant.name}"?`)) {
      try {
        await toggleTenantStatus(tenant.id, newStatus);
      } catch (error) {
        console.error('Error cambiando estado del tenant:', error);
        alert(`Error al ${action} el tenant: ${error.message}`);
      }
    }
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

  // Render custom actions
  const renderActions = (item) => {
    const isActive = item.status === 'ACTIVE';

    return (
      <div className={styles.rowActions}>
        <button
          onClick={() => handleViewTenant(item)}
          className={`${styles.actionButton} ${styles.viewButton}`}
          title="Ver Detalles"
        >
          <Eye size={16} />
        </button>
        <button
          onClick={() => handleEditTenant(item)}
          className={styles.actionButton}
          title="Editar"
        >
          <Edit size={16} />
        </button>
        <button
          onClick={() => handleSecurityKey(item)}
          className={styles.actionButton}
          title="Ver/Generar clave de seguridad"
        >
          <Key size={16} />
        </button>
        <button
          onClick={() => handleToggleStatus(item)}
          className={`${styles.actionButton} ${isActive ? styles.deactivateButton : styles.activateButton}`}
          title={isActive ? 'Deshabilitar Tenant' : 'Habilitar Tenant'}
        >
          {isActive ? <PowerOff size={16} /> : <Power size={16} />}
        </button>
        <button
          onClick={() => handleDeleteTenant(item)}
          className={`${styles.actionButton} ${styles.deleteAction}`}
          title="Eliminar"
        >
          <Trash2 size={16} />
        </button>
      </div>
    );
  };

  // Si está mostrando el formulario, renderizarlo
  if (showForm) {
    return (
      <TenantForm
        tenant={editingTenant}
        onBack={handleFormBack}
        onSave={handleFormBack}
      />
    );
  }

  // Si está mostrando los detalles del tenant, renderizarlos
  if (showTenantDetails && selectedTenant) {
    return (
      <TenantDetails
        tenant={selectedTenant}
        onBack={handleDetailsBack}
      />
    );
  }

  return (
    <div className={styles.container}>
      {/* Mostrar error si existe */}
      {error && (
        <div className={styles.errorBanner}>
          Error al cargar tenants: {error}
        </div>
      )}

      {/* KPIs Section */}
      <div className={styles.kpisSection}>
        <h2 className={styles.sectionTitle}>Resumen de Tenants</h2>
        <KPIsSlide kpis={kpis} size="md" loading={loading} />
      </div>

      {/* Tenants Table */}
      <DataTable
        data={displayTenants}
        columns={columns}
        title="Gestión de Tenants"
        subtitle="Administra todos los tenants del sistema"
        filters={filters}
        onAdd={handleAddTenant}
        onBulkDelete={handleBulkDelete}
        addButtonText="Agregar Tenant"
        renderActions={renderActions}
        enableSearch={true}
        searchPlaceholder="Buscar tenants por nombre, propietario o subdominio..."
        emptyMessage="No hay tenants registrados en el sistema"
        loading={loading}
        infiniteScroll={true}
        itemKey="id"
        enableSelection={true}
        clearSelection={clearSelection}
      />
      <ConfirmDialog
        open={confirmDialog.open}
        title={confirmDialog.title}
        message={confirmDialog.message}
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
        variant="danger"
      />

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
                <div className={styles.tenantInfoSection}>
                  <div className={styles.infoRow}>
                    <span className={styles.infoLabel}>Tenant:</span>
                    <span className={styles.infoValue}>{securityKeyModal.tenant.name}</span>
                  </div>
                  {securityKeyModal.tenant.owner && (
                    <div className={styles.infoRow}>
                      <span className={styles.infoLabel}>Propietario:</span>
                      <span className={styles.infoValue}>{securityKeyModal.tenant.owner.email}</span>
                    </div>
                  )}
                </div>
              )}

              {securityKeyModal.loading && (
                <div className={styles.loadingContainer}>
                  <p>Cargando...</p>
                </div>
              )}

              {securityKeyModal.error && (
                <div className={styles.errorMessage}>
                  {securityKeyModal.error}
                </div>
              )}

              {!securityKeyModal.loading && securityKeyModal.securityKey && (
                <div className={styles.securityKeySection}>
                  <label className={styles.inputLabel}>
                    Clave de Seguridad
                  </label>
                  <div className={styles.inputGroup}>
                    <input
                      type="text"
                      value={securityKeyModal.securityKey}
                      readOnly
                      className={styles.securityKeyInput}
                    />
                    <button
                      onClick={handleCopySecurityKey}
                      className={styles.copyButton}
                      title="Copiar clave"
                    >
                      <Copy size={18} />
                    </button>
                  </div>
                  <p className={styles.helpText}>
                    Esta clave permite al propietario iniciar sesión sin necesidad de correo electrónico.
                    Comparte esta clave de forma segura.
                  </p>
                </div>
              )}

              {!securityKeyModal.loading && !securityKeyModal.securityKey && !securityKeyModal.error && (
                <div className={styles.emptyState}>
                  <p>Este tenant no tiene una clave de seguridad asignada.</p>
                  <button
                    onClick={handleGenerateSecurityKey}
                    className={styles.primaryButton}
                    disabled={securityKeyModal.loading}
                  >
                    Generar Clave
                  </button>
                </div>
              )}
            </div>

            <div className={styles.modalFooter}>
              {securityKeyModal.securityKey && (
                <button
                  onClick={handleGenerateSecurityKey}
                  className={styles.secondaryButton}
                  disabled={securityKeyModal.loading}
                >
                  <RefreshCw size={18} />
                  Regenerar Clave
                </button>
              )}
              <button
                onClick={handleCloseSecurityKeyModal}
                className={styles.primaryButton}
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

export default TenantsList;

