import React, { useState, useEffect, forwardRef } from 'react';
import { evaluateMathExpression, hasOperators, formatNumberForInput } from '../utils/mathEvaluator';
import FormulaTooltip from './FormulaTooltip';
import styles from './FormulaInput.module.css';

/**
 * Input que permite escribir fórmulas matemáticas
 * Al presionar Enter, evalúa la expresión y actualiza con el resultado
 */
const FormulaInput = forwardRef(({
  value,
  onChange,
  onKeyDown,
  onFocus,
  onBlur,
  placeholder,
  disabled = false,
  className = '',
  min = 0,
  step = 0.01,
  autoComplete = 'off',
  ...props
}, ref) => {
  // Estado interno para el valor mostrado (puede ser fórmula o número)
  const [displayValue, setDisplayValue] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);

  // Sincronizar displayValue con value prop cuando cambia externamente
  useEffect(() => {
    const formattedValue = formatNumberForInput(value);
    setDisplayValue(formattedValue);
  }, [value]);

  // Manejar cambio en el input
  const handleChange = (e) => {
    const newValue = e.target.value;
    setDisplayValue(newValue);

    // Si no hay operadores, actualizar inmediatamente
    if (!hasOperators(newValue)) {
      // Crear un evento sintético para mantener compatibilidad
      const syntheticEvent = {
        target: {
          value: newValue
        }
      };
      onChange(syntheticEvent);
    }
  };

  // Manejar focus
  const handleFocus = (e) => {
    setIsFocused(true);
    setShowTooltip(true);
    if (onFocus) {
      onFocus(e);
    }
  };

  // Manejar blur
  const handleBlur = (e) => {
    setIsFocused(false);
    setShowTooltip(false);

    // Si hay una fórmula sin evaluar al perder el foco, evaluarla
    if (hasOperators(displayValue)) {
      evaluateAndUpdate();
    }

    if (onBlur) {
      onBlur(e);
    }
  };

  // Evaluar la expresión y actualizar el valor
  const evaluateAndUpdate = () => {
    const result = evaluateMathExpression(displayValue);

    if (result !== null) {
      // Crear evento sintético con el resultado
      const syntheticEvent = {
        target: {
          value: result.toString()
        }
      };
      onChange(syntheticEvent);
      setDisplayValue(formatNumberForInput(result));
    } else {
      // Si la evaluación falla, mantener el valor anterior
      setDisplayValue(formatNumberForInput(value));
    }
  };

  // Manejar teclas
  const handleKeyDown = (e) => {
    // Si presiona Enter y hay operadores, evaluar la expresión
    if (e.key === 'Enter' && hasOperators(displayValue)) {
      e.preventDefault();
      evaluateAndUpdate();
      setShowTooltip(false);

      // Continuar con la navegación después de evaluar
      if (onKeyDown) {
        // Crear un nuevo evento sin preventDefault para la navegación
        setTimeout(() => {
          onKeyDown(e);
        }, 0);
      }
      return;
    }

    // Continuar con el manejador de teclas original
    if (onKeyDown) {
      onKeyDown(e);
    }
  };

  return (
    <div className={styles.formulaInputContainer}>
      <input
        ref={ref}
        type="text"
        value={displayValue}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onFocus={handleFocus}
        onBlur={handleBlur}
        placeholder={placeholder}
        disabled={disabled}
        autoComplete={autoComplete}
        className={className}
        {...props}
      />
      <FormulaTooltip show={showTooltip && isFocused} position="top" />
    </div>
  );
});

FormulaInput.displayName = 'FormulaInput';

export default FormulaInput;

