import React, { useState, useEffect } from 'react';
import { Shield, Edit, Trash2, Users } from 'lucide-react';
import EntityList from '../../EntityList/EntityList';
import ConfirmDialog from '../../UI/ConfirmDialog/ConfirmDialog';
import PermissionGate from '../../UI/PermissionGate/PermissionGate';
import { usePermissions } from '../../../hooks/usePermissions';
import styles from './RolesSettings.module.css';

const RolesSettings = ({ onNavigateToForm }) => {
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { canAccess } = usePermissions();

  // Estados para diálogos de confirmación
  const [confirmDialog, setConfirmDialog] = useState({
    open: false,
    type: null, // 'delete'
    role: null,
    loading: false
  });

  // Cargar roles al montar el componente
  useEffect(() => {
    loadRoles();
  }, []);

  const loadRoles = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/tenant-roles');
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al cargar roles');
      }

      setRoles(data.roles || []);
    } catch (err) {
      console.error('Error al cargar roles:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    if (!canAccess('ROLES', 'CREATE')) {
      return;
    }

    if (onNavigateToForm) {
      onNavigateToForm('role-form', {
        title: 'Nuevo Rol',
        mode: 'create'
      });
    }
  };

  const handleEdit = (role) => {
    if (!canAccess('ROLES', 'EDIT')) {
      return;
    }

    if (onNavigateToForm) {
      onNavigateToForm('role-form', {
        title: 'Editar Rol',
        mode: 'edit',
        roleId: role.id,
        roleData: role
      });
    }
  };

  const handleDelete = (role) => {
    if (!canAccess('ROLES', 'DELETE')) {
      return;
    }

    setConfirmDialog({
      open: true,
      type: 'delete',
      role: role,
      loading: false
    });
  };

  const confirmDelete = async () => {
    if (!confirmDialog.role) return;

    setConfirmDialog(prev => ({ ...prev, loading: true }));

    try {
      const response = await fetch(`/api/tenant-roles/${confirmDialog.role.id}`, {
        method: 'DELETE'
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al eliminar rol');
      }

      // Actualizar lista local
      setRoles(prev => prev.filter(role => role.id !== confirmDialog.role.id));

      setConfirmDialog({
        open: false,
        type: null,
        role: null,
        loading: false
      });

      // Limpiar cualquier error previo
      setError(null);
    } catch (err) {
      console.error('Error al eliminar rol:', err);
      setError(err.message);
      setConfirmDialog(prev => ({ ...prev, loading: false }));
    }
  };

  const cancelDelete = () => {
    setConfirmDialog({
      open: false,
      type: null,
      role: null,
      loading: false
    });
  };

  // Configuración de columnas para EntityList
  const columns = [
    {
      key: 'name',
      label: 'Nombre',
      accessor: 'name'
    },
    {
      key: 'permissions',
      label: 'Permisos',
      accessor: (role) => `${role.permissions.length} permisos`
    },
    {
      key: 'assignees',
      label: 'Usuarios',
      accessor: (role) => `${role.assigneesCount || 0} usuarios`
    },
    {
      key: 'createdAt',
      label: 'Creado',
      accessor: (role) => new Date(role.createdAt).toLocaleDateString('es-ES')
    }
  ];

  // Render personalizado para el item completo del rol
  const renderRoleItem = (role) => {
    const isOwner = role.name === 'OWNER';

    return (
      <div className={styles.roleItem}>
        <div className={styles.roleMain}>
          <div className={styles.roleInfo}>
            <div className={styles.roleName}>
              {role.name}
              {isOwner && (
                <span className={styles.ownerBadge}>
                  👑 OWNER
                </span>
              )}
            </div>
            <div className={styles.roleMeta}>
              <span className={styles.roleMetaItem}>
                <Shield size={14} />
                {role.permissions.length} permisos
              </span>
              <span className={styles.roleMetaItem}>
                <Users size={14} />
                {role.assigneesCount || 0} usuarios
              </span>
              <span className={styles.roleMetaItem}>
                Creado: {new Date(role.createdAt).toLocaleDateString('es-ES')}
              </span>
            </div>
          </div>
        </div>

        {role.permissions.length > 0 && (
          <div className={styles.permissionsPreview}>
            {role.permissions.slice(0, 4).map(permission => (
              <span key={permission.id} className={styles.permissionTag}>
                {permission.name}
              </span>
            ))}
            {role.permissions.length > 4 && (
              <span className={styles.morePermissions}>
                +{role.permissions.length - 4} más
              </span>
            )}
          </div>
        )}
      </div>
    );
  };


  return (
    <div className={styles.rolesSettings}>
      {/* Error Message */}
      {error && (
        <div className={styles.errorMessage}>
          <p>{error}</p>
          <button onClick={() => setError(null)}>Cerrar</button>
        </div>
      )}

      {/* Lista de Roles */}
      <EntityList
        items={roles}
        columns={columns}
        title="Roles del Sistema"
        subtitle="Administra los roles y permisos del sistema"
        onAdd={canAccess('ROLES', 'CREATE') ? handleAdd : null}
        onEdit={canAccess('ROLES', 'EDIT') ? handleEdit : null}
        onDelete={canAccess('ROLES', 'DELETE') ? handleDelete : null}
        emptyMessage="No hay roles creados. Crea el primer rol para comenzar."
        loading={loading}
        renderItem={renderRoleItem}
        isEditDisabled={(role) => role.name === 'OWNER'}
        isDeleteDisabled={(role) => role.name === 'OWNER'}
        enableSearch={true}
        searchPlaceholder="Buscar roles..."
        addButtonText="Nuevo Rol"
        enableAdd={canAccess('ROLES', 'CREATE')}
      />

      {/* Diálogo de Confirmación */}
      <ConfirmDialog
        open={confirmDialog.open}
        title="Eliminar Rol"
        message={
          confirmDialog.role
            ? `¿Estás seguro de que quieres eliminar el rol "${confirmDialog.role.name}"? Esta acción no se puede deshacer.`
            : ''
        }
        confirmText={confirmDialog.loading ? 'Eliminando...' : 'Eliminar'}
        cancelText="Cancelar"
        onConfirm={confirmDelete}
        onCancel={cancelDelete}
        loading={confirmDialog.loading}
        variant="danger"
      />
    </div>
  );
};

export default RolesSettings;