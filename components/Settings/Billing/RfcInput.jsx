'use client';

import { useState, useEffect } from 'react';
import TextInput from '../../UI/TextInput/TextInput';

/**
 * Input especializado para RFC mexicano con validación en tiempo real
 */
const RfcInput = ({ value, onChange, error, helperText, required = false, disabled = false }) => {
  const [rfc, setRfc] = useState(value || '');
  const [isValid, setIsValid] = useState(null);
  const [validationMessage, setValidationMessage] = useState('');

  useEffect(() => {
    if (value !== undefined) {
      setRfc(value || '');
    }
  }, [value]);

  const validateRfc = (input) => {
    if (!input || input.trim() === '') {
      setIsValid(null);
      setValidationMessage('');
      return;
    }

    const cleaned = input.toUpperCase().trim();
    
    // RFC genérico para público en general
    if (cleaned === 'XAXX010101000') {
      setIsValid(true);
      setValidationMessage('RFC genérico válido');
      return;
    }
    
    // RFC genérico para extranjeros
    if (cleaned === 'XEXX010101000') {
      setIsValid(true);
      setValidationMessage('RFC genérico para extranjeros válido');
      return;
    }

    // RFC persona moral: 3 letras + 6 dígitos + 3 alfanuméricos
    // RFC persona física: 4 letras + 6 dígitos + 3 alfanuméricos
    const rfcRegex = /^[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}$/;
    
    if (rfcRegex.test(cleaned)) {
      setIsValid(true);
      const tipo = cleaned.length === 12 ? 'Persona Física' : 'Persona Moral';
      setValidationMessage(`RFC válido (${tipo})`);
    } else {
      setIsValid(false);
      if (cleaned.length < 12 || cleaned.length > 13) {
        setValidationMessage('El RFC debe tener 12 o 13 caracteres');
      } else if (!/^[A-ZÑ&]{3,4}/.test(cleaned)) {
        setValidationMessage('Debe comenzar con 3 o 4 letras');
      } else if (!/[0-9]{6}/.test(cleaned.substring(cleaned.length - 9, cleaned.length - 3))) {
        setValidationMessage('Debe contener 6 dígitos en el medio');
      } else {
        setValidationMessage('Formato de RFC inválido');
      }
    }
  };

  const handleChange = (newValue) => {
    // Convertir a mayúsculas automáticamente
    const upperValue = newValue.toUpperCase();
    setRfc(upperValue);
    validateRfc(upperValue);
    
    if (onChange) {
      onChange(upperValue);
    }
  };

  const handleBlur = () => {
    validateRfc(rfc);
  };

  const displayError = error || (isValid === false ? validationMessage : '');
  const displayHelper = helperText || (isValid === true ? validationMessage : '');

  return (
    <TextInput
      label="RFC"
      value={rfc}
      onChange={handleChange}
      onBlur={handleBlur}
      placeholder="Ej: ABC123456789"
      required={required}
      error={displayError}
      helperText={displayHelper}
      disabled={disabled}
      maxLength={13}
    />
  );
};

export default RfcInput;

