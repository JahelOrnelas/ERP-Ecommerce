/**
 * Evalúa expresiones matemáticas de forma segura
 * Solo permite números y operadores básicos: +, -, *, /
 */

/**
 * Valida que la expresión solo contenga caracteres permitidos
 * @param {string} expression - La expresión a validar
 * @returns {boolean} - true si es válida, false en caso contrario
 */
const isValidExpression = (expression) => {
  // Solo permitir números, espacios, puntos decimales y operadores +, -, *, /, paréntesis
  const validPattern = /^[\d\s+\-*/.()]+$/;
  return validPattern.test(expression);
};

/**
 * Detecta si una expresión contiene operadores matemáticos o paréntesis
 * @param {string} expression - La expresión a verificar
 * @returns {boolean} - true si contiene operadores o paréntesis
 */
export const hasOperators = (expression) => {
  if (!expression || typeof expression !== 'string') return false;
  return /[+\-*/()]/.test(expression);
};

/**
 * Evalúa una expresión matemática de forma segura
 * @param {string} expression - La expresión matemática a evaluar
 * @returns {number|null} - El resultado de la evaluación o null si es inválida
 */
export const evaluateMathExpression = (expression) => {
  // Si no hay expresión o es vacía, retornar null
  if (!expression || typeof expression !== 'string') {
    return null;
  }

  // Eliminar espacios en blanco
  const cleanExpression = expression.trim();

  // Si está vacío después de limpiar, retornar null
  if (cleanExpression === '') {
    return null;
  }

  // Si es solo un número (sin operadores), retornar el número directamente
  if (!hasOperators(cleanExpression)) {
    const num = parseFloat(cleanExpression);
    return isNaN(num) ? null : num;
  }

  // Validar que solo contenga caracteres permitidos
  if (!isValidExpression(cleanExpression)) {
    return null;
  }

  try {
    // Evaluar la expresión usando Function (más seguro que eval)
    // Crear una función que retorna el resultado de la expresión
    const result = Function(`'use strict'; return (${cleanExpression})`)();

    // Verificar que el resultado sea un número válido
    if (typeof result !== 'number' || isNaN(result) || !isFinite(result)) {
      return null;
    }

    // Redondear a 2 decimales para evitar problemas de precisión flotante
    return Math.round(result * 100) / 100;
  } catch (error) {
    // Si hay algún error de sintaxis o evaluación, retornar null
    console.warn('Error al evaluar expresión matemática:', error);
    return null;
  }
};

/**
 * Formatea un número para mostrar en el input
 * @param {number|string} value - El valor a formatear
 * @returns {string} - El valor formateado
 */
export const formatNumberForInput = (value) => {
  if (value === null || value === undefined || value === '') {
    return '';
  }

  const num = parseFloat(value);
  if (isNaN(num)) {
    return '';
  }

  // Retornar el número sin ceros innecesarios
  return num.toString();
};

