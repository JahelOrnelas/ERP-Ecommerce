import React, { useState, useEffect } from 'react';
import { ArrowLeft, Save, X, ChevronDown, ChevronRight, Shield } from 'lucide-react';
import Card from '../../UI/Card/Card';
import TextInput from '../../UI/TextInput/TextInput';
import Button from '../../UI/Button/Button';
import { PERMISSIONS_CONFIG, getPermissionsByModule, MODULE_LABELS } from '../../../lib/permissions/permissions-config';
import { useGlobalToast } from '../../../contexts/ToastContext';
import styles from './RoleForm.module.css';

const RoleForm = ({ mode = 'create', roleId, roleData, onBack }) => {
  const { showSuccess, showError } = useGlobalToast();
  
  const [formData, setFormData] = useState({
    name: '',
    permissions: new Set()
  });

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [expandedModules, setExpandedModules] = useState(new Set());

  // Cargar datos del rol si estamos editando
  useEffect(() => {
    if (mode === 'edit' && roleData) {
      // No permitir editar el rol OWNER
      if (roleData.name === 'OWNER') {
        setErrors({ submit: 'El rol OWNER no puede ser editado' });
        return;
      }

      setFormData({
        name: roleData.name || '',
        permissions: new Set(roleData.permissions.map(p => p.code))
      });
    }
  }, [mode, roleData]);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));

    // Limpiar error del campo cuando el usuario empiece a escribir
    if (errors[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: null
      }));
    }
  };

  const togglePermission = (permissionCode) => {
    const newPermissions = new Set(formData.permissions);
    if (newPermissions.has(permissionCode)) {
      newPermissions.delete(permissionCode);
    } else {
      newPermissions.add(permissionCode);
    }
    setFormData(prev => ({
      ...prev,
      permissions: newPermissions
    }));
  };

  const toggleModulePermissions = (moduleName) => {
    const modulePermissions = getPermissionsByModule()
      .find(m => m.module === moduleName)?.permissions || [];

    const modulePermissionCodes = modulePermissions.map(p => p.code);
    const allSelected = modulePermissionCodes.every(code => formData.permissions.has(code));

    const newPermissions = new Set(formData.permissions);

    if (allSelected) {
      // Deseleccionar todos los permisos del módulo
      modulePermissionCodes.forEach(code => newPermissions.delete(code));
    } else {
      // Seleccionar todos los permisos del módulo
      modulePermissionCodes.forEach(code => newPermissions.add(code));
    }

    setFormData(prev => ({
      ...prev,
      permissions: newPermissions
    }));
  };

  const toggleModuleExpansion = (moduleName) => {
    const newExpanded = new Set(expandedModules);
    if (newExpanded.has(moduleName)) {
      newExpanded.delete(moduleName);
    } else {
      newExpanded.add(moduleName);
    }
    setExpandedModules(newExpanded);
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'El nombre del rol es requerido';
    }

    if (formData.permissions.size === 0) {
      newErrors.permissions = 'Debe seleccionar al menos un permiso';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // No permitir editar el rol OWNER
    if (mode === 'edit' && roleData?.name === 'OWNER') {
      setErrors({ submit: 'El rol OWNER no puede ser editado' });
      return;
    }

    if (!validateForm()) {
      return;
    }

    setLoading(true);
    setErrors({});

    try {
      const payload = {
        name: formData.name.trim(),
        permissions: Array.from(formData.permissions)
      };

      const url = mode === 'edit' ? `/api/tenant-roles/${roleId}` : '/api/tenant-roles';
      const method = mode === 'edit' ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al guardar el rol');
      }

      // Mostrar toast de éxito
      showSuccess(
        mode === 'create' ? 'Rol Creado' : 'Rol Actualizado',
        mode === 'create' 
          ? 'El rol se ha creado correctamente' 
          : 'Los cambios se han guardado correctamente'
      );

      // Navegar de vuelta a la lista
      if (onBack) {
        onBack();
      }
    } catch (err) {
      console.error('Error al guardar rol:', err);
      showError('Error al guardar rol', err.message || 'Ocurrió un error inesperado');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    if (onBack) {
      onBack();
    }
  };

  const modules = getPermissionsByModule();

  return (
    <div className={styles.roleForm}>
      {/* Header */}
      <div className={styles.header}>
        <button
          onClick={handleCancel}
          className={styles.backButton}
          disabled={loading}
        >
          <ArrowLeft size={20} />
          Volver
        </button>
        <h2 className={styles.title}>
          {mode === 'edit' ? 'Editar Rol' : 'Nuevo Rol'}
          {mode === 'edit' && roleData?.name === 'OWNER' && (
            <span className={styles.ownerWarning}>
              ⚠️ El rol OWNER no puede ser editado
            </span>
          )}
        </h2>
      </div>

      <form onSubmit={handleSubmit} className={styles.form}>
        <Card className={styles.formCard}>
          {/* Nombre del Rol */}
          <div className={styles.formGroup}>
            <TextInput
              label="Nombre del Rol"
              value={formData.name}
              onChange={(value) => handleInputChange('name', value)}
              placeholder="Ej: Administrador, Vendedor, etc."
              error={errors.name}
              required
              disabled={loading}
            />
          </div>

          {/* Permisos */}
          <div className={styles.permissionsSection}>
            <div className={styles.sectionHeader}>
              <h3 className={styles.sectionTitle}>
                <Shield size={20} />
                Configuración de Permisos
              </h3>
              <p className={styles.sectionDescription}>
                Selecciona los permisos que tendrá este rol
              </p>
            </div>

            {errors.permissions && (
              <div className={styles.errorMessage}>
                {errors.permissions}
              </div>
            )}

            <div className={styles.modulesContainer}>
              {modules.map(module => {
                const isExpanded = expandedModules.has(module.module);
                const modulePermissions = module.permissions;
                const selectedCount = modulePermissions.filter(p =>
                  formData.permissions.has(p.code)
                ).length;
                const allSelected = selectedCount === modulePermissions.length;
                const someSelected = selectedCount > 0 && selectedCount < modulePermissions.length;

                return (
                  <div key={module.module} className={styles.moduleCard}>
                    <div
                      className={styles.moduleHeader}
                      onClick={() => toggleModuleExpansion(module.module)}
                    >
                      <div className={styles.moduleInfo}>
                        <div className={styles.moduleTitle}>
                          {isExpanded ? <ChevronDown size={20} /> : <ChevronRight size={20} />}
                          <span>{MODULE_LABELS[module.module] || module.module}</span>
                        </div>
                        <div className={styles.moduleStats}>
                          {selectedCount}/{modulePermissions.length} permisos
                        </div>
                      </div>
                      <div className={styles.moduleActions}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleModulePermissions(module.module);
                          }}
                          className={styles.selectAllButton}
                        >
                          {allSelected ? 'Deseleccionar todo' : 'Seleccionar todo'}
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className={styles.permissionsList}>
                        {modulePermissions.map(permission => (
                          <label
                            key={permission.code}
                            className={styles.permissionItem}
                          >
                            <input
                              type="checkbox"
                              checked={formData.permissions.has(permission.code)}
                              onChange={() => togglePermission(permission.code)}
                              disabled={loading}
                            />
                            <div className={styles.permissionInfo}>
                              <span className={styles.permissionName}>
                                {permission.name}
                              </span>
                              <span className={styles.permissionDescription}>
                                {permission.description}
                              </span>
                            </div>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Botones de Acción */}
          <div className={styles.formActions}>
            <Button
              type="button"
              variant="secondary"
              onClick={handleCancel}
              disabled={loading}
            >
              <X size={16} />
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={loading}
            >
              <Save size={16} />
              {loading ? 'Guardando...' : 'Guardar Rol'}
            </Button>
          </div>
        </Card>
      </form>
    </div>
  );
};

export default RoleForm;
