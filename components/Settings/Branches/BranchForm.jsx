import React, { useState, useEffect } from 'react';
import { ArrowLeft, Save, X, Building, MapPin, Lock, Star } from 'lucide-react';
import Card from '../../UI/Card/Card';
import TextInput from '../../UI/TextInput/TextInput';
import Button from '../../UI/Button/Button';
import UpgradeModal from '../../UI/UpgradeModal';
import { useGlobalToast } from '../../../contexts/ToastContext';
import styles from './BranchForm.module.css';

const BranchForm = ({ mode = 'create', branchId, branchData, onBack }) => {
  const { showSuccess, showError } = useGlobalToast();
  
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    phone: '',
    email: '',
    contactName: '',
    address: '',
    city: '',
    state: '',
    postalCode: ''
  });

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [upgradeError, setUpgradeError] = useState(null);

  // Cargar datos de la sucursal si estamos editando
  useEffect(() => {
    if (mode === 'edit' && branchData) {
      setFormData({
        name: branchData.name || '',
        code: branchData.code || '',
        phone: branchData.phone || '',
        email: branchData.email || '',
        contactName: branchData.contactName || '',
        address: branchData.address || '',
        city: branchData.city || '',
        state: branchData.state || '',
        postalCode: branchData.postalCode || ''
      });
    }
  }, [mode, branchData]);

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
      newErrors.name = 'El nombre es requerido';
    }

    if (!formData.code.trim()) {
      newErrors.code = 'El código es requerido';
    }

    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'El email no es válido';
    }

    if (formData.phone && !/^[\d\s\-\+\(\)]+$/.test(formData.phone)) {
      newErrors.phone = 'El teléfono no es válido';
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
      const url = mode === 'create' ? '/api/branches' : `/api/branches/${branchId}`;
      const method = mode === 'create' ? 'POST' : 'PUT';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      });

      if (response.status === 403) {
        // Acceso denegado - multi-sucursal no disponible
        let errorMessage = 'La funcionalidad de multi-sucursal no está disponible en tu plan actual';
        try {
          const data = await response.json();
          errorMessage = data.error || errorMessage;
        } catch (e) {
          // Si no hay JSON, usar mensaje por defecto
        }
        setUpgradeError(errorMessage);
        setShowUpgradeModal(true);
        setLoading(false);
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al guardar la sucursal');
      }

      // Disparar evento para actualizar uso del plan
      window.dispatchEvent(new CustomEvent('branchesUpdated'));
      window.dispatchEvent(new CustomEvent('planUsageUpdate'));

      // Mostrar toast de éxito
      showSuccess(
        mode === 'create' ? 'Sucursal Creada' : 'Sucursal Actualizada',
        mode === 'create' 
          ? 'La sucursal se ha creado correctamente' 
          : 'Los cambios se han guardado correctamente'
      );

      // Navegar de vuelta a la lista
      if (onBack) {
        onBack();
      }

    } catch (error) {
      console.error('Error al guardar sucursal:', error);
      showError('Error al guardar sucursal', error.message || 'Ocurrió un error inesperado');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    if (onBack) {
      onBack();
    }
  };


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
            {mode === 'create' ? 'Nueva Sucursal' : 'Editar Sucursal'}
          </h1>
          <p className={styles.subtitle}>
            {mode === 'create'
              ? 'Completa la información de la nueva sucursal'
              : 'Modifica la información de la sucursal'
            }
          </p>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className={styles.form}>
        {/* Información Principal */}
        <Card
          title="Información Principal"
          subtitle="Datos básicos de la sucursal"
          className={styles.card}
        >
          <div className={styles.formGrid}>
            <div className={styles.formField}>
              <TextInput
                label="Nombre de la sucursal"
                value={formData.name}
                onChange={(value) => handleInputChange('name', value)}
                error={errors.name}
                placeholder="Ej: Sucursal Centro"
                required
              />
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Código"
                value={formData.code}
                onChange={(value) => handleInputChange('code', value)}
                error={errors.code}
                placeholder="Ej: CENTRO"
                required
              />
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Teléfono"
                value={formData.phone}
                onChange={(value) => handleInputChange('phone', value)}
                error={errors.phone}
                placeholder="Ej: (555) 123-4567"
              />
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Email"
                value={formData.email}
                onChange={(value) => handleInputChange('email', value)}
                error={errors.email}
                placeholder="Ej: centro@empresa.com"
                type="email"
              />
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Nombre del contacto"
                value={formData.contactName}
                onChange={(value) => handleInputChange('contactName', value)}
                placeholder="Ej: Juan Pérez"
              />
            </div>

          </div>
        </Card>

        {/* Domicilio */}
        <Card
          title="Domicilio"
          subtitle="Dirección de la sucursal"
          className={styles.card}
        >
          <div className={styles.formGrid}>
            <div className={styles.formField}>
              <TextInput
                label="Calle y número"
                value={formData.address}
                onChange={(value) => handleInputChange('address', value)}
                placeholder="Ej: Av. Principal 123"
              />
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Ciudad"
                value={formData.city}
                onChange={(value) => handleInputChange('city', value)}
                placeholder="Ej: Ciudad de México"
              />
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Estado"
                value={formData.state}
                onChange={(value) => handleInputChange('state', value)}
                placeholder="Ej: CDMX"
              />
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Código postal"
                value={formData.postalCode}
                onChange={(value) => handleInputChange('postalCode', value)}
                placeholder="Ej: 12345"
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
            {loading ? 'Guardando...' : (mode === 'create' ? 'Crear Sucursal' : 'Guardar Cambios')}
          </Button>
        </div>
      </form>

      {/* Mostrar error de upgrade si existe */}
      {upgradeError && (
        <div className={styles.upgradeErrorContainer}>
          <div className={styles.upgradeErrorIcon}>
            <Lock size={48} />
          </div>
          <h3 className={styles.upgradeErrorTitle}>Multi-Sucursal No Disponible</h3>
          <p className={styles.upgradeErrorMessage}>{upgradeError}</p>
          <Button
            onClick={() => setShowUpgradeModal(true)}
            variant="primary"
            icon={<Star size={20} />}
          >
            Ver Planes Disponibles
          </Button>
        </div>
      )}

      <UpgradeModal
        isOpen={showUpgradeModal}
        onClose={() => {
          setShowUpgradeModal(false);
          setUpgradeError(null);
        }}
        featureName="Multi-Sucursal"
        message="La funcionalidad de multi-sucursal no está disponible en tu plan actual. Actualiza tu plan para gestionar múltiples sucursales."
      />
    </div>
  );
};

export default BranchForm;
