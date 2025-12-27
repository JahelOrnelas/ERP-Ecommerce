'use client';

import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { useFolioSeries } from '../../../hooks/useFolioSeries';
import TextInput from '../../UI/TextInput/TextInput';
import TextArea from '../../UI/TextArea/TextArea';
import NumberInput from '../../UI/NumberInput/NumberInput';
import Button from '../../UI/Button/Button';
import styles from './FolioSeriesForm.module.css';

const FolioSeriesForm = ({ serie, module, branchId, onClose, onSuccess }) => {
  const { createSerie, updateSerie } = useFolioSeries();
  const isEditing = !!serie;

  const [formData, setFormData] = useState({
    serie: '',
    description: '',
    currentNumber: 0,
    isPreferred: false,
    isActive: true
  });

  useEffect(() => {
    if (serie) {
      setFormData({
        serie: serie.serie,
        description: serie.description || '',
        currentNumber: serie.currentNumber,
        isPreferred: serie.isPreferred,
        isActive: serie.isActive
      });
    }
  }, [serie]);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleCheckboxChange = (field, checked) => {
    setFormData(prev => ({
      ...prev,
      [field]: checked
    }));
  };

  const handleNumberChange = (e) => {
    const value = e.target.value === '' ? 0 : parseInt(e.target.value) || 0;
    setFormData(prev => ({
      ...prev,
      currentNumber: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isEditing) {
      // Actualizar serie existente
      const result = await updateSerie(serie.id, {
        description: formData.description,
        isPreferred: formData.isPreferred,
        isActive: formData.isActive
      });
      if (result) {
        onSuccess();
      }
    } else {
      // Crear nueva serie
      const result = await createSerie({
        branchId,
        module,
        serie: formData.serie.toUpperCase(),
        description: formData.description,
        currentNumber: parseInt(formData.currentNumber) || 0,
        isPreferred: formData.isPreferred,
        isActive: formData.isActive
      });
      if (result) {
        onSuccess();
      }
    }
  };

  const moduleNames = {
    SALES: 'Ventas',
    INVOICES: 'Facturas',
    PURCHASES: 'Compras',
    ORDERS: 'Pedidos'
  };

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <h3 className={styles.title}>
            {isEditing ? 'Editar Serie' : 'Nueva Serie'}
          </h3>
          <button onClick={onClose} className={styles.closeButton}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.moduleInfo}>
            <span className={styles.moduleLabel}>Módulo:</span>
            <span className={styles.moduleName}>{moduleNames[module]}</span>
          </div>

          <div className={styles.formGroup}>
            <TextInput
              label="Serie"
              value={formData.serie}
              onChange={(value) => handleInputChange('serie', value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              placeholder="Ej: A, B, FAC, etc."
              required
              disabled={isEditing}
              maxLength={10}
              helperText="Solo letras y números, sin espacios ni caracteres especiales"
            />
          </div>

          <div className={styles.formGroup}>
            <TextArea
              label="Descripción"
              value={formData.description}
              onChange={(value) => handleInputChange('description', value)}
              placeholder="Descripción opcional de la serie"
              rows={3}
            />
          </div>

          {!isEditing && (
            <div className={styles.formGroup}>
              <NumberInput
                label="Número Inicial"
                value={formData.currentNumber || 0}
                onChange={handleNumberChange}
                min={0}
                step={1}
                allowDecimals={false}
                formatThousands={false}
                helperText="El siguiente folio será este número + 1"
              />
            </div>
          )}

          <div className={styles.checkboxGroup}>
            <label className={styles.checkboxLabel}>
              <input
                type="checkbox"
                name="isPreferred"
                checked={formData.isPreferred}
                onChange={(e) => handleCheckboxChange('isPreferred', e.target.checked)}
                className={styles.checkbox}
              />
              <span>Marcar como serie preferida</span>
            </label>
            <small className={styles.hint}>
              La serie preferida se usará por defecto en este módulo
            </small>
          </div>

          <div className={styles.checkboxGroup}>
            <label className={styles.checkboxLabel}>
              <input
                type="checkbox"
                name="isActive"
                checked={formData.isActive}
                onChange={(e) => handleCheckboxChange('isActive', e.target.checked)}
                className={styles.checkbox}
              />
              <span>Serie activa</span>
            </label>
            <small className={styles.hint}>
              Solo las series activas pueden generar folios
            </small>
          </div>

          <div className={styles.actions}>
            <Button
              type="button"
              onClick={onClose}
              variant="secondary"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="primary"
            >
              {isEditing ? 'Actualizar' : 'Crear Serie'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default FolioSeriesForm;

