'use client';

import { useState } from 'react';
import styles from './SocialInput.module.css';

const SocialInput = ({
  label,
  value = '',
  onChange,
  placeholder,
  required = false,
  error,
  helperText,
  disabled = false,
  icon: Icon,
  prefix,
  type = 'text',
}) => {
  const [isFocused, setIsFocused] = useState(false);

  // Remover el prefijo del valor si ya está presente
  const getDisplayValue = () => {
    if (!value) return '';
    // Remover el prefijo si está presente
    if (value.startsWith(prefix)) {
      return value.substring(prefix.length).trim();
    }
    // Si el valor no tiene prefijo pero parece una URL completa, extraer solo la parte relevante
    if (prefix.includes('facebook.com/') && value.includes('facebook.com/')) {
      const parts = value.split('facebook.com/');
      return parts[parts.length - 1] || '';
    }
    if (prefix.includes('instagram.com/') && value.includes('instagram.com/')) {
      const parts = value.split('instagram.com/');
      return parts[parts.length - 1] || '';
    }
    // Si el valor parece una URL completa pero no coincide con el prefijo, intentar extraer
    if (value.includes('http')) {
      try {
        const url = new URL(value);
        if (url.hostname.includes('facebook.com')) {
          return url.pathname.replace(/^\//, '') || '';
        }
        if (url.hostname.includes('instagram.com')) {
          return url.pathname.replace(/^\//, '').replace(/^@/, '') || '';
        }
      } catch (e) {
        // Si no es una URL válida, devolver el valor tal cual
      }
    }
    return value;
  };

  const handleChange = (e) => {
    let inputValue = e.target.value;
    // Limpiar el valor: remover el prefijo si el usuario lo escribió
    if (inputValue.startsWith(prefix)) {
      inputValue = inputValue.substring(prefix.length);
    }
    // Remover espacios y caracteres especiales al inicio
    inputValue = inputValue.trim();

    // Concatenar prefijo con el valor ingresado
    const fullValue = inputValue ? `${prefix}${inputValue}` : '';
    if (onChange) {
      onChange(fullValue);
    }
  };

  const inputClasses = [
    styles.input,
    isFocused && styles.focused,
    error && styles.error,
    disabled && styles.disabled,
    getDisplayValue() && styles.filled
  ].filter(Boolean).join(' ');

  const labelClasses = [
    styles.label,
    (isFocused || getDisplayValue()) && styles.labelFloating,
    error && styles.labelError,
    disabled && styles.labelDisabled
  ].filter(Boolean).join(' ');

  return (
    <div className={styles.container}>
      <div className={styles.inputContainer}>
        {Icon && (
          <div className={styles.iconContainer}>
            <Icon size={18} className={styles.icon} />
          </div>
        )}
        <div className={styles.prefixContainer}>
          <span className={styles.prefix}>{prefix}</span>
        </div>
        <input
          className={inputClasses}
          type={type}
          value={getDisplayValue()}
          onChange={handleChange}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          placeholder={isFocused ? placeholder : ''}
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

export default SocialInput;
