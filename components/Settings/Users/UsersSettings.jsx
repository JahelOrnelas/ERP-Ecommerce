import React, { useState, useEffect } from 'react';
import { User, Mail, Phone, Shield, Building, Edit, Trash2, ToggleLeft, ToggleRight } from 'lucide-react';
import EntityList from '../../EntityList/EntityList';
import ConfirmDialog from '../../UI/ConfirmDialog/ConfirmDialog';
import Avatar from '../../UI/Avatar/Avatar';
import PermissionGate from '../../UI/PermissionGate/PermissionGate';
import { usePermissions } from '../../../hooks/usePermissions';
import styles from './UsersSettings.module.css';

const UsersSettings = ({ onNavigateToForm }) => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { hasPermission, canAccess } = usePermissions();

  // Estados para diálogos de confirmación
  const [confirmDialog, setConfirmDialog] = useState({
    open: false,
    type: null, // 'delete' o 'toggle'
    user: null,
    loading: false
  });

  // Cargar usuarios al montar el componente
  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/tenant-users');
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al cargar usuarios');
      }

      setUsers(data.users || []);
    } catch (err) {
      console.error('Error al cargar usuarios:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    if (!canAccess('USERS', 'CREATE')) {
      return;
    }

    if (onNavigateToForm) {
      onNavigateToForm('user-form', {
        title: 'Nuevo Usuario',
        mode: 'create'
      });
    }
  };

  const handleEdit = (user) => {
    if (!canAccess('USERS', 'EDIT')) {
      return;
    }

    if (onNavigateToForm) {
      onNavigateToForm('user-form', {
        title: 'Editar Usuario',
        mode: 'edit',
        userId: user.id,
        userData: user
      });
    }
  };

  const handleDelete = (user) => {
    if (!canAccess('USERS', 'DELETE')) {
      return;
    }

    setConfirmDialog({
      open: true,
      type: 'delete',
      user: user,
      loading: false
    });
  };

  const handleToggleStatus = (user) => {
    if (!canAccess('USERS', 'EDIT')) {
      return;
    }

    setConfirmDialog({
      open: true,
      type: 'toggle',
      user: user,
      loading: false
    });
  };

  // Función para cerrar el diálogo
  const handleCloseDialog = () => {
    setConfirmDialog({
      open: false,
      type: null,
      user: null,
      loading: false
    });
  };

  // Función para confirmar eliminación
  const handleConfirmDelete = async () => {
    if (!confirmDialog.user) return;

    setConfirmDialog(prev => ({ ...prev, loading: true }));

    try {
      const response = await fetch(`/api/tenant-users/${confirmDialog.user.id}`, {
        method: 'DELETE'
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al eliminar usuario');
      }

      // Disparar evento para actualizar uso del plan
      window.dispatchEvent(new CustomEvent('usersUpdated'));
      window.dispatchEvent(new CustomEvent('planUsageUpdate'));

      // Recargar la lista
      await loadUsers();
      handleCloseDialog();
    } catch (err) {
      console.error('Error al eliminar usuario:', err);
      setConfirmDialog(prev => ({ ...prev, loading: false }));
      // Aquí podrías mostrar un toast de error
    }
  };

  // Función para confirmar cambio de estado
  const handleConfirmToggle = async () => {
    if (!confirmDialog.user) return;

    setConfirmDialog(prev => ({ ...prev, loading: true }));

    try {
      const newStatus = confirmDialog.user.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';

      const response = await fetch(`/api/tenant-users/${confirmDialog.user.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          ...confirmDialog.user,
          status: newStatus
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al cambiar estado del usuario');
      }

      // Disparar evento para actualizar uso del plan
      window.dispatchEvent(new CustomEvent('usersUpdated'));
      window.dispatchEvent(new CustomEvent('planUsageUpdate'));

      // Recargar la lista
      await loadUsers();
      handleCloseDialog();
    } catch (err) {
      console.error('Error al cambiar estado:', err);
      setConfirmDialog(prev => ({ ...prev, loading: false }));
      // Aquí podrías mostrar un toast de error
    }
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

  const formatBranches = (user) => {
    if (user.allBranches) {
      return 'Todas las sucursales';
    }

    if (user.branches && user.branches.length > 0) {
      return user.branches.map(b => b.name).join(', ');
    }

    return 'Sin sucursales asignadas';
  };

  const columns = [
    {
      key: 'name',
      label: 'Usuario',
      accessor: (user) => {
        const isOwner = isOwnerUser(user);

        return (
          <div className={styles.userInfo}>

            <Avatar
              name={user.displayName}

              className={styles.userAvatar}
            />


            <div className={styles.userDetails}>
              <div className={styles.userName}>
                {user.displayName}
                {isOwner && (
                  <span className={styles.ownerBadge}>
                    👑 OWNER
                  </span>
                )}
              </div>
              <div className={styles.userEmail}>
                <Mail size={14} className={styles.icon} />
                <span>{user.email}</span>
              </div>
              {user.phone && (
                <div className={styles.userPhone}>
                  <Phone size={12} className={styles.icon} />
                  <span>{user.phone}</span>
                </div>
              )}
            </div>
          </div>
        );
      }
    },
    {
      key: 'role',
      label: 'Rol',
      accessor: (user) => (
        <div className={styles.roleInfo}>
          <Shield size={16} className={styles.roleIcon} />
          <div className={styles.roleDetails}>
            <span className={styles.roleName}>{user.roles[0]?.name || 'Sin rol'}</span>
          </div>
        </div>
      )
    },
    {
      key: 'branches',
      label: 'Sucursales',
      accessor: (user) => (
        <div className={styles.branchesInfo}>
          <Building size={16} className={styles.branchesIcon} />
          <div className={styles.branchesDetails}>
            <span className={styles.branchesText}>{formatBranches(user)}</span>
          </div>
        </div>
      )
    },
    {
      key: 'status',
      label: 'Estado',
      accessor: (user) => getStatusBadge(user.status)
    }
  ];

  const isOwnerUser = (user) => {
    return user.roles && user.roles.some(role => role.name === 'OWNER');
  };

  const renderActions = (user) => {
    const isOwner = isOwnerUser(user);
    const canEdit = canAccess('USERS', 'EDIT');
    const canDelete = canAccess('USERS', 'DELETE');

    return (
      <div className={styles.actionsContainer}>
        <PermissionGate permission="USERS_EDIT">
          <button
            onClick={() => handleEdit(user)}
            disabled={isOwner}
            className={styles.actionButton}
            title={isOwner ? 'El usuario Owner no puede ser editado' : 'Editar usuario'}
          >
            <Edit size={16} />
          </button>
        </PermissionGate>

        <PermissionGate permission="USERS_EDIT">
          <button
            onClick={() => handleToggleStatus(user)}
            disabled={isOwner}
            className={styles.actionButton}
            title={isOwner ? 'El usuario Owner no puede ser desactivado' :
              (user.status === 'ACTIVE' ? 'Desactivar usuario' : 'Activar usuario')}
          >
            {user.status === 'ACTIVE' ? <ToggleLeft size={16} /> : <ToggleRight size={16} />}
          </button>
        </PermissionGate>

        <PermissionGate permission="USERS_DELETE">
          <button
            onClick={() => handleDelete(user)}
            disabled={isOwner}
            className={styles.actionButton}
            title={isOwner ? 'El usuario Owner no puede ser eliminado' : 'Eliminar usuario'}
          >
            <Trash2 size={16} />
          </button>
        </PermissionGate>
      </div>
    );
  };

  if (error) {
    return (
      <div className={styles.errorContainer}>
        <h3 className={styles.errorTitle}>Error</h3>
        <p className={styles.errorMessage}>{error}</p>
        <button
          onClick={loadUsers}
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
        title: 'Eliminar usuario',
        message: `¿Estás seguro de que quieres eliminar el usuario "${confirmDialog.user?.displayName}"? Esta acción no se puede deshacer.`,
        confirmText: 'Eliminar',
        variant: 'danger',
        onConfirm: handleConfirmDelete,
        onCancel: handleCloseDialog
      };
    }

    if (confirmDialog.type === 'toggle') {
      const newStatus = confirmDialog.user?.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
      const action = newStatus === 'ACTIVE' ? 'activar' : 'desactivar';

      return {
        title: `${action.charAt(0).toUpperCase() + action.slice(1)} usuario`,
        message: `¿Estás seguro de que quieres ${action} el usuario "${confirmDialog.user?.displayName}"?`,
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
    <div className={styles.usersSettings}>
      <EntityList
        items={users}
        columns={columns}
        title="Usuarios del Sistema"
        subtitle="Gestiona los usuarios y sus permisos"
        onAdd={canAccess('USERS', 'CREATE') ? handleAdd : null}
        onEdit={canAccess('USERS', 'EDIT') ? handleEdit : null}
        onDelete={canAccess('USERS', 'DELETE') ? handleDelete : null}
        renderActions={renderActions}
        loading={loading}
        emptyMessage="No hay usuarios registrados. Agrega el primer usuario para comenzar."
        addButtonText="Agregar Usuario"
        itemKey="id"
        enableSearch={true}
        enableAdd={canAccess('USERS', 'CREATE')}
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

export default UsersSettings;
