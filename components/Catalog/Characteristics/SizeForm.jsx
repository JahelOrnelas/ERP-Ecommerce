import React, { useState, useEffect } from 'react';
import { X, Ruler, Save } from 'lucide-react';
import { useGlobalToast } from '../../../contexts/ToastContext';
import styles from './SizeForm.module.css';

const SizeForm = ({
  onSave,
  onCancel,
  initialData = null,
  mode = 'create'
}) => {
  const { showSuccess, showError } = useGlobalToast();
  
  const [formData, setFormData] = useState({
    name: ''
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (initialData) {
      setFormData({
        name: initialData.name || ''
      });
    }
  }, [initialData]);

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'El nombre de la medida es requerido';
    } else if (formData.name.trim().length < 1) {
      newErrors.name = 'El nombre debe tener al menos 1 carácter';
    } else if (formData.name.trim().length > 20) {
      newErrors.name = 'El nombre no puede exceder 20 caracteres';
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
        name: formData.name.trim()
      });
      
      // Mostrar toast de éxito
      showSuccess(
        mode === 'create' ? 'Medida Creada' : 'Medida Actualizada',
        mode === 'create' 
          ? 'La medida se ha creado correctamente' 
          : 'Los cambios se han guardado correctamente'
      );
    } catch (error) {
      console.error('Error al guardar medida:', error);
      showError('Error al guardar medida', error.message || 'Ocurrió un error inesperado');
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

  return (
    <div className={styles.formContainer}>
      <div className={styles.formHeader}>
        <div className={styles.formTitle}>
          <Ruler size={24} />
          <h2>{mode === 'edit' ? 'Editar Medida' : 'Nueva Medida'}</h2>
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
            Nombre/Valor de la Medida *
          </label>
          <input
            type="text"
            id="name"
            name="name"
            value={formData.name}
            onChange={handleChange}
            className={`${styles.input} ${errors.name ? styles.inputError : ''}`}
            placeholder="Ej: S, M, L, XL, 28, 30, 32..."
            disabled={loading}
            autoFocus
          />
          {errors.name && (
            <span className={styles.errorMessage}>{errors.name}</span>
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
                {mode === 'edit' ? 'Actualizar' : 'Crear'} Medida
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default SizeForm;
