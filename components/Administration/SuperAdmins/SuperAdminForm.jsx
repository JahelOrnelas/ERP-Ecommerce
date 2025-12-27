'use client';

import React, { useState, useEffect } from 'react';
import { ArrowLeft, Save, AlertCircle, Shield, Mail, User } from 'lucide-react';
import Card from '../../UI/Card/Card';
import TextInput from '../../UI/TextInput/TextInput';
import Button from '../../UI/Button/Button';
import Select from '../../UI/Select/Select';
import Alert from '../../UI/Alert/Alert';
import { useSuperAdmins } from '../../../hooks/useSuperAdmins';
import { useGlobalToast } from '../../../contexts/ToastContext';
import styles from './SuperAdminForm.module.css';

const SuperAdminForm = ({ superAdmin, onBack, onSave }) => {
  const { createSuperAdmin, updateSuperAdmin, loading: superAdminsLoading } = useSuperAdmins({ autoFetch: false });
  const { showSuccess, showError: showToastError } = useGlobalToast();
  
  const isEditing = !!superAdmin;
  
  // Estados del formulario
  const [formData, setFormData] = useState({
    email: '',
    displayName: '',
    status: 'INVITED'
  });

  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [showErrorAlert, setShowErrorAlert] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Cargar datos del superadmin si estamos editando
  useEffect(() => {
    if (superAdmin) {
      setFormData({
        email: superAdmin.email || '',
        displayName: superAdmin.displayName || '',
        status: superAdmin.status || 'INVITED'
      });
    }
  }, [superAdmin]);

  // Manejar cambios en campos
  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    
    // Limpiar error del campo
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: null }));
    }
  };

  // Validar formulario
  const validateForm = () => {
    const newErrors = {};

    if (!formData.email.trim()) {
      newErrors.email = 'El correo es requerido';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'El correo no tiene un formato válido';
    }

    if (!formData.displayName.trim()) {
      newErrors.displayName = 'El nombre completo es requerido';
    }

    if (!formData.status) {
      newErrors.status = 'El estado es requerido';
    } else if (!['ACTIVE', 'INVITED', 'SUSPENDED'].includes(formData.status)) {
      newErrors.status = 'El estado debe ser Activo, Invitado o Suspendido';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Manejar guardado
  const handleSave = async () => {
    setShowErrorAlert(false);
    setErrorMessage('');

    if (!validateForm()) {
      setShowErrorAlert(true);
      setErrorMessage('Por favor corrige los errores en el formulario');
      return;
    }

    try {
      setSaving(true);

      if (isEditing) {
        await updateSuperAdmin(superAdmin.id, {
          email: formData.email,
          displayName: formData.displayName,
          status: formData.status
        });
        showSuccess('Superadmin actualizado exitosamente');
      } else {
        await createSuperAdmin({
          email: formData.email,
          displayName: formData.displayName,
          status: formData.status
        });
        showSuccess('Superadmin creado exitosamente');
      }

      if (onSave) {
        onSave();
      }
    } catch (error) {
      console.error('Error saving superadmin:', error);
      setErrorMessage(error.message || 'Error al guardar el superadmin');
      setShowErrorAlert(true);
      showToastError(error.message || 'Error al guardar el superadmin');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <button
          onClick={onBack}
          className={styles.backButton}
          disabled={saving || superAdminsLoading}
        >
          <ArrowLeft size={20} />
          Volver
        </button>
        <h1 className={styles.title}>
          {isEditing ? 'Editar Superadmin' : 'Nuevo Superadmin'}
        </h1>
      </div>

      {showErrorAlert && errorMessage && (
        <Alert
          variant="error"
          message={errorMessage}
          onClose={() => setShowErrorAlert(false)}
          className={styles.alert}
        />
      )}

      <div className={styles.formContainer}>
        <Card className={styles.card}>
          <div className={styles.cardHeader}>
            <Shield size={24} className={styles.cardIcon} />
            <h2 className={styles.cardTitle}>Información del Superadmin</h2>
          </div>

          <div className={styles.formFields}>
            {/* Email */}
            <div className={styles.field}>
              <label className={styles.label}>
                <Mail size={16} />
                Correo Electrónico *
              </label>
              <TextInput
                type="email"
                value={formData.email}
                onChange={(e) => handleInputChange('email', e.target.value)}
                placeholder="correo@ejemplo.com"
                error={errors.email}
                disabled={isEditing || saving || superAdminsLoading}
                fullWidth
              />
              {isEditing && (
                <p className={styles.helpText}>
                  El correo no se puede modificar una vez creado el superadmin
                </p>
              )}
            </div>

            {/* Nombre Completo */}
            <div className={styles.field}>
              <label className={styles.label}>
                <User size={16} />
                Nombre Completo *
              </label>
              <TextInput
                type="text"
                value={formData.displayName}
                onChange={(e) => handleInputChange('displayName', e.target.value)}
                placeholder="Nombre completo del superadmin"
                error={errors.displayName}
                disabled={saving || superAdminsLoading}
                fullWidth
              />
            </div>

            {/* Estado */}
            <div className={styles.field}>
              <label className={styles.label}>
                <AlertCircle size={16} />
                Estado *
              </label>
              <Select
                value={formData.status}
                onChange={(value) => handleInputChange('status', value)}
                options={[
                  { value: 'ACTIVE', label: 'Activo' },
                  { value: 'INVITED', label: 'Invitado' },
                  { value: 'SUSPENDED', label: 'Suspendido' }
                ]}
                error={errors.status}
                disabled={saving || superAdminsLoading}
                fullWidth
              />
              <p className={styles.helpText}>
                {formData.status === 'ACTIVE' && 'El superadmin podrá acceder inmediatamente al sistema'}
                {formData.status === 'INVITED' && 'Se enviará un correo de invitación al superadmin'}
                {formData.status === 'SUSPENDED' && 'El superadmin no podrá acceder al sistema'}
              </p>
            </div>
          </div>
        </Card>

        {/* Botones de acción */}
        <div className={styles.actions}>
          <Button
            variant="secondary"
            onClick={onBack}
            disabled={saving || superAdminsLoading}
          >
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={handleSave}
            disabled={saving || superAdminsLoading}
            loading={saving}
          >
            <Save size={16} />
            {isEditing ? 'Actualizar' : 'Crear'} Superadmin
          </Button>
        </div>
      </div>
    </div>
  );
};

export default SuperAdminForm;

