import React, { useState, useEffect } from 'react';
import { X, Box, Save } from 'lucide-react';
import { useGlobalToast } from '../../../contexts/ToastContext';
import styles from './ModelForm.module.css';

const ModelForm = ({
  onSave,
  onCancel,
  initialData = null,
  mode = 'create',
  brands = [],
  years = []
}) => {
  const { showSuccess, showError } = useGlobalToast();
  
  const [formData, setFormData] = useState({
    name: '',
    brandId: '',
    yearIds: []
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (initialData) {
      setFormData({
        name: initialData.name || '',
        brandId: initialData.brandId || initialData.brand?.id || '',
        yearIds: initialData.relatedYears?.map(y => y.id) || []
      });
    }
  }, [initialData]);

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'El nombre del modelo es requerido';
    } else if (formData.name.trim().length < 2) {
      newErrors.name = 'El nombre debe tener al menos 2 caracteres';
    } else if (formData.name.trim().length > 100) {
      newErrors.name = 'El nombre no puede exceder 100 caracteres';
    }

    if (!formData.brandId) {
      newErrors.brandId = 'La marca es requerida';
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
      await onSave({
        name: formData.name.trim(),
        brandId: formData.brandId,
        yearIds: formData.yearIds
      });
      
      // Mostrar toast de éxito
      showSuccess(
        mode === 'create' ? 'Modelo Creado' : 'Modelo Actualizado',
        mode === 'create' 
          ? 'El modelo se ha creado correctamente' 
          : 'Los cambios se han guardado correctamente'
      );
    } catch (error) {
      console.error('Error al guardar modelo:', error);
      showError('Error al guardar modelo', error.message || 'Ocurrió un error inesperado');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));

    // Limpiar error del campo cuando el usuario empiece a escribir
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const handleYearToggle = (yearId) => {
    setFormData(prev => ({
      ...prev,
      yearIds: prev.yearIds.includes(yearId)
        ? prev.yearIds.filter(id => id !== yearId)
        : [...prev.yearIds, yearId]
    }));
  };

  return (
    <div className={styles.formContainer}>
      <div className={styles.formHeader}>
        <div className={styles.formTitle}>
          <Box size={24} />
          <h2>{mode === 'edit' ? 'Editar Modelo' : 'Nuevo Modelo'}</h2>
        </div>
        <button
          type="button"
          className={styles.closeButton}
          onClick={onCancel}
          disabled={loading}
        >
          <X size={20} />
        </button>
      </div>

      <form onSubmit={handleSubmit} className={styles.form}>
        <div className={styles.formGroup}>
          <label htmlFor="name" className={styles.label}>
            Nombre del Modelo *
          </label>
          <input
            type="text"
            id="name"
            name="name"
            value={formData.name}
            onChange={handleChange}
            className={`${styles.input} ${errors.name ? styles.inputError : ''}`}
            placeholder="Ej: iPhone 14, Galaxy S23..."
            disabled={loading}
            autoFocus
          />
          {errors.name && (
            <span className={styles.errorMessage}>{errors.name}</span>
          )}
        </div>

        <div className={styles.formGroup}>
          <label htmlFor="brandId" className={styles.label}>
            Marca *
          </label>
          <select
            id="brandId"
            name="brandId"
            value={formData.brandId}
            onChange={handleChange}
            className={`${styles.select} ${errors.brandId ? styles.inputError : ''}`}
            disabled={loading}
          >
            <option value="">Seleccionar marca...</option>
            {brands.map(brand => (
              <option key={brand.id} value={brand.id}>
                {brand.name}
              </option>
            ))}
          </select>
          {errors.brandId && (
            <span className={styles.errorMessage}>{errors.brandId}</span>
          )}
          {brands.length === 0 && (
            <p className={styles.noDataMessage}>
              No hay marcas disponibles. Crea algunas marcas primero.
            </p>
          )}
        </div>

        <div className={styles.formGroup}>
          <label className={styles.label}>
            Años Relacionados
          </label>
          <div className={styles.multiSelectContainer}>
            {years.map(year => (
              <button
                key={year.id}
                type="button"
                className={`${styles.multiSelectItem} ${formData.yearIds.includes(year.id) ? styles.multiSelectItemSelected : ''
                  }`}
                onClick={() => handleYearToggle(year.id)}
                disabled={loading}
              >
                {year.value}
              </button>
            ))}
          </div>
          {years.length === 0 && (
            <p className={styles.noDataMessage}>
              No hay años disponibles. Crea algunos años primero.
            </p>
          )}
        </div>

        <div className={styles.formActions}>
          <button
            type="button"
            onClick={onCancel}
            className={styles.cancelButton}
            disabled={loading}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className={styles.saveButton}
            disabled={loading || brands.length === 0}
          >
            {loading ? (
              <>
                <div className={styles.spinner}></div>
                Guardando...
              </>
            ) : (
              <>
                <Save size={16} />
                {mode === 'edit' ? 'Actualizar' : 'Crear'} Modelo
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default ModelForm;
