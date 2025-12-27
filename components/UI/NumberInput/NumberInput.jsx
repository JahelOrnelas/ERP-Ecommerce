import { useEffect, useMemo, useState, useCallback } from 'react';
import styles from '../TextInput/TextInput.module.css';

const clamp = (val, min, max) => {
    if (val === '' || val === null || val === undefined || isNaN(Number(val))) return val;
    let n = Number(val);
    if (typeof min === 'number') n = Math.max(n, min);
    if (typeof max === 'number') n = Math.min(n, max);
    return n;
};

const formatNumber = (val, { allowDecimals, decimals, formatThousands }) => {
    if (val === '' || val === null || val === undefined) return '';
    const num = Number(val);
    if (isNaN(num)) return '';
    const options = allowDecimals ? { minimumFractionDigits: decimals, maximumFractionDigits: decimals } : {};
    let formatted = num.toLocaleString('es-MX', options);
    if (!formatThousands) {
        // Remove thousand separators if not wanted
        formatted = allowDecimals ? num.toFixed(decimals) : String(Math.trunc(num));
    }
    return formatted;
};

const parseInput = (raw, { allowDecimals, decimals }) => {
    // Keep only digits and optional decimal separator (.)
    let cleaned = raw.replace(/[^0-9.]/g, '');
    if (!allowDecimals) cleaned = cleaned.replace(/[.]/g, '');
    // Avoid multiple dots
    const parts = cleaned.split('.');
    if (parts.length > 2) cleaned = parts[0] + '.' + parts.slice(1).join('');
    if (allowDecimals && typeof decimals === 'number' && parts[1] && parts[1].length > decimals) {
        cleaned = parts[0] + '.' + parts[1].slice(0, decimals);
    }
    return cleaned;
};

const NumberInput = ({
    label,
    value,
    onChange,
    placeholder,
    required = false,
    error,
    helperText,
    disabled = false,
    min,
    max,
    step = 1,
    allowDecimals = false,
    decimals = 0,
    formatThousands = false,
    name,
    ...props
}) => {
    const [isFocused, setIsFocused] = useState(false);
    const [display, setDisplay] = useState('');

    const syncFromValue = useCallback((v) => {
        if (v === '' || v === null || v === undefined) {
            setDisplay('');
        } else {
            // Convertir a número si es string
            const numValue = typeof v === 'string' ? (v === '' ? '' : parseFloat(v)) : v;
            if (numValue === '' || isNaN(numValue)) {
                setDisplay('');
            } else {
                const n = clamp(numValue, typeof min === 'number' ? min : undefined, typeof max === 'number' ? max : undefined);
                setDisplay(formatNumber(n, { allowDecimals, decimals, formatThousands }));
            }
        }
    }, [allowDecimals, decimals, formatThousands, min, max]);

    useEffect(() => { syncFromValue(value); }, [value, syncFromValue]);

    const handleFocus = () => setIsFocused(true);
    const handleBlur = () => {
        setIsFocused(false);
        const parsed = parseInput(display, { allowDecimals, decimals });
        if (parsed === '') {
            // Si está vacío, mantenerlo vacío
            setDisplay('');
            if (onChange) onChange({ target: { name, value: '' } });
            return;
        }
        const numValue = Number(parsed);
        if (isNaN(numValue)) {
            // Si no es un número válido, restaurar el valor anterior
            syncFromValue(value);
            return;
        }
        const clamped = clamp(numValue, typeof min === 'number' ? min : undefined, typeof max === 'number' ? max : undefined);
        const finalVal = clamped === '' || isNaN(clamped) ? '' : clamped;
        setDisplay(formatNumber(finalVal, { allowDecimals, decimals, formatThousands }));
        if (onChange) onChange({ target: { name, value: finalVal === '' ? '' : String(finalVal) } });
    };

    const handleInput = (e) => {
        const raw = e.target.value;
        const parsed = parseInput(raw, { allowDecimals, decimals });
        setDisplay(parsed);
        // Actualizar el valor en tiempo real mientras se escribe
        if (onChange) {
            const numValue = parsed === '' ? '' : (isNaN(Number(parsed)) ? '' : Number(parsed));
            onChange({ target: { name, value: numValue === '' ? '' : String(numValue) } });
        }
    };

    const inputClasses = [
        styles.input,
        isFocused && styles.focused,
        error && styles.error,
        disabled && styles.disabled,
        (display !== '' && display !== null && display !== undefined) && styles.filled
    ].filter(Boolean).join(' ');

    const labelClasses = [
        styles.label,
        (isFocused || (display !== '' && display !== null && display !== undefined)) && styles.labelFloating,
        error && styles.labelError,
        disabled && styles.labelDisabled
    ].filter(Boolean).join(' ');

    return (
        <div className={styles.container}>
            <div className={styles.inputContainer}>
                <input
                    className={inputClasses}
                    type="text"
                    inputMode={allowDecimals ? 'decimal' : 'numeric'}
                    value={display}
                    onChange={handleInput}
                    onFocus={handleFocus}
                    onBlur={handleBlur}
                    placeholder={isFocused ? placeholder : ''}
                    disabled={disabled}
                    name={name}
                    {...props}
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

export default NumberInput;


