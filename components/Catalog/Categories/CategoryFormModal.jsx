'use client';

import React, { useState, useEffect } from 'react';
import { X, Save } from 'lucide-react';
import Button from '../../UI/Button/Button';
import TextInput from '../../UI/TextInput/TextInput';
import { useGlobalToast } from '../../../contexts/ToastContext';
import styles from './CategoryFormModal.module.css';

const CategoryFormModal = ({
  open = false,
  mode = 'create', // 'create' | 'edit'
  category = null,
  parentId = null,
  onClose = () => { },
  onSubmit = async () => { },
}) => {
  const { showSuccess, showError } = useGlobalToast();
  
  const [formData, setFormData] = useState({ name: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      if (mode === 'edit' && category) {
        setFormData({ name: category.name });
      } else {
        setFormData({ name: '' });
      }
      setError('');
    }
  }, [open, mode, category]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      setError('El nombre es requerido');
      return;
    }

    try {
      setLoading(true);
      setError('');

      const data = { name: formData.name.trim() };
      if (mode === 'create' && parentId) {
        data.parentId = parentId;
      }

      await onSubmit(data);
      
      // Mostrar toast de éxito
      showSuccess(
        mode === 'create' ? 'Categoría Creada' : 'Categoría Actualizada',
        mode === 'create' 
          ? 'La categoría se ha creado correctamente' 
          : 'Los cambios se han guardado correctamente'
      );
      
      onClose();
    } catch (err) {
      setError(err.message || 'Error al guardar categoría');
      showError('Error al guardar categoría', err.message || 'Ocurrió un error inesperado');
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <h2 className={styles.modalTitle}>
            {mode === 'create' ? 'Nueva Categoría' : 'Editar Categoría'}
          </h2>
          <button onClick={onClose} className={styles.closeButton} aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className={styles.modalBody}>
          <TextInput
            label="Nombre de la categoría"
            value={formData.name}
            onChange={(value) => setFormData({ ...formData, name: value })}
            error={error}
            placeholder="Ej: Electrónicos"
            required
            autoFocus
          />

          <div className={styles.modalFooter}>
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" disabled={loading}>
              <Save size={16} />
              {loading ? 'Guardando...' : 'Guardar'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CategoryFormModal;

