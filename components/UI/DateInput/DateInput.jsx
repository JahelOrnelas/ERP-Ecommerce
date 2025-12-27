import { useState } from 'react';
import { Calendar } from 'lucide-react';
import styles from './DateInput.module.css';

const DateInput = ({
    label,
    value,
    onChange,
    required = false,
    error,
    helperText,
    disabled = false,
    min,
    max,
    ...props
}) => {
    const [isFocused, setIsFocused] = useState(false);

    const handleFocus = () => setIsFocused(true);
    const handleBlur = () => setIsFocused(false);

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

    return (
        <div className={styles.wrapper}>
            <div className={styles.container}>
                <div className={styles.inputContainer}>
                    <Calendar className={styles.calendarIcon} size={20} />
                    <input
                        className={inputClasses}
                        type="datetime-local"
                        value={value ? value.slice(0, 16) : ''}
                        onChange={onChange}
                        onFocus={handleFocus}
                        onBlur={handleBlur}
                        disabled={disabled}
                        min={min}
                        max={max}
                        {...props}
                    />
                    <label className={labelClasses}>
                        {label} {required && <span className={styles.required}>*</span>}
                    </label>
                </div>
            </div>
            {(error || helperText) && (
                <div className={`${styles.helperText} ${error ? styles.helperError : ''}`}>
                    {error || helperText}
                </div>
            )}
        </div>
    );
};

export default DateInput;


