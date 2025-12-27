import React, { useState, useEffect } from 'react';
import { ArrowLeft, Save, X } from 'lucide-react';
import Card from '../../UI/Card/Card';
import TextInput from '../../UI/TextInput/TextInput';
import Button from '../../UI/Button/Button';
import { useGlobalToast } from '../../../contexts/ToastContext';
import styles from './PriceListForm.module.css';

const PriceListForm = ({ mode = 'create', priceListId, priceListData, onBack }) => {
  const { showSuccess, showError } = useGlobalToast();
  
  const [formData, setFormData] = useState({
    name: '',
    isActive: true,
  });

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  // Cargar datos de la lista de precios si estamos editando
  useEffect(() => {
    if (mode === 'edit' && priceListData) {
      setFormData({
        name: priceListData.name || '',
        isActive: priceListData.isActive ?? true,
      });
    }
  }, [mode, priceListData]);

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));

    // Limpiar error del campo
    if (errors[field]) {
      setErrors((prev) => ({
        ...prev,
        [field]: null,
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'El nombre es requerido';
    } else if (formData.name.trim().length < 2) {
      newErrors.name = 'El nombre debe tener al menos 2 caracteres';
    } else if (formData.name.trim().length > 50) {
      newErrors.name = 'El nombre no puede tener más de 50 caracteres';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);

      const payload = {
        name: formData.name.trim(),
        isActive: formData.isActive,
      };

      const url = mode === 'create' ? '/api/price-lists' : `/api/price-lists/${priceListId}`;
      const method = mode === 'create' ? 'POST' : 'PUT';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al guardar lista de precios');
      }

      // Mostrar toast de éxito
      showSuccess(
        mode === 'create' ? 'Lista de Precios Creada' : 'Lista de Precios Actualizada',
        mode === 'create' 
          ? 'La lista de precios se ha creado correctamente' 
          : 'Los cambios se han guardado correctamente'
      );

      // Volver a la lista
      if (onBack) {
        onBack();
      }
    } catch (error) {
      console.error('Error al guardar lista de precios:', error);
      showError('Error al guardar', error.message || 'Ocurrió un error inesperado');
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
        <button onClick={handleCancel} className={styles.backButton} title="Volver a la lista">
          <ArrowLeft size={20} />
        </button>
        <div className={styles.titleSection}>
          <h1 className={styles.title}>
            {mode === 'create' ? 'Nueva Lista de Precios' : 'Editar Lista de Precios'}
          </h1>
          <p className={styles.subtitle}>
            {mode === 'create'
              ? 'Crea una nueva lista de precios para tus productos'
              : 'Modifica la información de la lista de precios'}
          </p>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className={styles.form}>
        {/* Información Básica */}
        <Card title="Información Básica" className={styles.card}>
          <div className={styles.formGrid}>
            <div className={styles.formFieldFull}>
              <TextInput
                label="Nombre de la Lista de Precios"
                value={formData.name}
                onChange={(value) => handleInputChange('name', value)}
                error={errors.name}
                placeholder="Ej: Precio Mayorista, Precio Distribuidor"
                required
                maxLength={50}
              />
            </div>

            <div className={styles.formFieldFull}>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={formData.isActive}
                  onChange={(e) => handleInputChange('isActive', e.target.checked)}
                />
                <span className={styles.checkboxText}>
                  Lista de precios activa
                </span>
                <span className={styles.checkboxDescription}>
                  Las listas de precios inactivas no estarán disponibles para asignar a productos
                </span>
              </label>
            </div>
          </div>
        </Card>

        {/* Información Adicional */}
        <Card title="Información Adicional" className={styles.card}>
          <div className={styles.infoGrid}>
            <div className={styles.infoItem}>
              <h4>¿Qué es una lista de precios?</h4>
              <p>
                Una lista de precios te permite definir diferentes precios para el mismo producto,
                por ejemplo: precio al público, precio mayorista, precio distribuidor, etc.
              </p>
            </div>
            <div className={styles.infoItem}>
              <h4>Lista por defecto</h4>
              <p>
                Cada tenant tiene una lista de precios por defecto llamada "Precio Público" que
                no puede ser eliminada y siempre debe tener un precio asignado para cada producto.
              </p>
            </div>
          </div>
        </Card>

        {/* Actions */}
        <div className={styles.actions}>
          <Button type="button" variant="outline" onClick={handleCancel} disabled={loading}>
            <X size={16} />
            Cancelar
          </Button>

          <Button type="submit" variant="primary" disabled={loading}>
            <Save size={16} />
            {loading ? 'Guardando...' : mode === 'create' ? 'Crear Lista de Precios' : 'Guardar Cambios'}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default PriceListForm;
