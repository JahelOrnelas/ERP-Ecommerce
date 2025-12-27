import React, { useState, useEffect } from 'react';
import { X, Tag, Save } from 'lucide-react';
import { useGlobalToast } from '../../../contexts/ToastContext';
import styles from './BrandForm.module.css';

const BrandForm = ({
  onSave,
  onCancel,
  initialData = null,
  mode = 'create',
  years = [],
  models = []
}) => {
  const { showSuccess, showError } = useGlobalToast();
  
  const [formData, setFormData] = useState({
    name: '',
    yearIds: []
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (initialData) {
      setFormData({
        name: initialData.name || '',
        yearIds: initialData.relatedYears?.map(y => y.id) || []
      });
    }
  }, [initialData]);

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'El nombre de la marca es requerido';
    } else if (formData.name.trim().length < 2) {
      newErrors.name = 'El nombre debe tener al menos 2 caracteres';
    } else if (formData.name.trim().length > 100) {
      newErrors.name = 'El nombre no puede exceder 100 caracteres';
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
        yearIds: formData.yearIds
      });
      
      // Mostrar toast de éxito
      showSuccess(
        mode === 'create' ? 'Marca Creada' : 'Marca Actualizada',
        mode === 'create' 
          ? 'La marca se ha creado correctamente' 
          : 'Los cambios se han guardado correctamente'
      );
    } catch (error) {
      console.error('Error al guardar marca:', error);
      showError('Error al guardar marca', error.message || 'Ocurrió un error inesperado');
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

  // Filtrar modelos de esta marca (solo en modo edición)
  const brandModels = mode === 'edit' && initialData
    ? models.filter(model => model.brandId === initialData.id)
    : [];

  return (
    <div className={styles.formContainer}>
      <div className={styles.formHeader}>
        <div className={styles.formTitle}>
          <Tag size={24} />
          <h2>{mode === 'edit' ? 'Editar Marca' : 'Nueva Marca'}</h2>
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
            Nombre de la Marca *
          </label>
          <input
            type="text"
            id="name"
            name="name"
            value={formData.name}
            onChange={handleChange}
            className={`${styles.input} ${errors.name ? styles.inputError : ''}`}
            placeholder="Ej: Apple, Samsung, Nike..."
            disabled={loading}
            autoFocus
          />
          {errors.name && (
            <span className={styles.errorMessage}>{errors.name}</span>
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

        {mode === 'edit' && brandModels.length > 0 && (
          <div className={styles.formGroup}>
            <label className={styles.label}>
              Modelos de esta Marca
            </label>
            <div className={styles.modelsPreview}>
              {brandModels.map(model => (
                <div key={model.id} className={styles.modelPreviewItem}>
                  <span className={styles.modelName}>{model.name}</span>
                  <span className={styles.modelYears}>
                    {model.relatedYears?.length > 0
                      ? `(${model.relatedYears.map(y => y.value).join(', ')})`
                      : '(Sin años)'
                    }
                  </span>
                </div>
              ))}
            </div>
            {brandModels.length === 0 && (
              <p className={styles.noDataMessage}>
                Esta marca no tiene modelos asociados.
              </p>
            )}
          </div>
        )}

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
            disabled={loading}
          >
            {loading ? (
              <>
                <div className={styles.spinner}></div>
                Guardando...
              </>
            ) : (
              <>
                <Save size={16} />
                {mode === 'edit' ? 'Actualizar' : 'Crear'} Marca
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default BrandForm;
