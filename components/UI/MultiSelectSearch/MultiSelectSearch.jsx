'use client';

import { useState, useRef, useEffect } from 'react';
import { Search, X, Check } from 'lucide-react';
import styles from './MultiSelectSearch.module.css';

const MultiSelectSearch = ({
  label,
  value = [],
  onChange,
  options = [],
  placeholder = 'Buscar y seleccionar...',
  required = false,
  error,
  helperText,
  disabled = false,
  isLoading = false,
  searchKey = 'label',
  displayKey = 'label',
  subLabelKey = 'subLabel'
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const selectRef = useRef(null);
  const inputRef = useRef(null);

  // Obtener opciones seleccionadas
  const selectedOptions = options.filter(option =>
    value.includes(option.value || option.id)
  );

  // Filtrar opciones según búsqueda
  const filteredOptions = options.filter(option => {
    if (!searchTerm.trim()) return true;
    
    const searchValue = searchTerm.toLowerCase();
    const main = (option[searchKey] || option[displayKey] || '').toString().toLowerCase();
    const sub = (option[subLabelKey] || '').toString().toLowerCase();
    const code = (option.code || '').toString().toLowerCase();
    
    return main.includes(searchValue) || sub.includes(searchValue) || code.includes(searchValue);
  });

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (selectRef.current && !selectRef.current.contains(event.target)) {
        setIsOpen(false);
        setIsFocused(false);
        setSearchTerm('');
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleFocus = () => {
    if (!disabled && !isLoading) {
      setIsFocused(true);
      setIsOpen(true);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  };

  const handleInputChange = (e) => {
    setSearchTerm(e.target.value);
    setIsOpen(true);
  };

  const handleOptionToggle = (option) => {
    const optionValue = option.value || option.id;
    const newValue = value.includes(optionValue)
      ? value.filter(v => v !== optionValue)
      : [...value, optionValue];

    onChange(newValue);
    setSearchTerm(''); // Limpiar búsqueda después de seleccionar
  };

  const handleRemoveOption = (optionValue, e) => {
    e.stopPropagation();
    const newValue = value.filter(v => v !== optionValue);
    onChange(newValue);
  };

  const handleClearAll = (e) => {
    e.stopPropagation();
    onChange([]);
    setSearchTerm('');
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
        <div className={styles.selectButton} onClick={handleFocus}>
          {isFocused ? (
            <div className={styles.searchContainer}>
              <Search className={styles.searchIcon} size={18} />
              <input
                ref={inputRef}
                type="text"
                className={styles.searchInput}
                value={searchTerm}
                onChange={handleInputChange}
                placeholder={placeholder}
                disabled={disabled || isLoading}
                onClick={(e) => e.stopPropagation()}
              />
            </div>
          ) : (
            <div className={styles.selectedValues}>
              {isLoading ? (
                <span className={styles.placeholder}>Cargando...</span>
              ) : selectedOptions.length > 0 ? (
                <div className={styles.tags}>
                  {selectedOptions.map((option) => {
                    const optionValue = option.value || option.id;
                    return (
                      <span key={optionValue} className={styles.tag}>
                        {option[displayKey] || option.label}
                        {!disabled && (
                          <button
                            type="button"
                            className={styles.tagRemove}
                            onClick={(e) => handleRemoveOption(optionValue, e)}
                          >
                            <X size={14} />
                          </button>
                        )}
                      </span>
                    );
                  })}
                </div>
              ) : (
                <span className={styles.placeholder}>{placeholder}</span>
              )}
            </div>
          )}

          <div className={styles.actions}>
            {value.length > 0 && !disabled && !isFocused && (
              <button
                type="button"
                className={styles.clearButton}
                onClick={handleClearAll}
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>

        <label className={labelClasses}>
          {label} {required && <span className={styles.required}>*</span>}
        </label>

        {isOpen && !isLoading && (
          <div className={styles.dropdown}>
            {filteredOptions.length === 0 ? (
              <div className={styles.noOptions}>
                {searchTerm ? 'No se encontraron resultados' : 'No hay opciones disponibles'}
              </div>
            ) : (
              filteredOptions.map((option) => {
                const optionValue = option.value || option.id;
                const isSelected = value.includes(optionValue);
                return (
                  <div
                    key={optionValue}
                    className={`${styles.option} ${isSelected ? styles.optionSelected : ''}`}
                    onClick={() => handleOptionToggle(option)}
                  >
                    <div className={styles.optionCheckbox}>
                      {isSelected && <Check size={16} />}
                    </div>
                    <div className={styles.optionContent}>
                      <span className={styles.optionLabel}>
                        {option[displayKey] || option.label}
                      </span>
                      {(option[subLabelKey] || option.code) && (
                        <span className={styles.optionSubLabel}>
                          {option[subLabelKey] || option.code}
                        </span>
                      )}
                    </div>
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

export default MultiSelectSearch;

