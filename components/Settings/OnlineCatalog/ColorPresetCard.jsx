'use client';

import React from 'react';
import { Check } from 'lucide-react';
import styles from './ColorPresetCard.module.css';

const ColorPresetCard = ({ preset, isSelected, onClick }) => {
  return (
    <button
      type="button"
      className={`${styles.card} ${isSelected ? styles.cardSelected : ''}`}
      onClick={onClick}
      aria-label={`Seleccionar preset ${preset.name}`}
    >
      <div className={styles.colorPreview}>
        <div
          className={styles.primaryColor}
          style={{ backgroundColor: preset.primaryColor }}
          aria-label="Color primario"
        />
        <div
          className={styles.secondaryColor}
          style={{ backgroundColor: preset.secondaryColor }}
          aria-label="Color secundario"
        />
      </div>
      <div className={styles.cardContent}>
        <span className={styles.presetName}>{preset.name}</span>
        {isSelected && (
          <div className={styles.checkIcon}>
            <Check size={16} />
          </div>
        )}
      </div>
    </button>
  );
};

export default ColorPresetCard;
