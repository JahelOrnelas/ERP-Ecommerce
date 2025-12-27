'use client';

import { useState, useRef, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';
import styles from './Select.module.css';

const Select = ({
    label,
    value,
    onChange,
    options = [],
    placeholder = 'Seleccionar...',
    required = false,
    error,
    helperText,
    disabled = false
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const [isFocused, setIsFocused] = useState(false);
    const selectRef = useRef(null);

    const selectedOption = options.find(option => option.value === value);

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
        if (!disabled) {
            setIsOpen(!isOpen);
            setIsFocused(true);
        }
    };

    const handleOptionSelect = (option) => {
        onChange(option.value);
        setIsOpen(false);
        setIsFocused(false);
    };

    const containerClasses = [
        styles.container,
        isFocused && styles.focused,
        error && styles.error,
        disabled && styles.disabled
    ].filter(Boolean).join(' ');

    const labelClasses = [
        styles.label,
        (isFocused || value) && styles.labelFloating,
        error && styles.labelError,
        disabled && styles.labelDisabled
    ].filter(Boolean).join(' ');

    return (
        <div className={styles.wrapper}>
            <div ref={selectRef} className={containerClasses}>
                <div className={styles.selectButton} onClick={handleToggle}>
                    <span className={styles.selectedValue}>
                        {selectedOption ? selectedOption.label : (isFocused ? placeholder : null)}
                    </span>
                    <ChevronDown
                        className={`${styles.chevron} ${isOpen ? styles.chevronOpen : ''}`}
                        size={20}
                    />
                </div>

                <label className={labelClasses}>
                    {label} {required && <span className={styles.required}>*</span>}
                </label>

                {isOpen && (
                    <div className={styles.dropdown}>
                        {options.map((option) => (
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

            {(error || helperText) && (
                <div className={`${styles.helperText} ${error ? styles.helperError : ''}`}>
                    {error || helperText}
                </div>
            )}
        </div>
    );
};

export default Select;


