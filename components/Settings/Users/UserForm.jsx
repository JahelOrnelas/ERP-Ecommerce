import React, { useState, useEffect } from 'react';
import { ArrowLeft, Save, X, User, Mail, Phone, Building, Shield, Plus } from 'lucide-react';
import Card from '../../UI/Card/Card';
import TextInput from '../../UI/TextInput/TextInput';
import Button from '../../UI/Button/Button';
import CreateRoleModal from './CreateRoleModal';
import { useGlobalToast } from '../../../contexts/ToastContext';
import styles from './UserForm.module.css';

const UserForm = ({ mode = 'create', userId, userData, onBack }) => {
  const { showSuccess, showError } = useGlobalToast();

  const [formData, setFormData] = useState({
    displayName: '',
    email: '',
    phone: '',
    roleId: '',
    allBranches: false,
    branchIds: [],
    status: 'ACTIVE'
  });

  const [branches, setBranches] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [showRoleModal, setShowRoleModal] = useState(false);

  // Cargar datos iniciales
  useEffect(() => {
    loadInitialData();
  }, []);

  // Cargar datos del usuario si estamos editando
  useEffect(() => {
    if (mode === 'edit' && userData) {
      setFormData({
        displayName: userData.displayName || '',
        email: userData.email || '',
        phone: userData.phone || '',
        roleId: userData.roles?.[0]?.id || '',
        allBranches: userData.allBranches || false,
        branchIds: userData.branches?.map(b => b.id) || [],
        status: userData.status || 'ACTIVE'
      });
    }
  }, [mode, userData]);

  const loadInitialData = async () => {
    try {
      // Cargar sucursales
      const branchesResponse = await fetch('/api/branches');
      const branchesData = await branchesResponse.json();
      if (branchesResponse.ok) {
        setBranches(branchesData.branches || []);
      }

      // Cargar roles
      const rolesResponse = await fetch('/api/tenant-roles');
      const rolesData = await rolesResponse.json();
      if (rolesResponse.ok) {
        setRoles(rolesData.roles || []);
      }
    } catch (error) {
      console.error('Error al cargar datos iniciales:', error);
    }
  };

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

  const handleAllBranchesChange = (checked) => {
    setFormData(prev => ({
      ...prev,
      allBranches: checked,
      branchIds: checked ? [] : prev.branchIds
    }));
  };

  const handleBranchChange = (branchId, checked) => {
    setFormData(prev => ({
      ...prev,
      branchIds: checked
        ? [...prev.branchIds, branchId]
        : prev.branchIds.filter(id => id !== branchId)
    }));
  };

  const handleRoleCreated = (newRole) => {
    setRoles(prev => [...prev, newRole]);
    setFormData(prev => ({
      ...prev,
      roleId: newRole.id
    }));
    setShowRoleModal(false);
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.displayName.trim()) {
      newErrors.displayName = 'El nombre es requerido';
    }

    if (!formData.email.trim()) {
      newErrors.email = 'El email es requerido';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'El formato del email no es válido';
    }

    if (!formData.roleId) {
      newErrors.roleId = 'Debe seleccionar un rol';
    }

    if (!formData.allBranches && formData.branchIds.length === 0) {
      newErrors.branches = 'Debe seleccionar al menos una sucursal';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setLoading(true);
    setErrors({});

    try {
      const payload = {
        email: formData.email.trim(),
        displayName: formData.displayName.trim(),
        phone: formData.phone.trim(),
        roleId: formData.roleId,
        allBranches: formData.allBranches,
        branchIds: formData.allBranches ? [] : formData.branchIds,
        status: formData.status
      };

      const url = mode === 'edit' ? `/api/tenant-users/${userId}` : '/api/tenant-users';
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
        throw new Error(data.error || 'Error al guardar el usuario');
      }

      // Disparar evento para actualizar uso del plan
      window.dispatchEvent(new CustomEvent('usersUpdated'));
      window.dispatchEvent(new CustomEvent('planUsageUpdate'));

      // Mostrar toast de éxito
      showSuccess(
        mode === 'create' ? 'Usuario Creado' : 'Usuario Actualizado',
        mode === 'create'
          ? 'El usuario se ha creado correctamente'
          : 'Los cambios se han guardado correctamente'
      );

      // Navegar de vuelta a la lista
      if (onBack) {
        onBack();
      }
    } catch (err) {
      console.error('Error al guardar usuario:', err);
      showError('Error al guardar usuario', err.message || 'Ocurrió un error inesperado');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    if (onBack) {
      onBack();
    }
  };

  const selectedRole = roles.find(role => role.id === formData.roleId);

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <button
          onClick={handleCancel}
          className={styles.backButton}
          title="Volver a la lista"
        >
          <ArrowLeft size={20} />
        </button>
        <div className={styles.titleSection}>
          <h1 className={styles.title}>
            {mode === 'create' ? 'Nuevo Usuario' : 'Editar Usuario'}
          </h1>
          <p className={styles.subtitle}>
            {mode === 'create'
              ? 'Completa la información del nuevo usuario'
              : 'Modifica la información del usuario'
            }
          </p>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className={styles.form}>
        {/* Información Básica */}
        <Card
          title="Información Básica"
          subtitle="Datos personales del usuario"
          className={styles.card}
        >
          <div className={styles.formGrid}>
            <div className={styles.formField}>
              <TextInput
                label="Nombre completo"
                value={formData.displayName}
                onChange={(value) => handleInputChange('displayName', value)}
                error={errors.displayName}
                placeholder="Ej: Juan Pérez"
                required
                icon={User}
              />
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Email"
                value={formData.email}
                onChange={(value) => handleInputChange('email', value)}
                error={errors.email}
                placeholder="Ej: juan@empresa.com"
                type="email"
                required
                icon={Mail}
              />
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Teléfono"
                value={formData.phone}
                onChange={(value) => handleInputChange('phone', value)}
                error={errors.phone}
                placeholder="Ej: (555) 123-4567"
                icon={Phone}
              />
            </div>
          </div>
        </Card>

        {/* Acceso a Sucursales */}
        <Card
          title="Acceso a Sucursales"
          subtitle="Define a qué sucursales tendrá acceso el usuario"
          className={styles.card}
        >
          <div className={styles.branchesSection}>
            <label className={styles.checkboxLabel}>
              <input
                type="checkbox"
                checked={formData.allBranches}
                onChange={(e) => handleAllBranchesChange(e.target.checked)}
                className={styles.checkbox}
              />
              <span className={styles.checkboxText}>
                <Building size={16} />
                Acceso a todas las sucursales
              </span>
            </label>

            {!formData.allBranches && (
              <div className={styles.branchesList}>
                <h4 className={styles.branchesTitle}>Seleccionar sucursales específicas:</h4>
                {branches.map(branch => (
                  <label key={branch.id} className={styles.branchItem}>
                    <input
                      type="checkbox"
                      checked={formData.branchIds.includes(branch.id)}
                      onChange={(e) => handleBranchChange(branch.id, e.target.checked)}
                      className={styles.checkbox}
                    />
                    <span className={styles.branchName}>
                      {branch.name} ({branch.code})
                    </span>
                  </label>
                ))}
                {branches.length === 0 && (
                  <p className={styles.noBranches}>No hay sucursales disponibles</p>
                )}
              </div>
            )}

            {errors.branches && (
              <div className={styles.errorMessage}>
                {errors.branches}
              </div>
            )}
          </div>
        </Card>

        {/* Rol y Permisos */}
        <Card
          title="Rol y Permisos"
          subtitle="Asigna un rol al usuario para definir sus permisos"
          className={styles.card}
        >
          <div className={styles.roleSection}>
            <div className={styles.roleSelector}>
              <label className={styles.fieldLabel}>
                <Shield size={16} />
                Rol del usuario
              </label>
              <div className={styles.roleInputGroup}>
                <select
                  value={formData.roleId}
                  onChange={(e) => handleInputChange('roleId', e.target.value)}
                  className={styles.roleSelect}
                  required
                >
                  <option value="">Seleccionar rol...</option>
                  {roles.map(role => (
                    <option key={role.id} value={role.id}>
                      {role.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowRoleModal(true)}
                  className={styles.createRoleButton}
                >
                  <Plus size={16} />
                  Crear nuevo rol
                </button>
              </div>
              {errors.roleId && (
                <div className={styles.errorMessage}>
                  {errors.roleId}
                </div>
              )}
            </div>

            {selectedRole && (
              <div className={styles.rolePreview}>
                <h4 className={styles.previewTitle}>Permisos del rol seleccionado:</h4>
                <div className={styles.permissionsList}>
                  {selectedRole.permissions?.slice(0, 5).map(permission => (
                    <span key={permission.id} className={styles.permissionTag}>
                      {permission.name}
                    </span>
                  ))}
                  {selectedRole.permissions?.length > 5 && (
                    <span className={styles.morePermissions}>
                      +{selectedRole.permissions.length - 5} más
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </Card>

        {/* Actions */}
        <div className={styles.actions}>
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
            {loading ? 'Guardando...' : (mode === 'create' ? 'Crear Usuario' : 'Guardar Cambios')}
          </Button>
        </div>
      </form>

      {/* Modal para crear rol */}
      <CreateRoleModal
        open={showRoleModal}
        onClose={() => setShowRoleModal(false)}
        onRoleCreated={handleRoleCreated}
      />
    </div>
  );
};

export default UserForm;
