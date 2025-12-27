import { useState, useRef, useEffect, forwardRef } from 'react';
import { Search, X } from 'lucide-react';
// import { useCache } from '../../../contexts/CacheContext'; // Temporalmente comentado
// import { useClientesSimilaritySearch, useVendedoresSimilaritySearch } from '../../../hooks/useSimilaritySearch'; // Temporalmente comentado
import styles from './SmartSearchInput.module.css';

/**
 * Componente de búsqueda inteligente específico para formularios de remisiones
 * Usa el caché global y Fuse.js para búsquedas inteligentes
 */
const SmartSearchInputRemision = forwardRef(({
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
  searchKey = 'label',
  displayKey = 'label',
  subLabelKey = 'subLabel'
}, ref) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const searchRef = useRef(null);

  // Obtener datos del caché
  const { clientes, vendedores, isLoadingCache } = useCache();

  // Seleccionar datos según el tipo
  const data = type === 'cliente' ? clientes : vendedores;

  // Filtrar solo activos
  const filteredData = data.filter(item => item.estatus !== 'inactivo');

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

  // Helper para obtener nombre completo del cliente
  const obtenerNombreCliente = (cliente) => {
    if (!cliente) return '';

    // Si es empresa, usar datos fiscales
    const datosFiscales = cliente.pa_cuenta_fiscals?.[0];
    if (datosFiscales && (datosFiscales.empresa || datosFiscales.razonsocial)) {
      return datosFiscales.empresa || datosFiscales.razonsocial;
    }

    // Si es individual, usar perfil o nombre básico
    return [
      cliente.nombre,
      cliente.mi_perfil?.apellido_paterno,
      cliente.mi_perfil?.apellido_materno
    ].filter(Boolean).join(' ');
  };

  // Helper para obtener información de contacto del cliente
  const obtenerInfoContactoCliente = (cliente) => {
    const info = [];
    if (cliente.telefono) info.push(`📞 ${cliente.telefono}`);
    if (cliente.correo) info.push(`📧 ${cliente.correo}`);
    return info.join(' • ');
  };

  // Helper para obtener nombre completo del vendedor
  const obtenerNombreVendedor = (vendedor) => {
    if (!vendedor) return '';

    return [
      vendedor.nombre,
      vendedor.mi_perfil?.apellido_paterno,
      vendedor.mi_perfil?.apellido_materno
    ].filter(Boolean).join(' ');
  };

  // Helper para obtener información de contacto del vendedor
  const obtenerInfoContactoVendedor = (vendedor) => {
    const info = [];
    if (vendedor.telefono) info.push(`📞 ${vendedor.telefono}`);
    if (vendedor.correo) info.push(`📧 ${vendedor.correo}`);
    if (vendedor.mi_perfil?.apodo) info.push(`🚛 ${vendedor.mi_perfil.apodo}`);
    return info.join(' • ');
  };

  // Transformar datos para compatibilidad con SearchInput
  const options = filteredOptions.map(item => {
    if (type === 'cliente') {
      return {
        id: item.id,
        label: obtenerNombreCliente(item),
        subLabel: obtenerInfoContactoCliente(item),
        nombre: obtenerNombreCliente(item),
        telefono: item.telefono,
        correo: item.correo,
        cliente: item // Objeto completo del cliente
      };
    } else {
      return {
        id: item.id,
        label: obtenerNombreVendedor(item),
        subLabel: obtenerInfoContactoVendedor(item),
        nombre: obtenerNombreVendedor(item),
        telefono: item.telefono,
        correo: item.correo,
        ruta: item.mi_perfil?.apodo || 'Sin ruta',
        vendedor: item // Objeto completo del vendedor
      };
    }
  });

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
      onChange(option[displayKey]);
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

        {isOpen && options.length > 0 && (
          <div className={styles.dropdown}>
            {options.map((option, index) => (
              <div
                key={option.id ?? index}
                className={styles.option}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleOptionSelect(option);
                }}
              >
                <div className={styles.optionMain}>
                  {option[displayKey]}
                </div>
                {option[subLabelKey] && (
                  <div className={styles.optionSecondary}>
                    {option[subLabelKey]}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {isOpen && searchTerm && options.length === 0 && (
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

SmartSearchInputRemision.displayName = 'SmartSearchInputRemision';

export default SmartSearchInputRemision;
