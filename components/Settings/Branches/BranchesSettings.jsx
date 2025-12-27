import React, { useState, useEffect } from 'react';
import { MapPin, Phone, Mail, Building, Star, Edit, Trash2, ToggleLeft, ToggleRight } from 'lucide-react';
import EntityList from '../../EntityList/EntityList';
import ConfirmDialog from '../../UI/ConfirmDialog/ConfirmDialog';
import PermissionGate from '../../UI/PermissionGate/PermissionGate';
import ModuleAccessDenied from '../../UI/ModuleAccessDenied/ModuleAccessDenied';
import { usePermissions } from '../../../hooks/usePermissions';
import styles from './BranchesSettings.module.css';

const BranchesSettings = ({ onNavigateToForm }) => {
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [accessDenied, setAccessDenied] = useState(false);
  const { canAccess } = usePermissions();

  // Estados para diálogos de confirmación
  const [confirmDialog, setConfirmDialog] = useState({
    open: false,
    type: null, // 'delete' o 'toggle'
    branch: null,
    loading: false
  });

  // Cargar sucursales al montar el componente
  useEffect(() => {
    loadBranches();
  }, []);

  const loadBranches = async () => {
    try {
      setLoading(true);
      setAccessDenied(false);
      const response = await fetch('/api/branches');

      if (response.status === 403) {
        // Acceso denegado - módulo no disponible en el plan
        let errorMessage = 'La funcionalidad de multi-sucursal no está disponible en tu plan actual';
        try {
          const data = await response.json();
          errorMessage = data.error || errorMessage;
        } catch (e) {
          // Si no hay JSON, usar mensaje por defecto
        }
        setAccessDenied(true);
        setError(errorMessage);
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al cargar sucursales');
      }

      setBranches(data.branches || []);
    } catch (err) {
      console.error('Error al cargar sucursales:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    if (!canAccess('BRANCHES', 'CREATE')) {
      return;
    }

    if (onNavigateToForm) {
      onNavigateToForm('branch-form', {
        title: 'Nueva Sucursal',
        mode: 'create'
      });
    }
  };

  const handleEdit = (branch) => {
    if (!canAccess('BRANCHES', 'EDIT')) {
      return;
    }

    if (onNavigateToForm) {
      onNavigateToForm('branch-form', {
        title: 'Editar Sucursal',
        mode: 'edit',
        branchId: branch.id,
        branchData: branch
      });
    }
  };

  const handleDelete = (branch) => {
    if (!canAccess('BRANCHES', 'DELETE')) {
      return;
    }

    if (branch.isDefault) {
      setConfirmDialog({
        open: true,
        type: 'error',
        branch: null,
        loading: false
      });
      return;
    }

    setConfirmDialog({
      open: true,
      type: 'delete',
      branch: branch,
      loading: false
    });
  };

  const handleToggleStatus = (branch) => {
    if (!canAccess('BRANCHES', 'EDIT')) {
      return;
    }

    if (branch.isDefault) {
      setConfirmDialog({
        open: true,
        type: 'error',
        branch: null,
        loading: false
      });
      return;
    }

    setConfirmDialog({
      open: true,
      type: 'toggle',
      branch: branch,
      loading: false
    });
  };

  // Función para cerrar el diálogo
  const handleCloseDialog = () => {
    setConfirmDialog({
      open: false,
      type: null,
      branch: null,
      loading: false
    });
  };

  // Función para confirmar eliminación
  const handleConfirmDelete = async () => {
    if (!confirmDialog.branch) return;

    setConfirmDialog(prev => ({ ...prev, loading: true }));

    try {
      const response = await fetch(`/api/branches/${confirmDialog.branch.id}`, {
        method: 'DELETE'
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al eliminar sucursal');
      }

      // Disparar evento para actualizar uso del plan
      window.dispatchEvent(new CustomEvent('branchesUpdated'));
      window.dispatchEvent(new CustomEvent('planUsageUpdate'));

      // Recargar la lista
      await loadBranches();
      handleCloseDialog();
    } catch (err) {
      console.error('Error al eliminar sucursal:', err);
      setConfirmDialog(prev => ({ ...prev, loading: false }));
      // Aquí podrías mostrar un toast de error
    }
  };

  // Función para confirmar cambio de estado
  const handleConfirmToggle = async () => {
    if (!confirmDialog.branch) return;

    setConfirmDialog(prev => ({ ...prev, loading: true }));

    try {
      const newStatus = confirmDialog.branch.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';

      const response = await fetch(`/api/branches/${confirmDialog.branch.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ status: newStatus })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al cambiar estado de la sucursal');
      }

      // Recargar la lista
      await loadBranches();
      handleCloseDialog();
    } catch (err) {
      console.error('Error al cambiar estado:', err);
      setConfirmDialog(prev => ({ ...prev, loading: false }));
      // Aquí podrías mostrar un toast de error
    }
  };

  const formatAddress = (branch) => {
    const parts = [branch.address, branch.city, branch.state].filter(Boolean);
    return parts.join(', ') || 'Sin dirección';
  };

  const getStatusBadge = (status) => {
    const statusConfig = {
      ACTIVE: { label: 'Activa', className: styles.statusActive },
      INACTIVE: { label: 'Inactiva', className: styles.statusInactive }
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
      label: 'Nombre',
      accessor: (branch) => (
        <div className={styles.branchName}>
          {branch.isDefault && (
            <Star size={16} className={styles.starIcon} title="Sucursal principal" />
          )}
          <span className={branch.isDefault ? styles.branchNameDefault : ''}>
            {branch.name}
          </span>
        </div>
      )
    },
    {
      key: 'address',
      label: 'Dirección',
      accessor: (branch) => (
        <div className={styles.branchAddress}>
          <MapPin size={14} className={styles.icon} />
          <span>{formatAddress(branch)}</span>
        </div>
      )
    },
    {
      key: 'contact',
      label: 'Contacto',
      accessor: (branch) => (
        <div className={styles.branchContact}>
          {branch.phone && (
            <div className={styles.contactItem}>
              <Phone size={14} className={styles.icon} />
              <span>{branch.phone}</span>
            </div>
          )}
          {branch.email && (
            <div className={styles.contactItem}>
              <Mail size={14} className={styles.icon} />
              <span>{branch.email}</span>
            </div>
          )}
        </div>
      )
    },
    {
      key: 'status',
      label: 'Estado',
      accessor: (branch) => getStatusBadge(branch.status)
    }
  ];

  const renderActions = (branch) => (
    <div className={styles.actionsContainer}>
      <PermissionGate permission="BRANCHES_EDIT">
        <button
          onClick={() => handleEdit(branch)}
          className={styles.actionButton}
          title="Editar sucursal"
        >
          <Edit size={16} />
        </button>
      </PermissionGate>

      <PermissionGate permission="BRANCHES_EDIT">
        <button
          onClick={() => handleToggleStatus(branch)}
          disabled={branch.isDefault}
          className={styles.actionButton}
          title={branch.isDefault ? 'No se puede cambiar el estado de la sucursal principal' :
            (branch.status === 'ACTIVE' ? 'Desactivar sucursal' : 'Activar sucursal')}
        >
          {branch.status === 'ACTIVE' ? <ToggleLeft size={16} /> : <ToggleRight size={16} />}
        </button>
      </PermissionGate>

      <PermissionGate permission="BRANCHES_DELETE">
        <button
          onClick={() => handleDelete(branch)}
          disabled={branch.isDefault}
          className={styles.actionButton}
          title={branch.isDefault ? 'No se puede eliminar la sucursal principal' : 'Eliminar sucursal'}
        >
          <Trash2 size={16} />
        </button>
      </PermissionGate>
    </div>
  );

  if (accessDenied) {
    return (
      <ModuleAccessDenied
        moduleName="Multi-Sucursal"
        message={error || 'La funcionalidad de multi-sucursal no está disponible en tu plan actual.'}
        moduleCode="MULTI_BRANCH_ENABLED"
      />
    );
  }

  if (error && !accessDenied) {
    return (
      <div className={styles.errorContainer}>
        <h3 className={styles.errorTitle}>Error</h3>
        <p className={styles.errorMessage}>{error}</p>
        <button
          onClick={loadBranches}
          className={styles.retryButton}
        >
          Reintentar
        </button>
      </div>
    );
  }

  // Función para obtener la configuración del diálogo
  const getDialogConfig = () => {
    if (confirmDialog.type === 'error') {
      return {
        title: 'Acción no permitida',
        message: 'No se puede realizar esta acción en la sucursal principal.',
        confirmText: 'Entendido',
        variant: 'warning',
        onConfirm: handleCloseDialog,
        onCancel: handleCloseDialog
      };
    }

    if (confirmDialog.type === 'delete') {
      return {
        title: 'Eliminar sucursal',
        message: `¿Estás seguro de que quieres eliminar la sucursal "${confirmDialog.branch?.name}"? Esta acción no se puede deshacer.`,
        confirmText: 'Eliminar',
        variant: 'danger',
        onConfirm: handleConfirmDelete,
        onCancel: handleCloseDialog
      };
    }

    if (confirmDialog.type === 'toggle') {
      const newStatus = confirmDialog.branch?.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
      const action = newStatus === 'ACTIVE' ? 'activar' : 'desactivar';

      return {
        title: `${action.charAt(0).toUpperCase() + action.slice(1)} sucursal`,
        message: `¿Estás seguro de que quieres ${action} la sucursal "${confirmDialog.branch?.name}"?`,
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
        items={branches}
        columns={columns}
        title="Sucursales"
        subtitle="Gestiona las sucursales de tu empresa"
        onAdd={canAccess('BRANCHES', 'CREATE') ? handleAdd : null}
        onEdit={canAccess('BRANCHES', 'EDIT') ? handleEdit : null}
        onDelete={canAccess('BRANCHES', 'DELETE') ? handleDelete : null}
        renderActions={renderActions}
        loading={loading}
        emptyMessage="No hay sucursales registradas. Agrega la primera sucursal para comenzar."
        addButtonText="Agregar Sucursal"
        itemKey="id"
        enableSearch={true}
        enableAdd={canAccess('BRANCHES', 'CREATE')}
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
    </div>
  );
};

export default BranchesSettings;
