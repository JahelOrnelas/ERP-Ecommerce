import { useEffect, useState, useCallback, forwardRef, useRef } from 'react';
import styles from '../TextInput/TextInput.module.css';

const clamp = (val, min, max) => {
    if (val === '' || val === null || val === undefined || isNaN(Number(val))) return val;
    let n = Number(val);
    if (typeof min === 'number') n = Math.max(n, min);
    if (typeof max === 'number') n = Math.min(n, max);
    return n;
};

const CurrencyInput = forwardRef(({
    label,
    value,
    onChange,
    onLiveChange,
    placeholder,
    required = false,
    error,
    helperText,
    disabled = false,
    min,
    max,
    currency = 'MXN',
    decimals = 2,
    containerClassName = '',
    inputClassName = '',
    labelClassName = '',
}, ref) => {
    const [isFocused, setIsFocused] = useState(false);
    const [display, setDisplay] = useState('');
    const isInternalChange = useRef(false);
    const prevValueRef = useRef(value);

    const formatter = useCallback(() => new Intl.NumberFormat('es-MX', {
        style: 'currency', currency, minimumFractionDigits: decimals, maximumFractionDigits: decimals
    }), [currency, decimals]);

    const syncFromValue = useCallback((v) => {
        if (v === '' || v === null || v === undefined || isNaN(Number(v))) {
            setDisplay('');
        } else {
            const n = clamp(v, typeof min === 'number' ? min : undefined, typeof max === 'number' ? max : undefined);
            setDisplay(formatter().format(Number(n)));
        }
    }, [formatter, min, max]);

    // Sincronizar desde el valor externo solo cuando no es un cambio interno
    useEffect(() => {
        const isReset =
            value === '' ||
            value === null ||
            value === undefined;

        const hasExternalChange = prevValueRef.current !== value;

        if (!isInternalChange.current || isReset || hasExternalChange) {
            syncFromValue(value);
        }
        isInternalChange.current = false;
        prevValueRef.current = value;
    }, [value, syncFromValue]);

    const handleFocus = () => setIsFocused(true);
    const handleBlur = () => {
        setIsFocused(false);
        // Parse by removing non-digits except decimal
        const raw = display.replace(/[^0-9.]/g, '');
        const parts = raw.split('.');
        if (parts.length > 2) parts.splice(2); // keep only one dot
        let normalized = parts[0];
        if (parts[1]) normalized += '.' + parts[1].slice(0, decimals);

        // Solo procesar si hay contenido válido
        if (normalized === '' || normalized === '.') {
            setDisplay('');
            isInternalChange.current = true;
            if (onChange) onChange({ target: { value: '' } });
            return;
        }

        const numericValue = Number(normalized);
        const clamped = clamp(numericValue, typeof min === 'number' ? min : undefined, typeof max === 'number' ? max : undefined);
        const finalVal = clamped;

        // Formatear y actualizar display
        setDisplay(formatter().format(Number(finalVal)));

        // Marcar como cambio interno y emitir onChange
        isInternalChange.current = true;
        if (onChange) {
            onChange({ target: { value: String(finalVal) } });
        }
    };

    const handleInput = (e) => {
        const raw = e.target.value;
        // Allow typing with currency symbols; filter live but keep user-friendly behavior
        const cleaned = raw.replace(/[^0-9.,]/g, '').replace(',', '.');
        setDisplay(cleaned);

        // Callback en tiempo real para mostrar cambios durante la captura
        if (onLiveChange) {
            const numericValue = cleaned === '' ? '' : Number(cleaned) || 0;
            onLiveChange({ target: { value: String(numericValue) } });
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
        <div className={`${styles.container} ${containerClassName}`.trim()}>
            <div className={styles.inputContainer}>
                <input
                    ref={ref}
                    className={`${inputClasses} ${inputClassName}`.trim()}
                    type="text"
                    inputMode="decimal"
                    value={display}
                    onChange={handleInput}
                    onFocus={handleFocus}
                    onBlur={handleBlur}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            // Formatear y emitir el valor actual
                            const raw = display.replace(/[^0-9.]/g, '');
                            if (raw === '' || raw === '.') {
                                setDisplay('');
                                isInternalChange.current = true;
                                if (onChange) {
                                    onChange({ target: { value: '' } });
                                }
                            } else {
                                const numericValue = Number(raw);
                                const clamped = clamp(numericValue, typeof min === 'number' ? min : undefined, typeof max === 'number' ? max : undefined);
                                setDisplay(formatter().format(Number(clamped)));
                                isInternalChange.current = true;
                                if (onChange) {
                                    onChange({ target: { value: String(clamped) } });
                                }
                            }
                            // Enfocar el siguiente elemento o finalizar
                            const nextElement = e.target.nextElementSibling || e.target.parentElement.nextElementSibling;
                            if (nextElement) {
                                nextElement.focus();
                            }
                        }
                    }}
                    placeholder={isFocused ? placeholder : ''}
                    disabled={disabled}
                    data-currency-input="true"
                />
                <label className={`${labelClasses} ${labelClassName}`.trim()}>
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
});

export default CurrencyInput;


