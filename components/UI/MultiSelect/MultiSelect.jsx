'use client';

import { useState, useRef, useEffect } from 'react';
import { ChevronDown, X } from 'lucide-react';
import styles from './MultiSelect.module.css';

const MultiSelect = ({
  label,
  value = [],
  onChange,
  options = [],
  placeholder = 'Seleccionar...',
  required = false,
  error,
  helperText,
  disabled = false,
  isLoading = false
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const selectRef = useRef(null);

  // Obtener opciones seleccionadas
  const selectedOptions = options.filter(option =>
    value.includes(option.value)
  );

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (selectRef.current && !selectRef.current.contains(event.target)) {
        setIsOpen(false);
        setIsFocused(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleToggle = () => {
    if (!disabled && !isLoading) {
      setIsOpen(!isOpen);
      setIsFocused(true);
    }
  };

  const handleOptionToggle = (option) => {
    const newValue = value.includes(option.value)
      ? value.filter(v => v !== option.value)
      : [...value, option.value];

    onChange(newValue);
  };

  const handleRemoveOption = (optionValue, e) => {
    e.stopPropagation();
    const newValue = value.filter(v => v !== optionValue);
    onChange(newValue);
  };

  const handleClearAll = (e) => {
    e.stopPropagation();
    onChange([]);
  };

  const containerClasses = [
    styles.container,
    isFocused && styles.focused,
    error && styles.error,
    disabled && styles.disabled
  ].filter(Boolean).join(' ');

  const labelClasses = [
    styles.label,
    (isFocused || value.length > 0) && styles.labelFloating,
    error && styles.labelError,
    disabled && styles.labelDisabled
  ].filter(Boolean).join(' ');

  return (
    <div className={styles.wrapper}>
      <div ref={selectRef} className={containerClasses}>
        <div className={styles.selectButton} onClick={handleToggle}>
          <div className={styles.selectedValues}>
            {isLoading ? (
              <span className={styles.loadingText}>Cargando...</span>
            ) : selectedOptions.length > 0 ? (
              <div className={styles.tags}>
                {selectedOptions.map((option) => (
                  <span key={option.value} className={styles.tag}>
                    {option.label}
                    <button
                      type="button"
                      className={styles.tagRemove}
                      onClick={(e) => handleRemoveOption(option.value, e)}
                      disabled={disabled}
                    >
                      <X size={14} />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <span className={styles.placeholder}>{placeholder}</span>
            )}
          </div>

          <div className={styles.actions}>
            {value.length > 0 && !disabled && (
              <button
                type="button"
                className={styles.clearButton}
                onClick={handleClearAll}
              >
                <X size={16} />
              </button>
            )}
            <ChevronDown
              className={`${styles.chevron} ${isOpen ? styles.chevronOpen : ''}`}
              size={20}
            />
          </div>
        </div>

        <label className={labelClasses}>
          {label} {required && <span className={styles.required}>*</span>}
        </label>

        {isOpen && !isLoading && (
          <div className={styles.dropdown}>
            {options.length === 0 ? (
              <div className={styles.noOptions}>No hay opciones disponibles</div>
            ) : (
              options.map((option) => {
                const isSelected = value.includes(option.value);
                return (
                  <div
                    key={option.value}
                    className={`${styles.option} ${isSelected ? styles.optionSelected : ''}`}
                    onClick={() => handleOptionToggle(option)}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => { }}
                      className={styles.checkbox}
                    />
                    <span className={styles.optionLabel}>{option.label}</span>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {(error || helperText) && (
        <div className={`${styles.helperText} ${error ? styles.helperError : ''}`}>
          {error || helperText}
        </div>
      )}
    </div>
  );
};

export default MultiSelect;

