'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';
import CreateInvoiceForm from './CreateInvoiceForm';
import styles from './CreateInvoiceModal.module.css';

const CreateInvoiceModal = ({ isOpen, onClose, onSuccess }) => {
  const handleBack = () => {
    if (onClose) {
      onClose();
    }
  };

  const handleSuccess = () => {
    if (onSuccess) {
      onSuccess();
    }
    if (onClose) {
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className={styles.modalOverlay} onClick={handleBack}>
      <div className={styles.modalContentFull} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <h2 className={styles.modalTitle}>Crear Nueva Factura</h2>
          <button className={styles.closeButton} onClick={handleBack}>
            <X size={20} />
          </button>
        </div>

        <div className={styles.modalBodyFull}>
          <CreateInvoiceForm onBack={handleBack} onSuccess={handleSuccess} />
        </div>
      </div>
    </div>
  );
};

export default CreateInvoiceModal;
