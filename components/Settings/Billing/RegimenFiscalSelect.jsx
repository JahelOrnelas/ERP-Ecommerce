'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import styles from './RegimenFiscalSelect.module.css';
import textInputStyles from '../../UI/TextInput/TextInput.module.css';
import regimenFiscalData from '../../../lib/billing/json/c_RegimenFiscal.json';

const RegimenFiscalSelect = ({ value, onChange, error, helperText, required = false, disabled = false, tipoPersona = 'moral' }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const containerRef = useRef(null);

  // Filtrar regímenes fiscales según el tipo de persona
  const regimenes = useMemo(() => {
    return regimenFiscalData.filter(r => {
      if (tipoPersona === 'fisica') {
        return r.fisica === 'Sí';
      } else {
        return r.moral === 'Sí';
      }
    });
  }, [tipoPersona]);

  const filteredRegimenes = useMemo(() => {
    if (!searchTerm) {
      return regimenes;
    }
    const term = searchTerm.toLowerCase();
    return regimenes.filter(r => {
      return r.id.includes(term) || r.descripcion.toLowerCase().includes(term);
    });
  }, [searchTerm, regimenes]);

  const selectedRegimen = regimenes.find(r => r.id === value);
  const hasValue = !!value;

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
        setIsFocused(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handleSelect = (id) => {
    if (onChange) {
      onChange(id);
    }
    setIsOpen(false);
    setIsFocused(false);
    setSearchTerm('');
  };

  const handleButtonClick = () => {
    if (!disabled) {
      setIsOpen(!isOpen);
      setIsFocused(true);
    }
  };

  const buttonClasses = [
    textInputStyles.input,
    isFocused && textInputStyles.focused,
    error && textInputStyles.error,
    disabled && textInputStyles.disabled,
    hasValue && textInputStyles.filled
  ].filter(Boolean).join(' ');

  const labelClasses = [
    textInputStyles.label,
    (isFocused || hasValue) && textInputStyles.labelFloating,
    error && textInputStyles.labelError,
    disabled && textInputStyles.labelDisabled
  ].filter(Boolean).join(' ');

  return (
    <div className={textInputStyles.container}>
      <div className={textInputStyles.inputContainer} ref={containerRef}>
        <button
          type="button"
          className={`${buttonClasses} ${styles.selectButton}`}
          onClick={handleButtonClick}
          onFocus={() => setIsFocused(true)}
          onBlur={() => !isOpen && setIsFocused(false)}
          disabled={disabled}
        >
          <span className={styles.buttonContent}>
            {selectedRegimen ? `${selectedRegimen.id} - ${selectedRegimen.descripcion}` : ''}
          </span>
          <span className={styles.arrow}>{isOpen ? '▲' : '▼'}</span>
        </button>
        <label className={labelClasses}>
          Régimen Fiscal {required && <span className={textInputStyles.required}>*</span>}
        </label>

        {isOpen && (
          <>
            <div className={styles.overlay} onClick={() => { setIsOpen(false); setIsFocused(false); }} />
            <div className={styles.dropdown}>
              <div className={styles.searchContainer}>
                <input
                  type="text"
                  className={styles.searchInput}
                  placeholder="Buscar por clave o descripción..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  autoFocus
                />
              </div>
              <div className={styles.optionsList}>
                {filteredRegimenes.length === 0 ? (
                  <div className={styles.noResults}>No se encontraron regímenes fiscales</div>
                ) : (
                  filteredRegimenes.map((regimen) => (
                    <button
                      key={regimen.id}
                      type="button"
                      className={`${styles.option} ${value === regimen.id ? styles.selected : ''}`}
                      onClick={() => handleSelect(regimen.id)}
                    >
                      <span className={styles.optionClave}>{regimen.id}</span>
                      <span className={styles.optionDescripcion}>{regimen.descripcion}</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </>
        )}
      </div>
      {(error || helperText) && (
        <div className={`${textInputStyles.helperText} ${error ? textInputStyles.helperError : ''}`}>
          {error || helperText}
        </div>
      )}
    </div>
  );
};

export default RegimenFiscalSelect;
