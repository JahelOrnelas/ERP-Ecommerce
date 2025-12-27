import React, { useState, useEffect } from 'react';
import { X, Calendar, Save } from 'lucide-react';
import { useGlobalToast } from '../../../contexts/ToastContext';
import styles from './YearForm.module.css';

const YearForm = ({
  onSave,
  onCancel,
  initialData = null,
  mode = 'create',
  brands = [],
  models = []
}) => {
  const { showSuccess, showError } = useGlobalToast();
  
  const [formData, setFormData] = useState({
    value: '',
    brandIds: [],
    modelIds: []
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (initialData) {
      setFormData({
        value: initialData.value || '',
        brandIds: initialData.relatedBrands?.map(b => b.id) || [],
        modelIds: initialData.relatedModels?.map(m => m.id) || []
      });
    }
  }, [initialData]);

  const validateForm = () => {
    const newErrors = {};

    if (!formData.value.trim()) {
      newErrors.value = 'El año es requerido';
    } else if (!/^\d{4}$/.test(formData.value.trim())) {
      newErrors.value = 'El año debe tener exactamente 4 dígitos';
    } else {
      const year = parseInt(formData.value.trim());
      const currentYear = new Date().getFullYear();
      if (year < 1900 || year > currentYear + 10) {
        newErrors.value = `El año debe estar entre 1900 y ${currentYear + 10}`;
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
      await onSave({
        value: formData.value.trim(),
        brandIds: formData.brandIds,
        modelIds: formData.modelIds
      });
      
      // Mostrar toast de éxito
      showSuccess(
        mode === 'create' ? 'Año Creado' : 'Año Actualizado',
        mode === 'create' 
          ? 'El año se ha creado correctamente' 
          : 'Los cambios se han guardado correctamente'
      );
    } catch (error) {
      console.error('Error al guardar año:', error);
      showError('Error al guardar año', error.message || 'Ocurrió un error inesperado');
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

  const handleBrandToggle = (brandId) => {
    setFormData(prev => ({
      ...prev,
      brandIds: prev.brandIds.includes(brandId)
        ? prev.brandIds.filter(id => id !== brandId)
        : [...prev.brandIds, brandId]
    }));
  };

  const handleModelToggle = (modelId) => {
    setFormData(prev => ({
      ...prev,
      modelIds: prev.modelIds.includes(modelId)
        ? prev.modelIds.filter(id => id !== modelId)
        : [...prev.modelIds, modelId]
    }));
  };

  // Filtrar modelos basado en las marcas seleccionadas
  const filteredModels = models.filter(model =>
    formData.brandIds.length === 0 || formData.brandIds.includes(model.brandId)
  );

  return (
    <div className={styles.formContainer}>
      <div className={styles.formHeader}>
        <div className={styles.formTitle}>
          <Calendar size={24} />
          <h2>{mode === 'edit' ? 'Editar Año' : 'Nuevo Año'}</h2>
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
          <label htmlFor="value" className={styles.label}>
            Año *
          </label>
          <input
            type="number"
            id="value"
            name="value"
            value={formData.value}
            onChange={handleChange}
            className={`${styles.input} ${errors.value ? styles.inputError : ''}`}
            placeholder="Ej: 2024"
            min="1900"
            max="2035"
            disabled={loading}
            autoFocus
          />
          {errors.value && (
            <span className={styles.errorMessage}>{errors.value}</span>
          )}
        </div>

        <div className={styles.formGroup}>
          <label className={styles.label}>
            Marcas Relacionadas
          </label>
          <div className={styles.multiSelectContainer}>
            {brands.map(brand => (
              <button
                key={brand.id}
                type="button"
                className={`${styles.multiSelectItem} ${formData.brandIds.includes(brand.id) ? styles.multiSelectItemSelected : ''
                  }`}
                onClick={() => handleBrandToggle(brand.id)}
                disabled={loading}
              >
                {brand.name}
              </button>
            ))}
          </div>
          {brands.length === 0 && (
            <p className={styles.noDataMessage}>
              No hay marcas disponibles. Crea algunas marcas primero.
            </p>
          )}
        </div>

        <div className={styles.formGroup}>
          <label className={styles.label}>
            Modelos Relacionados
            {formData.brandIds.length > 0 && (
              <span className={styles.filterNote}>
                (Mostrando modelos de las marcas seleccionadas)
              </span>
            )}
          </label>
          <div className={styles.multiSelectContainer}>
            {filteredModels.map(model => (
              <button
                key={model.id}
                type="button"
                className={`${styles.multiSelectItem} ${formData.modelIds.includes(model.id) ? styles.multiSelectItemSelected : ''
                  }`}
                onClick={() => handleModelToggle(model.id)}
                disabled={loading}
              >
                {model.name} ({model.brand?.name || 'Sin marca'})
              </button>
            ))}
          </div>
          {formData.brandIds.length === 0 && brands.length > 0 && (
            <p className={styles.noDataMessage}>
              Selecciona marcas para ver sus modelos relacionados.
            </p>
          )}
          {brands.length === 0 && (
            <p className={styles.noDataMessage}>
              No hay modelos disponibles. Crea algunas marcas y modelos primero.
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
                {mode === 'edit' ? 'Actualizar' : 'Crear'} Año
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default YearForm;
