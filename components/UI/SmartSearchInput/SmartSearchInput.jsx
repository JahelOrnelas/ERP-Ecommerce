import { useState, useRef, useEffect, forwardRef } from 'react';
import { Search, X } from 'lucide-react';
// import { useCache } from '../../../contexts/CacheContext'; // Temporalmente comentado
// import { useClientesSimilaritySearch, useVendedoresSimilaritySearch } from '../../../hooks/useSimilaritySearch'; // Temporalmente comentado
import styles from './SmartSearchInput.module.css';

/**
 * Componente de búsqueda inteligente con similitud
 * Usa Fuse.js para búsqueda fuzzy
 * 
 * @param {Object} props
 * @param {string} props.type - Tipo de búsqueda: 'cliente' | 'vendedor'
 * @param {string} props.label - Etiqueta del campo
 * @param {string} props.value - Valor actual
 * @param {function} props.onChange - Función para manejar cambios
 * @param {function} props.onSelect - Función para manejar selección
 * @param {string} props.placeholder - Placeholder del input
 * @param {boolean} props.required - Si el campo es requerido
 * @param {string} props.error - Mensaje de error
 * @param {string} props.helperText - Texto de ayuda
 * @param {boolean} props.disabled - Si el campo está deshabilitado
 * @param {function} props.onClearSelection - Función para limpiar selección
 * @param {function} props.onEnter - Función para manejar Enter
 */
const SmartSearchInput = forwardRef(({
  type = 'cliente', // 'cliente' | 'vendedor'
  label,
  value,
  onChange,
  onSelect,
  placeholder = 'Buscar...',
  required = false,
  error,
  helperText,
  disabled = false,
  onClearSelection,
  onEnter,
  filterArchived = true // Filtrar archivados por defecto
}, ref) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const searchRef = useRef(null);

  // Obtener datos del caché
  const { clientes, vendedores, isLoadingCache } = useCache();

  // Seleccionar datos según el tipo
  const data = type === 'cliente' ? clientes : vendedores;

  // Filtrar archivados si es necesario
  const filteredData = filterArchived
    ? data.filter(item => item.estatus !== 'inactivo')
    : data;

  // Usar búsqueda inteligente según el tipo
  const clienteSearch = useClientesSimilaritySearch(filteredData);
  const vendedorSearch = useVendedoresSimilaritySearch(filteredData);

  const { search: searchFunction } = type === 'cliente'
    ? clienteSearch
    : vendedorSearch;

  // Realizar búsqueda
  const filteredOptions = searchTerm.trim()
    ? searchFunction(searchTerm)
    : filteredData.slice(0, 10); // Mostrar solo 10 primeros si no hay búsqueda

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setTimeout(() => {
          setIsOpen(false);
          setIsFocused(false);
        }, 100);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleInputChange = (e) => {
    const newValue = e.target.value;
    setSearchTerm(newValue);
    onChange(newValue);
    setIsOpen(true);
  };

  const handleFocus = () => {
    setIsFocused(true);
    setIsOpen(true);
  };

  const handleBlur = () => {
    setTimeout(() => {
      setIsFocused(false);
      setIsOpen(false);
    }, 150);
  };

  const handleOptionSelect = (option) => {
    setSearchTerm('');
    if (onSelect) {
      onSelect(option);
    } else {
      onChange(obtenerNombreCompleto(option));
    }
    setIsOpen(false);
    setIsFocused(false);
  };

  const handleClear = () => {
    setSearchTerm('');
    onChange('');
    setIsOpen(false);
    if (onClearSelection) onClearSelection();
  };

  // Helper para obtener nombre completo
  const obtenerNombreCompleto = (item) => {
    if (!item) return '';

    // Si es empresa, usar datos fiscales
    const datosFiscales = item.pa_cuenta_fiscals?.[0];
    if (datosFiscales && (datosFiscales.empresa || datosFiscales.razonsocial)) {
      return datosFiscales.empresa || datosFiscales.razonsocial;
    }

    // Si es individual, usar perfil o nombre básico
    return [
      item.nombre,
      item.mi_perfil?.apellido_paterno,
      item.mi_perfil?.apellido_materno
    ].filter(Boolean).join(' ');
  };

  // Helper para obtener información secundaria
  const obtenerInfoSecundaria = (item) => {
    const info = [];
    if (item.telefono) info.push(`📞 ${item.telefono}`);
    if (item.correo) info.push(`📧 ${item.correo}`);
    return info.join(' • ');
  };

  const inputClasses = [
    styles.input,
    isFocused && styles.focused,
    error && styles.error,
    disabled && styles.disabled,
    (value || searchTerm) && styles.filled
  ].filter(Boolean).join(' ');

  const labelClasses = [
    styles.label,
    (isFocused || value || searchTerm) && styles.labelFloating,
    error && styles.labelError,
    disabled && styles.labelDisabled
  ].filter(Boolean).join(' ');

  return (
    <div className={styles.wrapper}>
      <div ref={searchRef} className={styles.container}>
        <div className={styles.inputContainer}>
          <Search className={styles.searchIcon} size={20} />
          <input
            ref={ref}
            className={inputClasses}
            type="text"
            value={searchTerm || value}
            onChange={handleInputChange}
            onFocus={handleFocus}
            onBlur={handleBlur}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && onEnter) {
                e.preventDefault();
                onEnter(searchTerm || value || '');
              }
            }}
            placeholder={isFocused ? placeholder : ''}
            disabled={disabled || isLoadingCache}
          />
          {(value || searchTerm) && (
            <button
              className={styles.clearButton}
              onClick={handleClear}
              type="button"
            >
              <X size={16} />
            </button>
          )}
          <label className={labelClasses}>
            {label} {required && <span className={styles.required}>*</span>}
            {isLoadingCache && <span className={styles.loading}> (Cargando...)</span>}
          </label>
        </div>

        {isOpen && filteredOptions.length > 0 && (
          <div className={styles.dropdown}>
            {filteredOptions.map((option, index) => (
              <div
                key={option.id ?? option.id_temporal ?? index}
                className={styles.option}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleOptionSelect(option);
                }}
              >
                <div className={styles.optionMain}>
                  {obtenerNombreCompleto(option)}
                </div>
                {obtenerInfoSecundaria(option) && (
                  <div className={styles.optionSecondary}>
                    {obtenerInfoSecundaria(option)}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {isOpen && searchTerm && filteredOptions.length === 0 && (
          <div className={styles.dropdown}>
            <div className={styles.noResults}>
              No se encontraron resultados para "{searchTerm}"
            </div>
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
});

SmartSearchInput.displayName = 'SmartSearchInput';

export default SmartSearchInput;

