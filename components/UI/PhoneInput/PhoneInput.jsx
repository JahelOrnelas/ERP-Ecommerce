'use client';

import { useState, useRef, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';
import styles from './PhoneInput.module.css';

// Códigos de país comunes
const COUNTRY_CODES = [
  { code: '+52', country: 'México', flag: '🇲🇽' },
  { code: '+1', country: 'Estados Unidos / Canadá', flag: '🇺🇸' },
  { code: '+54', country: 'Argentina', flag: '🇦🇷' },
  { code: '+55', country: 'Brasil', flag: '🇧🇷' },
  { code: '+56', country: 'Chile', flag: '🇨🇱' },
  { code: '+57', country: 'Colombia', flag: '🇨🇴' },
  { code: '+51', country: 'Perú', flag: '🇵🇪' },
  { code: '+34', country: 'España', flag: '🇪🇸' },
  { code: '+44', country: 'Reino Unido', flag: '🇬🇧' },
  { code: '+33', country: 'Francia', flag: '🇫🇷' },
  { code: '+49', country: 'Alemania', flag: '🇩🇪' },
  { code: '+39', country: 'Italia', flag: '🇮🇹' },
];

const PhoneInput = ({
  label,
  value = '',
  onChange,
  placeholder,
  required = false,
  error,
  helperText,
  disabled = false,
  defaultCountryCode = '+52',
  icon: Icon,
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [selectedCode, setSelectedCode] = useState(defaultCountryCode);
  const [phoneNumber, setPhoneNumber] = useState('');
  const dropdownRef = useRef(null);
  const inputRef = useRef(null);

  // Formatear número de teléfono con formato bonito (123 456 7890)
  const formatPhoneNumber = (input) => {
    if (!input) return '';

    // Remover todo excepto números
    const cleaned = input.replace(/\D/g, '');

    // Limitar a 10 dígitos (para números mexicanos)
    const digits = cleaned.slice(0, 10);

    // Aplicar formato: XXX XXX XXXX
    if (digits.length === 0) {
      return '';
    } else if (digits.length <= 3) {
      return digits;
    } else if (digits.length <= 6) {
      return `${digits.slice(0, 3)} ${digits.slice(3)}`;
    } else {
      return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
    }
  };

  // Inicializar valores
  useEffect(() => {
    if (value) {
      // Si el valor ya incluye código de país, extraerlo
      const codeMatch = value.match(/^(\+\d{1,3})\s*(.+)$/);
      if (codeMatch) {
        const code = codeMatch[1];
        const number = codeMatch[2];
        const country = COUNTRY_CODES.find(c => c.code === code);
        if (country) {
          setSelectedCode(code);
          // Formatear el número al cargar
          const formatted = formatPhoneNumber(number);
          setPhoneNumber(formatted);
        } else {
          // Si no encuentra el código, usar el default y formatear el número
          const numberOnly = value.replace(/^\+\d{1,3}\s*/, '');
          const formatted = formatPhoneNumber(numberOnly);
          setPhoneNumber(formatted);
        }
      } else {
        // Si no tiene código, asumir que es solo el número y formatearlo
        const formatted = formatPhoneNumber(value);
        setPhoneNumber(formatted);
      }
    } else {
      setPhoneNumber('');
    }
  }, [value]);

  // Cerrar dropdown al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    };

    if (isDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isDropdownOpen]);

  const handlePhoneChange = (e) => {
    const inputValue = e.target.value;
    // Formatear mientras el usuario escribe
    const formatted = formatPhoneNumber(inputValue);
    setPhoneNumber(formatted);

    // Concatenar código y número para el onChange (solo números sin espacios para validación)
    const digitsOnly = formatted.replace(/\D/g, '');
    const fullNumber = digitsOnly ? `${selectedCode} ${formatted}`.trim() : '';
    if (onChange) {
      onChange(fullNumber);
    }
  };

  const handleCodeSelect = (code) => {
    setSelectedCode(code);
    setIsDropdownOpen(false);

    // Actualizar valor completo
    const fullNumber = phoneNumber ? `${code} ${phoneNumber}`.trim() : '';
    if (onChange) {
      onChange(fullNumber);
    }
  };

  const selectedCountry = COUNTRY_CODES.find(c => c.code === selectedCode) || COUNTRY_CODES[0];

  const inputClasses = [
    styles.input,
    isFocused && styles.focused,
    error && styles.error,
    disabled && styles.disabled,
    phoneNumber && styles.filled
  ].filter(Boolean).join(' ');

  const labelClasses = [
    styles.label,
    (isFocused || phoneNumber) && styles.labelFloating,
    error && styles.labelError,
    disabled && styles.labelDisabled
  ].filter(Boolean).join(' ');

  const containerClasses = [
    styles.inputContainer,
    Icon && styles.withIcon,
    error && styles.error
  ].filter(Boolean).join(' ');

  return (
    <div className={styles.container}>
      <div className={containerClasses}>
        {Icon && (
          <div className={styles.iconContainer}>
            <Icon size={18} className={styles.icon} />
          </div>
        )}
        {/* Selector de código de país */}
        <div className={styles.codeSelector} ref={dropdownRef}>
          <button
            type="button"
            className={styles.codeButton}
            onClick={() => !disabled && setIsDropdownOpen(!isDropdownOpen)}
            disabled={disabled}
          >
            <span className={styles.codeFlag}>{selectedCountry.flag}</span>
            <span className={styles.codeText}>{selectedCountry.code}</span>
            <ChevronDown size={14} className={`${styles.chevron} ${isDropdownOpen ? styles.open : ''}`} />
          </button>

          {isDropdownOpen && (
            <div className={styles.dropdown}>
              {COUNTRY_CODES.map((country) => (
                <button
                  key={country.code}
                  type="button"
                  className={`${styles.dropdownItem} ${selectedCode === country.code ? styles.selected : ''}`}
                  onClick={() => handleCodeSelect(country.code)}
                >
                  <span className={styles.itemFlag}>{country.flag}</span>
                  <span className={styles.itemCode}>{country.code}</span>
                  <span className={styles.itemCountry}>{country.country}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Input de número */}
        <input
          ref={inputRef}
          className={inputClasses}
          type="tel"
          value={phoneNumber}
          onChange={handlePhoneChange}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          placeholder={isFocused ? placeholder || '123 456 7890' : ''}
          disabled={disabled}
        />
        <label className={labelClasses}>
          {label} {required && <span className={styles.required}>*</span>}
        </label>
      </div>
      {(error || helperText) && (
        <div className={`${styles.helperText} ${error ? styles.helperError : ''}`}>
          {error || helperText}
        </div>
      )}
    </div>
  );
};

export default PhoneInput;
