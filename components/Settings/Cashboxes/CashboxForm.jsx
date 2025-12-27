import React, { useState, useEffect } from 'react';
import { ArrowLeft, Save, X, CreditCard, Building, Users, Star } from 'lucide-react';
import Card from '../../UI/Card/Card';
import TextInput from '../../UI/TextInput/TextInput';
import Button from '../../UI/Button/Button';
import SingleSelectSearch from '../../UI/SingleSelectSearch/SingleSelectSearch';
import MultiSelectSearch from '../../UI/MultiSelectSearch/MultiSelectSearch';
import { useGlobalToast } from '../../../contexts/ToastContext';
import styles from './CashboxForm.module.css';

const CashboxForm = ({ mode = 'create', cashboxId, cashboxData, onBack }) => {
  const { showSuccess, showError } = useGlobalToast();
  
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    branchId: '',
    userIds: [],
    isDefault: false
  });

  const [branches, setBranches] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [errors, setErrors] = useState({});

  // Cargar datos iniciales
  useEffect(() => {
    loadInitialData();
  }, []);

  // Cargar datos de la caja si estamos editando
  useEffect(() => {
    if (mode === 'edit' && cashboxData) {
      setFormData({
        name: cashboxData.name || '',
        code: cashboxData.code || '',
        branchId: cashboxData.branchId || cashboxData.branch?.id || '',
        userIds: cashboxData.assignedUsers?.map(u => u.id) || [],
        isDefault: cashboxData.isDefault || false
      });
    }
  }, [mode, cashboxData]);

  const loadInitialData = async () => {
    try {
      setLoadingData(true);

      // Cargar sucursales
      const branchesResponse = await fetch('/api/branches');
      const branchesData = await branchesResponse.json();
      if (branchesResponse.ok) {
        setBranches(branchesData.branches || []);
      }

      // Cargar usuarios
      const usersResponse = await fetch('/api/tenant-users');
      const usersData = await usersResponse.json();
      if (usersResponse.ok) {
        setUsers(usersData.users || []);
      }
    } catch (error) {
      console.error('Error al cargar datos iniciales:', error);
    } finally {
      setLoadingData(false);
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

  const handleBranchChange = (branchId) => {
    setFormData(prev => ({
      ...prev,
      branchId: branchId || null
    }));

    // Limpiar error del campo cuando el usuario seleccione
    if (errors.branchId) {
      setErrors(prev => ({
        ...prev,
        branchId: null
      }));
    }
  };

  const handleUsersChange = (userIds) => {
    setFormData(prev => ({
      ...prev,
      userIds
    }));
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'El nombre es requerido';
    }

    if (!formData.code.trim()) {
      newErrors.code = 'El código es requerido';
    }

    if (!formData.branchId) {
      newErrors.branchId = 'La sucursal es requerida';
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

    try {
      const url = mode === 'create' ? '/api/cashboxes' : `/api/cashboxes/${cashboxId}`;
      const method = mode === 'create' ? 'POST' : 'PUT';

      // Preparar datos para enviar
      const dataToSend = formData;

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(dataToSend)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al guardar la caja');
      }

      // Mostrar toast de éxito
      showSuccess(
        mode === 'create' ? 'Caja Creada' : 'Caja Actualizada',
        mode === 'create' 
          ? 'La caja se ha creado correctamente' 
          : 'Los cambios se han guardado correctamente'
      );

      // Navegar de vuelta a la lista
      if (onBack) {
        onBack();
      }

    } catch (error) {
      console.error('Error al guardar caja:', error);
      showError('Error al guardar caja', error.message || 'Ocurrió un error inesperado');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    if (onBack) {
      onBack();
    }
  };

  // Filtrar usuarios que ya tienen caja asignada en la sucursal seleccionada (solo en modo crear)
  const getAvailableUsers = () => {
    // En modo edición, mostrar todos los usuarios (ya validamos en backend)
    if (mode === 'edit' && cashboxData) {
      return users;
    }

    // En modo crear, mostrar todos los usuarios (la validación se hace en backend)
    return users;
  };

  if (loadingData) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>Cargando...</div>
      </div>
    );
  }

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
            {mode === 'create' ? 'Nueva Caja' : 'Editar Caja'}
          </h1>
          <p className={styles.subtitle}>
            {mode === 'create'
              ? 'Completa la información de la nueva caja registradora'
              : 'Modifica la información de la caja registradora'
            }
          </p>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className={styles.form}>
        {/* Información Principal */}
        <Card
          title="Información Principal"
          subtitle="Datos básicos de la caja"
          className={styles.card}
        >
          <div className={styles.formGrid}>
            <div className={styles.formField}>
              <TextInput
                label="Nombre de la caja"
                value={formData.name}
                onChange={(value) => handleInputChange('name', value)}
                error={errors.name}
                placeholder="Ej: Caja Principal"
                required
              />
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Código"
                value={formData.code}
                onChange={(value) => handleInputChange('code', value)}
                error={errors.code}
                placeholder="Ej: CAJA-01"
                required
              />
            </div>

            <div className={styles.formField}>
              <SingleSelectSearch
                label="Sucursal"
                value={formData.branchId}
                onChange={handleBranchChange}
                options={branches.map(branch => ({
                  id: branch.id,
                  value: branch.id,
                  label: branch.name,
                  code: branch.code,
                  subLabel: branch.code
                }))}
                placeholder="Buscar sucursal..."
                required
                error={errors.branchId}
                disabled={mode === 'edit' || loading}
                searchKey="label"
                displayKey="label"
                subLabelKey="code"
              />
            </div>
          </div>
        </Card>

        {/* Asignación */}
        <Card
          title="Asignación"
          subtitle="Sucursal y usuarios asignados a esta caja"
          className={styles.card}
        >
          <div className={styles.formGrid}>
            <div className={styles.formFieldFull}>
              <label className={styles.label}>
                <Star size={16} className={styles.icon} />
                Establecer como caja predeterminada
              </label>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={formData.isDefault}
                  onChange={(e) => handleInputChange('isDefault', e.target.checked)}
                  className={styles.checkbox}
                />
                <span>Marcar como caja predeterminada de la sucursal</span>
              </label>
              <p className={styles.helpText}>
                La caja predeterminada será utilizada cuando un usuario no tenga una caja específica asignada en esta sucursal.
              </p>
            </div>

            <div className={styles.formFieldFull}>
              <MultiSelectSearch
                label="Usuarios asignados"
                value={formData.userIds}
                onChange={handleUsersChange}
                options={getAvailableUsers().map(user => ({
                  id: user.id,
                  value: user.id,
                  label: user.displayName,
                  subLabel: user.email
                }))}
                placeholder="Buscar usuarios para asignar..."
                helperText="Selecciona los usuarios que podrán operar esta caja. Cada usuario solo puede tener una caja asignada por sucursal."
                searchKey="label"
                displayKey="label"
                subLabelKey="subLabel"
              />
            </div>
          </div>
        </Card>

        {/* Actions */}
        <div className={styles.actions}>
          <Button
            type="button"
            variant="outline"
            onClick={handleCancel}
            disabled={loading}
            className={styles.cancelButton}
          >
            <X size={16} />
            Cancelar
          </Button>

          <Button
            type="submit"
            variant="primary"
            disabled={loading}
            className={styles.saveButton}
          >
            <Save size={16} />
            {loading ? 'Guardando...' : (mode === 'create' ? 'Crear Caja' : 'Guardar Cambios')}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default CashboxForm;

