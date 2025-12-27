'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import styles from './UsoCFDISelect.module.css';
import textInputStyles from '../../UI/TextInput/TextInput.module.css';
import usoCFDIData from '../../../lib/billing/json/c_UsoCFDI.json';

const UsoCFDISelect = ({ value, onChange, error, helperText, required = false, disabled = false, tipoPersona = 'moral' }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const containerRef = useRef(null);

  // Filtrar usos de CFDI según el tipo de persona
  const usos = useMemo(() => {
    return usoCFDIData.filter(u => {
      if (tipoPersona === 'fisica') {
        return u.aplicaParaTipoPersonaFisica === 'Sí';
      } else {
        return u.aplicaParaTipoPersonaMoral === 'Sí';
      }
    });
  }, [tipoPersona]);

  const filteredUsos = useMemo(() => {
    if (!searchTerm) {
      return usos;
    }
    const term = searchTerm.toLowerCase();
    return usos.filter(u => {
      return u.id.toLowerCase().includes(term) || u.descripcion.toLowerCase().includes(term);
    });
  }, [searchTerm, usos]);

  const selectedUso = usos.find(u => u.id === value);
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
            {selectedUso ? `${selectedUso.id} - ${selectedUso.descripcion}` : ''}
          </span>
          <span className={styles.arrow}>{isOpen ? '▲' : '▼'}</span>
        </button>
        <label className={labelClasses}>
          Uso CFDI {required && <span className={textInputStyles.required}>*</span>}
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
                {filteredUsos.length === 0 ? (
                  <div className={styles.noResults}>No se encontraron usos de CFDI</div>
                ) : (
                  filteredUsos.map((uso) => (
                    <button
                      key={uso.id}
                      type="button"
                      className={`${styles.option} ${value === uso.id ? styles.selected : ''}`}
                      onClick={() => handleSelect(uso.id)}
                    >
                      <span className={styles.optionClave}>{uso.id}</span>
                      <span className={styles.optionDescripcion}>{uso.descripcion}</span>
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

export default UsoCFDISelect;
