'use client';

import React, { useState } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import { useFolioSeries } from '../../../hooks/useFolioSeries';
import styles from './ResetConsecutiveModal.module.css';

const ResetConsecutiveModal = ({ serie, onClose, onSuccess }) => {
  const { resetConsecutive } = useFolioSeries();
  const [newStartNumber, setNewStartNumber] = useState(0);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    const success = await resetConsecutive(serie.id, parseInt(newStartNumber));
    
    setLoading(false);
    
    if (success) {
      onSuccess();
    }
  };

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <h3 className={styles.title}>Reiniciar Consecutivo</h3>
          <button onClick={onClose} className={styles.closeButton}>
            <X size={20} />
          </button>
        </div>

        <div className={styles.content}>
          <div className={styles.warning}>
            <AlertTriangle size={24} className={styles.warningIcon} />
            <div>
              <p className={styles.warningTitle}>¡Atención!</p>
              <p className={styles.warningText}>
                Esta acción reiniciará el contador de folios de la serie <strong>{serie.serie}</strong>.
                Asegúrate de que no existan folios duplicados en tu sistema.
              </p>
            </div>
          </div>

          <div className={styles.currentInfo}>
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Serie:</span>
              <span className={styles.infoValue}>{serie.serie}</span>
            </div>
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Consecutivo Actual:</span>
              <span className={styles.infoValue}>{serie.currentNumber}</span>
            </div>
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Último Folio Generado:</span>
              <span className={styles.infoValue}>{serie.serie}-{serie.currentNumber}</span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className={styles.form}>
            <div className={styles.formGroup}>
              <label htmlFor="newStartNumber" className={styles.label}>
                Nuevo Número Inicial <span className={styles.required}>*</span>
              </label>
              <input
                type="number"
                id="newStartNumber"
                value={newStartNumber}
                onChange={(e) => setNewStartNumber(e.target.value)}
                className={styles.input}
                min="0"
                step="1"
                required
              />
              <small className={styles.hint}>
                El siguiente folio será: <strong>{serie.serie}-{parseInt(newStartNumber) + 1}</strong>
              </small>
            </div>

            <div className={styles.actions}>
              <button 
                type="button" 
                onClick={onClose} 
                className={styles.cancelButton}
                disabled={loading}
              >
                Cancelar
              </button>
              <button 
                type="submit" 
                className={styles.submitButton}
                disabled={loading}
              >
                {loading ? 'Reiniciando...' : 'Reiniciar Consecutivo'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ResetConsecutiveModal;

