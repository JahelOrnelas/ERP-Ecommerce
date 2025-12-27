import React, { useState, useEffect } from 'react';
import { ArrowLeft, Save, X, Building2, Globe, User, Shield } from 'lucide-react';
import Card from '../../UI/Card/Card';
import TextInput from '../../UI/TextInput/TextInput';
import Button from '../../UI/Button/Button';
import Select from '../../UI/Select/Select';
import styles from './TenantForm.module.css';

const TenantForm = ({ mode = 'create', tenantId, tenantData, onBack }) => {
  const [formData, setFormData] = useState({
    name: '',
    companyName: '',
    subdomain: '',
    status: 'ACTIVE',
    ownerEmail: '',
    ownerPhone: '',
    ownerDisplayName: ''
  });

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  // Cargar datos del tenant si estamos editando
  useEffect(() => {
    if (mode === 'edit' && tenantData) {
      setFormData({
        name: tenantData.name || '',
        companyName: '', // No se almacena en la BD, solo se usa para el seed
        subdomain: tenantData.onlineCatalog?.subdomain || '',
        status: tenantData.status || 'ACTIVE',
        ownerEmail: tenantData.owner?.email || '',
        ownerPhone: '', // No se almacena en la BD
        ownerDisplayName: tenantData.owner?.displayName || ''
      });
    }
  }, [mode, tenantData]);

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

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'El nombre del tenant es requerido';
    }

    if (!formData.companyName.trim()) {
      newErrors.companyName = 'El nombre de la empresa es requerido';
    }

    if (!formData.ownerEmail.trim()) {
      newErrors.ownerEmail = 'El correo del propietario es requerido';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.ownerEmail)) {
      newErrors.ownerEmail = 'El correo no tiene un formato válido';
    }

    if (!formData.ownerDisplayName.trim()) {
      newErrors.ownerDisplayName = 'El nombre del propietario es requerido';
    }

    if (formData.subdomain) {
      const subdomainRegex = /^[a-z0-9-]+$/;
      if (!subdomainRegex.test(formData.subdomain)) {
        newErrors.subdomain = 'El subdominio solo puede contener letras minúsculas, números y guiones';
      }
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
      const url = mode === 'create' ? '/api/tenants' : `/api/tenants/${tenantId}`;
      const method = mode === 'create' ? 'POST' : 'PUT';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al guardar el tenant');
      }

      // Navegar de vuelta a la lista
      if (onBack) {
        onBack();
      }

    } catch (error) {
      console.error('Error al guardar tenant:', error);
      alert(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    if (onBack) {
      onBack();
    }
  };

  const statusOptions = [
    { value: 'ACTIVE', label: 'Activo' },
    { value: 'INACTIVE', label: 'Inactivo' }
  ];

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
            {mode === 'create' ? 'Nuevo Tenant' : 'Editar Tenant'}
          </h1>
          <p className={styles.subtitle}>
            {mode === 'create'
              ? 'Completa la información del nuevo tenant'
              : 'Modifica la información del tenant'
            }
          </p>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className={styles.form}>
        {/* Información Principal */}
        <Card
          title="Información Principal"
          subtitle="Datos básicos del tenant"
          className={styles.card}
        >
          <div className={styles.formGrid}>
            <div className={styles.formField}>
              <TextInput
                label="Nombre del tenant"
                value={formData.name}
                onChange={(value) => handleInputChange('name', value)}
                error={errors.name}
                placeholder="Ej: mi-empresa"
                required
                disabled={loading}
                icon={Building2}
              />
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Nombre de la empresa"
                value={formData.companyName}
                onChange={(value) => handleInputChange('companyName', value)}
                error={errors.companyName}
                placeholder="Ej: Mi Empresa S.A. de C.V."
                required
                disabled={loading}
                icon={Building2}
              />
              <p className={styles.helpText}>
                Este nombre se usará para crear los datos iniciales del tenant
              </p>
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Subdominio (opcional)"
                value={formData.subdomain}
                onChange={(value) => handleInputChange('subdomain', value)}
                error={errors.subdomain}
                placeholder="Ej: mi-empresa"
                disabled={loading}
                icon={Globe}
              />
              <p className={styles.helpText}>
                Para el catálogo online. Solo letras minúsculas, números y guiones
              </p>
            </div>

            <div className={styles.formField}>
              <Select
                label="Estado"
                value={formData.status}
                onChange={(value) => handleInputChange('status', value)}
                options={statusOptions}
                disabled={loading}
              />
            </div>
          </div>
        </Card>

        {/* Propietario */}
        <Card
          title="Propietario"
          subtitle="Información del usuario propietario del tenant"
          className={styles.card}
        >
          <div className={styles.formGrid}>
            <div className={styles.formField}>
              <TextInput
                label="Nombre del propietario"
                value={formData.ownerDisplayName}
                onChange={(value) => handleInputChange('ownerDisplayName', value)}
                error={errors.ownerDisplayName}
                placeholder="Ej: Juan Pérez"
                required
                disabled={loading}
                icon={User}
              />
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Correo del propietario"
                value={formData.ownerEmail}
                onChange={(value) => handleInputChange('ownerEmail', value)}
                error={errors.ownerEmail}
                placeholder="Ej: juan@empresa.com"
                required
                disabled={loading}
                icon={User}
                type="email"
              />
              <p className={styles.helpText}>
                Este correo se usará para crear la cuenta del propietario
              </p>
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Teléfono del propietario"
                value={formData.ownerPhone}
                onChange={(value) => handleInputChange('ownerPhone', value)}
                error={errors.ownerPhone}
                placeholder="Ej: +52 55 1234 5678"
                disabled={loading}
                icon={User}
              />
              <p className={styles.helpText}>
                Teléfono de contacto (opcional)
              </p>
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
            {loading ? 'Guardando...' : (mode === 'create' ? 'Crear Tenant' : 'Guardar Cambios')}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default TenantForm;
