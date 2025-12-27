import React, { useState, useEffect } from 'react';
import { CreditCard, Building, Star, Edit, Trash2, Users } from 'lucide-react';
import EntityList from '../../EntityList/EntityList';
import ConfirmDialog from '../../UI/ConfirmDialog/ConfirmDialog';
import PermissionGate from '../../UI/PermissionGate/PermissionGate';
import { usePermissions } from '../../../hooks/usePermissions';
import styles from './CashboxesSettings.module.css';

const CashboxesSettings = ({ onNavigateToForm }) => {
  const [cashboxes, setCashboxes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { canAccess } = usePermissions();

  // Estados para diálogos de confirmación
  const [confirmDialog, setConfirmDialog] = useState({
    open: false,
    type: null, // 'delete' o 'setDefault'
    cashbox: null,
    loading: false
  });

  // Cargar cajas al montar el componente
  useEffect(() => {
    loadCashboxes();
  }, []);

  const loadCashboxes = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/cashboxes');
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al cargar cajas');
      }

      setCashboxes(data.cashboxes || []);
    } catch (err) {
      console.error('Error al cargar cajas:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    if (!canAccess('CASHBOXES', 'CREATE')) {
      return;
    }

    if (onNavigateToForm) {
      onNavigateToForm('cashbox-form', {
        title: 'Nueva Caja',
        mode: 'create'
      });
    }
  };

  const handleEdit = (cashbox) => {
    if (!canAccess('CASHBOXES', 'EDIT')) {
      return;
    }

    if (onNavigateToForm) {
      onNavigateToForm('cashbox-form', {
        title: 'Editar Caja',
        mode: 'edit',
        cashboxId: cashbox.id,
        cashboxData: cashbox
      });
    }
  };

  const handleDelete = (cashbox) => {
    if (!canAccess('CASHBOXES', 'DELETE')) {
      return;
    }

    setConfirmDialog({
      open: true,
      type: 'delete',
      cashbox: cashbox,
      loading: false
    });
  };

  const handleSetDefault = (cashbox) => {
    if (!canAccess('CASHBOXES', 'EDIT')) {
      return;
    }

    if (cashbox.isDefault) {
      return; // Ya es la predeterminada
    }

    setConfirmDialog({
      open: true,
      type: 'setDefault',
      cashbox: cashbox,
      loading: false
    });
  };

  // Función para cerrar el diálogo
  const handleCloseDialog = () => {
    setConfirmDialog({
      open: false,
      type: null,
      cashbox: null,
      loading: false
    });
  };

  // Función para confirmar eliminación
  const handleConfirmDelete = async () => {
    if (!confirmDialog.cashbox) return;

    setConfirmDialog(prev => ({ ...prev, loading: true }));

    try {
      const response = await fetch(`/api/cashboxes/${confirmDialog.cashbox.id}`, {
        method: 'DELETE'
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al eliminar caja');
      }

      // Recargar la lista
      await loadCashboxes();
      handleCloseDialog();
    } catch (err) {
      console.error('Error al eliminar caja:', err);
      setConfirmDialog(prev => ({ ...prev, loading: false }));
    }
  };

  // Función para confirmar establecer como predeterminada
  const handleConfirmSetDefault = async () => {
    if (!confirmDialog.cashbox) return;

    setConfirmDialog(prev => ({ ...prev, loading: true }));

    try {
      const response = await fetch(`/api/cashboxes/${confirmDialog.cashbox.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          ...confirmDialog.cashbox,
          isDefault: true
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al establecer caja predeterminada');
      }

      // Recargar la lista
      await loadCashboxes();
      handleCloseDialog();
    } catch (err) {
      console.error('Error al establecer caja predeterminada:', err);
      setConfirmDialog(prev => ({ ...prev, loading: false }));
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Nombre',
      accessor: (cashbox) => (
        <div className={styles.cashboxName}>
          {cashbox.isDefault && (
            <Star size={16} className={styles.starIcon} title="Caja predeterminada" />
          )}
          <span className={cashbox.isDefault ? styles.cashboxNameDefault : ''}>
            {cashbox.name}
          </span>
          <span className={styles.cashboxCode}>({cashbox.code})</span>
        </div>
      )
    },
    {
      key: 'branch',
      label: 'Sucursal',
      accessor: (cashbox) => (
        <div className={styles.cashboxBranch}>
          <Building size={14} className={styles.icon} />
          <span>{cashbox.branch?.name || 'Sin sucursal'}</span>
        </div>
      )
    },
    {
      key: 'users',
      label: 'Usuarios Asignados',
      accessor: (cashbox) => (
        <div className={styles.cashboxUsers}>
          <Users size={14} className={styles.icon} />
          <span>
            {cashbox.assignedUsers?.length > 0
              ? `${cashbox.assignedUsers.length} usuario(s)`
              : 'Sin usuarios asignados'}
          </span>
        </div>
      )
    },
    {
      key: 'default',
      label: 'Estado',
      accessor: (cashbox) => (
        <span className={`${styles.defaultBadge} ${cashbox.isDefault ? styles.defaultActive : ''}`}>
          {cashbox.isDefault ? 'Predeterminada' : 'Normal'}
        </span>
      )
    }
  ];

  const renderActions = (cashbox) => (
    <div className={styles.actionsContainer}>
      <PermissionGate permission="CASHBOXES_EDIT">
        <button
          onClick={() => handleSetDefault(cashbox)}
          disabled={cashbox.isDefault}
          className={styles.actionButton}
          title={cashbox.isDefault ? 'Ya es la caja predeterminada' : 'Establecer como predeterminada'}
        >
          <Star size={16} />
        </button>
      </PermissionGate>

      <PermissionGate permission="CASHBOXES_EDIT">
        <button
          onClick={() => handleEdit(cashbox)}
          className={styles.actionButton}
          title="Editar caja"
        >
          <Edit size={16} />
        </button>
      </PermissionGate>

      <PermissionGate permission="CASHBOXES_DELETE">
        <button
          onClick={() => handleDelete(cashbox)}
          className={styles.actionButton}
          title="Eliminar caja"
        >
          <Trash2 size={16} />
        </button>
      </PermissionGate>
    </div>
  );

  if (error) {
    return (
      <div className={styles.errorContainer}>
        <h3 className={styles.errorTitle}>Error</h3>
        <p className={styles.errorMessage}>{error}</p>
        <button
          onClick={loadCashboxes}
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
        title: 'Eliminar caja',
        message: `¿Estás seguro de que quieres eliminar la caja "${confirmDialog.cashbox?.name}"? Esta acción no se puede deshacer.`,
        confirmText: 'Eliminar',
        variant: 'danger',
        onConfirm: handleConfirmDelete,
        onCancel: handleCloseDialog
      };
    }

    if (confirmDialog.type === 'setDefault') {
      return {
        title: 'Establecer caja predeterminada',
        message: `¿Estás seguro de que quieres establecer "${confirmDialog.cashbox?.name}" como la caja predeterminada de la sucursal "${confirmDialog.cashbox?.branch?.name}"?`,
        confirmText: 'Establecer',
        variant: 'warning',
        onConfirm: handleConfirmSetDefault,
        onCancel: handleCloseDialog
      };
    }

    return null;
  };

  const dialogConfig = getDialogConfig();

  return (
    <div className={styles.cashboxesSettings}>
      <EntityList
        items={cashboxes}
        columns={columns}
        title="Cajas Registradoras"
        subtitle="Gestiona las cajas registradoras y sus asignaciones"
        onAdd={canAccess('CASHBOXES', 'CREATE') ? handleAdd : null}
        onEdit={canAccess('CASHBOXES', 'EDIT') ? handleEdit : null}
        onDelete={canAccess('CASHBOXES', 'DELETE') ? handleDelete : null}
        renderActions={renderActions}
        loading={loading}
        emptyMessage="No hay cajas registradas. Agrega la primera caja para comenzar."
        addButtonText="Agregar Caja"
        itemKey="id"
        enableSearch={true}
        enableAdd={canAccess('CASHBOXES', 'CREATE')}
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

export default CashboxesSettings;

