import { useState, useRef, useEffect } from 'react';
import { ChevronDown, AlertCircle, Info } from 'lucide-react';
import styles from './SmartSelect.module.css';

/**
 * Select inteligente que filtra opciones según validaciones dinámicas
 * Mantiene la misma UI que Select original pero con funcionalidades dinámicas
 */
const SmartSelect = ({
    label,
    value,
    onChange,
    options = [],
    allowedOptions = [],
    placeholder = "Seleccionar...",
    helpText,
    error,
    warning,
    required = false,
    disabled = false,
    autoCorrect = null,
    ...props
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const [isFocused, setIsFocused] = useState(false);
    const selectRef = useRef(null);

    // Filtrar opciones según las permitidas
    const filteredOptions = allowedOptions.length > 0
        ? options.filter(opt => allowedOptions.includes(opt.value))
        : options;

    // Auto-corregir valor si es necesario
    useEffect(() => {
        if (autoCorrect && value !== autoCorrect) {
            onChange && onChange({ target: { value: autoCorrect } });
        }
    }, [autoCorrect, value, onChange]);

    // Verificar si el valor actual es válido
    const isValueValid = !value || filteredOptions.some(opt => opt.value === value);

    const selectedOption = filteredOptions.find(option => option.value === value);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (selectRef.current && !selectRef.current.contains(event.target)) {
                setIsOpen(false);
                setIsFocused(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleToggle = () => {
        if (!disabled && filteredOptions.length > 0) {
            setIsOpen(!isOpen);
            setIsFocused(true);
        }
    };

    const handleOptionSelect = (option) => {
        onChange({ target: { value: option.value } });
        setIsOpen(false);
        setIsFocused(false);
    };

    const containerClasses = [
        styles.container,
        isFocused && styles.focused,
        (error || !isValueValid) && styles.error,
        warning && styles.warning,
        disabled && styles.disabled
    ].filter(Boolean).join(' ');

    const labelClasses = [
        styles.label,
        (isFocused || value) && styles.labelFloating,
        (error || !isValueValid) && styles.labelError,
        warning && styles.labelWarning,
        disabled && styles.labelDisabled
    ].filter(Boolean).join(' ');

    return (
        <div className={styles.wrapper}>
            <div ref={selectRef} className={containerClasses}>
                <div className={styles.selectButton} onClick={handleToggle}>
                    <span className={styles.selectedValue}>
                        {selectedOption ? selectedOption.label :
                            filteredOptions.length === 0 ? "No hay opciones disponibles" : placeholder}
                    </span>
                    <div className={styles.iconContainer}>
                        {(!isValueValid || error || warning) && (
                            <AlertCircle
                                className={`${styles.alertIcon} ${error || !isValueValid ? styles.alertError : styles.alertWarning}`}
                                size={16}
                            />
                        )}
                        <ChevronDown
                            className={`${styles.chevron} ${isOpen ? styles.chevronOpen : ''}`}
                            size={20}
                        />
                    </div>
                </div>

                <label className={labelClasses}>
                    {label} {required && <span className={styles.required}>*</span>}
                </label>

                {isOpen && filteredOptions.length > 0 && (
                    <div className={styles.dropdown}>
                        {filteredOptions.map((option) => (
                            <div
                                key={option.value}
                                className={`${styles.option} ${option.value === value ? styles.optionSelected : ''}`}
                                onClick={() => handleOptionSelect(option)}
                            >
                                {option.label}
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Feedback de opciones filtradas */}
            {allowedOptions.length > 0 && allowedOptions.length < options.length && (
                <div className={styles.filterInfo}>
                    <Info size={12} />
                    Mostrando {filteredOptions.length} de {options.length} opciones válidas
                </div>
            )}

            {/* Mensajes de ayuda y error */}
            {(error || warning || helpText || (!isValueValid && value)) && (
                <div className={styles.helperContainer}>
                    {(error || (!isValueValid && value)) && (
                        <div className={styles.helperError}>
                            {error || "El valor seleccionado no es válido para la configuración actual"}
                        </div>
                    )}
                    {warning && !error && (
                        <div className={styles.helperWarning}>
                            {warning}
                        </div>
                    )}
                    {helpText && !error && !warning && (
                        <div className={styles.helperText}>
                            {helpText}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default SmartSelect;