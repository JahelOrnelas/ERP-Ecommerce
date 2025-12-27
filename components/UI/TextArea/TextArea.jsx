import { useState } from 'react';
import styles from '../TextInput/TextInput.module.css';

const TextArea = ({
  label,
  value,
  onChange,
  placeholder,
  required = false,
  error,
  helperText,
  disabled = false,
  maxLength,
  rows = 3,
  ...props
}) => {
  const [isFocused, setIsFocused] = useState(false);

  const handleFocus = () => setIsFocused(true);
  const handleBlur = () => setIsFocused(false);

  const textareaClasses = [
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
    <div className={styles.container}>
      <div className={styles.inputContainer}>
        <textarea
          className={textareaClasses}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholder={isFocused ? placeholder : ''}
          disabled={disabled}
          maxLength={maxLength}
          rows={rows}
          style={{ resize: 'vertical', minHeight: '80px' }}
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

export default TextArea;
