'use client';

import React, { useState } from 'react';
import { Info, AlertCircle, CheckCircle } from 'lucide-react';
import styles from './FieldWithTooltip.module.css';

const FieldWithTooltip = ({
  label,
  children,
  tooltip,
  error,
  warning,
  success,
  required = false,
  optional = false,
  characterCount,
  maxCharacters,
  helpText,
  showExample = false,
  exampleText,
}) => {
  const [showTooltip, setShowTooltip] = useState(false);

  const hasValidation = error || warning || success;

  return (
    <div className={styles.fieldContainer}>
      {/* Label con tooltip - solo mostrar si hay label */}
      {label && (
        <div className={styles.labelRow}>
          <label className={styles.label}>
            {label}
            {required && <span className={styles.required}>*</span>}
            {optional && <span className={styles.optional}>(opcional)</span>}
          </label>

          {tooltip && (
            <div
              className={styles.tooltipTrigger}
              onMouseEnter={() => setShowTooltip(true)}
              onMouseLeave={() => setShowTooltip(false)}
              onClick={() => setShowTooltip(!showTooltip)}
            >
              <Info size={16} className={styles.infoIcon} />
              {showTooltip && (
                <div className={styles.tooltipContent}>
                  <div className={styles.tooltipArrow} />
                  <div className={styles.tooltipText}>
                    {typeof tooltip === 'string' ? (
                      <p>{tooltip}</p>
                    ) : (
                      tooltip
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Campo del formulario */}
      <div className={`${styles.fieldWrapper} ${hasValidation ? styles.hasValidation : ''}`}>
        {children}
      </div>

      {/* Contador de caracteres */}
      {characterCount !== undefined && maxCharacters && (
        <div className={styles.characterCount}>
          <span className={characterCount > maxCharacters ? styles.countError : styles.countNormal}>
            {characterCount} / {maxCharacters}
          </span>
          {characterCount > maxCharacters && (
            <span className={styles.countWarning}>Excede el límite recomendado</span>
          )}
        </div>
      )}

      {/* Mensajes de validación */}
      {error && (
        <div className={styles.validationMessage} data-type="error">
          <AlertCircle size={14} />
          <span>{error}</span>
        </div>
      )}

      {warning && !error && (
        <div className={styles.validationMessage} data-type="warning">
          <AlertCircle size={14} />
          <span>{warning}</span>
        </div>
      )}

      {success && !error && !warning && (
        <div className={styles.validationMessage} data-type="success">
          <CheckCircle size={14} />
          <span>{success}</span>
        </div>
      )}

      {/* Texto de ayuda */}
      {helpText && !hasValidation && (
        <div className={styles.helpText}>
          {helpText}
        </div>
      )}

      {/* Ejemplo */}
      {showExample && exampleText && (
        <div className={styles.exampleText}>
          <strong>Ejemplo:</strong> {exampleText}
        </div>
      )}
    </div>
  );
};

export default FieldWithTooltip;
