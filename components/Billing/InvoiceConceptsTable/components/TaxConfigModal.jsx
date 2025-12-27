'use client';

import React, { useState } from 'react';
import { X, Save, AlertCircle } from 'lucide-react';
import styles from './TaxConfigModal.module.css';

const TaxConfigModal = ({ isOpen, onClose, onSave, row }) => {
  const [ivaRate, setIvaRate] = useState(row?.ivaRate || 0.16);
  const [iepsRate, setIepsRate] = useState(row?.iepsRate || 0);
  const [errors, setErrors] = useState({});

  if (!isOpen) return null;

  const handleSave = () => {
    const newErrors = {};

    const iva = parseFloat(ivaRate) || 0;
    const ieps = parseFloat(iepsRate) || 0;

    if (iva < 0 || iva > 1) {
      newErrors.ivaRate = 'La tasa de IVA debe estar entre 0 y 1 (0% a 100%)';
    }

    if (ieps < 0 || ieps > 1) {
      newErrors.iepsRate = 'La tasa de IEPS debe estar entre 0 y 1 (0% a 100%)';
    }

    if (iva === 0 && ieps === 0) {
      newErrors.ivaRate = 'Debe configurar al menos una tasa de impuesto';
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length === 0) {
      onSave({
        hasTax: true,
        ivaRate: iva,
        iepsRate: ieps
      });
      onClose();
    }
  };

  const handleClose = () => {
    setErrors({});
    setIvaRate(row?.ivaRate || 0.16);
    setIepsRate(row?.iepsRate || 0);
    onClose();
  };

  const cantidad = parseFloat(row?.cantidad) || 0;
  const precio = parseFloat(row?.precio) || 0;
  const subtotal = cantidad * precio;
  const iva = parseFloat(ivaRate) || 0;
  const ieps = parseFloat(iepsRate) || 0;
  const totalImpuestos = subtotal * (iva + ieps);
  const total = subtotal + totalImpuestos;

  return (
    <div className={styles.overlay} onClick={handleClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <div className={styles.headerContent}>
            <AlertCircle className={styles.alertIcon} size={20} />
            <h2 className={styles.title}>Configurar Impuestos</h2>
          </div>
          <button className={styles.closeButton} onClick={handleClose}>
            <X size={20} />
          </button>
        </div>

        <div className={styles.content}>
          <div className={styles.warningBox}>
            <AlertCircle size={16} />
            <span>Este producto no tiene impuestos configurados. Configure las tasas de impuesto que desea aplicar.</span>
          </div>

          <div className={styles.productInfo}>
            <strong>Producto:</strong> {row?.descripcion || 'Sin descripción'}
          </div>

          <div className={styles.form}>
            <div className={styles.formGroup}>
              <label className={styles.label}>
                Tasa de IVA (decimal)
                <span className={styles.required}>*</span>
              </label>
              <input
                type="number"
                className={`${styles.input} ${errors.ivaRate ? styles.inputError : ''}`}
                value={ivaRate}
                onChange={(e) => {
                  setIvaRate(e.target.value);
                  if (errors.ivaRate) {
                    setErrors(prev => ({ ...prev, ivaRate: '' }));
                  }
                }}
                min="0"
                max="1"
                step="0.01"
                placeholder="0.16"
              />
              <span className={styles.helperText}>
                Ejemplo: 0.16 = 16%, 0.08 = 8%
              </span>
              {errors.ivaRate && (
                <span className={styles.errorText}>{errors.ivaRate}</span>
              )}
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label}>
                Tasa de IEPS (decimal)
              </label>
              <input
                type="number"
                className={`${styles.input} ${errors.iepsRate ? styles.inputError : ''}`}
                value={iepsRate}
                onChange={(e) => {
                  setIepsRate(e.target.value);
                  if (errors.iepsRate) {
                    setErrors(prev => ({ ...prev, iepsRate: '' }));
                  }
                }}
                min="0"
                max="1"
                step="0.01"
                placeholder="0.00"
              />
              <span className={styles.helperText}>
                Ejemplo: 0.08 = 8%, dejar en 0 si no aplica
              </span>
              {errors.iepsRate && (
                <span className={styles.errorText}>{errors.iepsRate}</span>
              )}
            </div>
          </div>

          <div className={styles.preview}>
            <div className={styles.previewRow}>
              <span>Subtotal:</span>
              <span>${subtotal.toFixed(2)}</span>
            </div>
            <div className={styles.previewRow}>
              <span>IVA ({(iva * 100).toFixed(0)}%):</span>
              <span>${(subtotal * iva).toFixed(2)}</span>
            </div>
            {ieps > 0 && (
              <div className={styles.previewRow}>
                <span>IEPS ({(ieps * 100).toFixed(0)}%):</span>
                <span>${(subtotal * ieps).toFixed(2)}</span>
              </div>
            )}
            <div className={styles.previewRowTotal}>
              <span>Total:</span>
              <span>${total.toFixed(2)}</span>
            </div>
          </div>
        </div>

        <div className={styles.footer}>
          <button className={styles.cancelButton} onClick={handleClose}>
            Cancelar
          </button>
          <button className={styles.saveButton} onClick={handleSave}>
            <Save size={16} />
            Guardar
          </button>
        </div>
      </div>
    </div>
  );
};

export default TaxConfigModal;
