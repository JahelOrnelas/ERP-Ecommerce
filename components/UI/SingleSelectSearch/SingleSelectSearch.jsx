'use client';

import { useState, useRef, useEffect } from 'react';
import { Search, X, ChevronDown, Check } from 'lucide-react';
import styles from './SingleSelectSearch.module.css';

const SingleSelectSearch = ({
  label,
  value,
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
  subLabelKey = 'subLabel',
  badgeKey = null, // Clave para obtener el badge (ej: 'badge', 'level', 'depth')
  badgeFormatter = null, // Función para formatear el badge (opcional)
  showOnlyCodeWhenSelected = false, // Si true, muestra solo el código cuando está seleccionado
  onSearch
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const selectRef = useRef(null);
  const inputRef = useRef(null);
  const shouldMaintainFocusRef = useRef(false);

  // Mantener el focus después de que las opciones se actualicen
  useEffect(() => {
    if (shouldMaintainFocusRef.current && inputRef.current && isFocused) {
      // Usar requestAnimationFrame para asegurar que el DOM esté actualizado
      requestAnimationFrame(() => {
        if (inputRef.current && isFocused && document.activeElement !== inputRef.current) {
          inputRef.current.focus();
          // Mantener el cursor al final del texto
          const length = inputRef.current.value.length;
          inputRef.current.setSelectionRange(length, length);
        }
      });
    }
  }, [options, isFocused]);

  // Obtener opción seleccionada
  const selectedOption = options.find(option =>
    (option.value || option.id) === value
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
        shouldMaintainFocusRef.current = false;
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleFocus = () => {
    if (!disabled && !isLoading) {
      setIsFocused(true);
      setIsOpen(true);
      shouldMaintainFocusRef.current = true;
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  };

  const handleInputChange = (e) => {
    const newSearchTerm = e.target.value;
    setSearchTerm(newSearchTerm);
    setIsOpen(true);
    setIsFocused(true);
    shouldMaintainFocusRef.current = true; // Indicar que debemos mantener el focus

    // Si hay función onSearch, llamarla con el término de búsqueda
    if (onSearch && typeof onSearch === 'function') {
      onSearch(newSearchTerm);
    }
  };

  const handleOptionSelect = (option) => {
    // Asegurar que solo se guarda el valor (clave SAT), no el texto
    const optionValue = option.value || option.id || option.code;
    onChange(optionValue);
    setSearchTerm('');
    setIsOpen(false);
    setIsFocused(false);
    shouldMaintainFocusRef.current = false; // Ya no necesitamos mantener el focus
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange(null);
    setSearchTerm('');
    setIsOpen(false);
    setIsFocused(false);
    shouldMaintainFocusRef.current = false;
  };

  const containerClasses = [
    styles.container,
    isFocused && styles.focused,
    error && styles.error,
    disabled && styles.disabled
  ].filter(Boolean).join(' ');

  const labelClasses = [
    styles.label,
    (isFocused || value) && styles.labelFloating,
    error && styles.labelError,
    disabled && styles.labelDisabled
  ].filter(Boolean).join(' ');

  // Construir texto a mostrar
  // Si showOnlyCodeWhenSelected es true, muestra solo el código (para Clave SAT)
  // Si no, muestra el label normal (para categorías)
  const displayText = selectedOption
    ? showOnlyCodeWhenSelected
      ? (selectedOption.code || selectedOption.value || selectedOption.id || selectedOption.label)
      : (selectedOption[displayKey] || selectedOption.label || selectedOption.name || selectedOption.value || '')
    : '';

  // Función para obtener el badge si está disponible
  const getBadge = (option) => {
    if (!badgeKey) return null;
    const badgeValue = option[badgeKey];
    if (badgeValue === undefined || badgeValue === null) return null;
    if (badgeFormatter && typeof badgeFormatter === 'function') {
      return badgeFormatter(badgeValue, option);
    }
    return badgeValue;
  };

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
            <div className={styles.selectedValue}>
              {isLoading ? (
                <span className={styles.placeholder}>Cargando...</span>
              ) : selectedOption ? (
                <span className={styles.selectedText}>{displayText}</span>
              ) : (
                // No mostrar placeholder cuando no hay focus para evitar solapamiento con label flotante
                null
              )}
            </div>
          )}

          <div className={styles.actions}>
            {value && !disabled && !isFocused && (
              <button
                type="button"
                className={styles.clearButton}
                onClick={handleClear}
              >
                <X size={16} />
              </button>
            )}
            <ChevronDown
              className={`${styles.chevron} ${isOpen ? styles.chevronOpen : ''}`}
              size={18}
            />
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
                const isSelected = value === optionValue;
                return (
                  <div
                    key={optionValue}
                    className={`${styles.option} ${isSelected ? styles.optionSelected : ''}`}
                    onClick={() => handleOptionSelect(option)}
                  >
                    <div className={styles.optionContent}>
                      <div className={styles.optionBadgeContainer}>
                        <span className={styles.optionLabel}>
                          {option[displayKey] || option.label || option.name || ''}
                        </span>
                        {getBadge(option) && (
                          <span className={styles.optionBadge}>
                            {getBadge(option)}
                          </span>
                        )}
                      </div>
                      {(option[subLabelKey] || option.code || option.path) && (
                        <span className={styles.optionSubLabel}>
                          {option[subLabelKey] || option.code || option.path}
                        </span>
                      )}
                    </div>
                    {isSelected && (
                      <div className={styles.checkIcon}>
                        <Check size={16} />
                      </div>
                    )}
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

export default SingleSelectSearch;

