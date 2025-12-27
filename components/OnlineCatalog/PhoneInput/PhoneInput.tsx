'use client';

import React, { useState, useRef, useEffect } from 'react';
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
];

interface PhoneInputProps {
  label?: string;
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  error?: string;
  helperText?: string;
  disabled?: boolean;
  defaultCountryCode?: string;
  id?: string;
  name?: string;
}

export default function PhoneInput({
  label,
  value = '',
  onChange,
  placeholder = '123 456 7890',
  required = false,
  error,
  helperText,
  disabled = false,
  defaultCountryCode = '+52',
  id,
  name,
}: PhoneInputProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [selectedCode, setSelectedCode] = useState(defaultCountryCode);
  const [phoneNumber, setPhoneNumber] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Formatear número de teléfono con formato bonito (123 456 7890)
  const formatPhoneNumber = (input: string) => {
    if (!input) return '';

    // Remover todo excepto números
    const cleaned = input.replace(/\D/g, '');

    // Limitar a 10 dígitos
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
          const formatted = formatPhoneNumber(number);
          setPhoneNumber(formatted);
        } else {
          const numberOnly = value.replace(/^\+\d{1,3}\s*/, '');
          const formatted = formatPhoneNumber(numberOnly);
          setPhoneNumber(formatted);
        }
      } else {
        const formatted = formatPhoneNumber(value);
        setPhoneNumber(formatted);
      }
    } else {
      setPhoneNumber('');
    }
  }, [value]);

  // Cerrar dropdown al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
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

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputValue = e.target.value;
    const formatted = formatPhoneNumber(inputValue);
    setPhoneNumber(formatted);

    // Concatenar código y número para el onChange
    const digitsOnly = formatted.replace(/\D/g, '');
    const fullNumber = digitsOnly ? `${selectedCode} ${formatted}`.trim() : '';
    if (onChange) {
      onChange(fullNumber);
    }
  };

  const handleCodeSelect = (code: string) => {
    setSelectedCode(code);
    setIsDropdownOpen(false);

    // Actualizar valor completo
    const fullNumber = phoneNumber ? `${code} ${phoneNumber}`.trim() : '';
    if (onChange) {
      onChange(fullNumber);
    }
  };

  const selectedCountry = COUNTRY_CODES.find(c => c.code === selectedCode) || COUNTRY_CODES[0];

  return (
    <div className={styles.container}>
      {label && (
        <label htmlFor={id} className={styles.label}>
          {label} {required && <span className={styles.required}>*</span>}
        </label>
      )}
      
      <div className={styles.inputWrapper}>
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
          id={id}
          name={name}
          type="tel"
          value={phoneNumber}
          onChange={handlePhoneChange}
          placeholder={placeholder}
          disabled={disabled}
          className={`${styles.input} ${error ? styles.error : ''}`}
        />
      </div>

      {(error || helperText) && (
        <div className={`${styles.helperText} ${error ? styles.helperError : ''}`}>
          {error || helperText}
        </div>
      )}
    </div>
  );
}

