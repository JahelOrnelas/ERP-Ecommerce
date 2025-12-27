'use client';

import { useState } from 'react';
import styles from './TextInput.module.css';

const TextInput = ({
    label,
    value,
    onChange,
    placeholder,
    required = false,
    error,
    helperText,
    type = 'text',
    disabled = false,
    maxLength,
    multiline,
    rows,
    icon: Icon,
    ...props
}) => {
    const [isFocused, setIsFocused] = useState(false);

    const handleFocus = () => setIsFocused(true);
    const handleBlur = () => setIsFocused(false);

    const handleChange = (e) => {
        if (onChange) {
            onChange(e.target.value);
        }
    };

    const inputClasses = [
        styles.input,
        isFocused && styles.focused,
        error && styles.error,
        disabled && styles.disabled,
        value && styles.filled
    ].filter(Boolean).join(' ');

    const labelClasses = [
        styles.label,
        (isFocused || value) && styles.labelFloating,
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
                {multiline ? (
                    <textarea
                        className={inputClasses}
                        value={value}
                        onChange={handleChange}
                        onFocus={handleFocus}
                        onBlur={handleBlur}
                        placeholder={!label ? placeholder : (isFocused ? placeholder : '')}
                        disabled={disabled}
                        rows={rows || 3}
                        {...props}
                    />
                ) : (
                    <input
                        className={inputClasses}
                        type={type}
                        value={value}
                        onChange={handleChange}
                        onFocus={handleFocus}
                        onBlur={handleBlur}
                        placeholder={!label ? placeholder : (isFocused ? placeholder : '')}
                        disabled={disabled}
                        maxLength={maxLength}
                        {...props}
                    />
                )}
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

export default TextInput;


