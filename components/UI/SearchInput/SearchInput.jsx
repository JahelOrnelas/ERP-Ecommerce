import { useState, useRef, useEffect, forwardRef } from 'react';
import { Search, X } from 'lucide-react';
import styles from './SearchInput.module.css';

const SearchInput = forwardRef(({
    label,
    value,
    onChange,
    onSearch,
    onSelect,
    options = [],
    placeholder = 'Buscar...',
    required = false,
    error,
    helperText,
    disabled = false,
    searchKey = 'label',
    displayKey = 'label',
    subLabelKey = 'subLabel',
    onClearSelection,
    onEnter,
    disableInternalFilter = false
}, ref) => {
    const [isOpen, setIsOpen] = useState(false);
    const [isFocused, setIsFocused] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const searchRef = useRef(null);

    const filteredOptions = disableInternalFilter
        ? options
        : options.filter(option => {
            const main = (option[searchKey] || '').toString().toLowerCase();
            const sub = (option[subLabelKey] || '').toString().toLowerCase();
            const code = (option.code || '').toString().toLowerCase();
            const term = (searchTerm || '').toLowerCase();
            return main.includes(term) || sub.includes(term) || code.includes(term);
        });

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (searchRef.current && !searchRef.current.contains(event.target)) {
                // Agregar un pequeño delay para permitir que se complete la selección
                setTimeout(() => {
                    setIsOpen(false);
                    setIsFocused(false);
                }, 100);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleInputChange = (e) => {
        const newValue = e.target.value;
        setSearchTerm(newValue);
        onChange(newValue);
        setIsOpen(true);
        if (onSearch) {
            onSearch(newValue);
        }
    };

    const handleFocus = () => {
        setIsFocused(true);
        setIsOpen(true);
    };

    const handleBlur = () => {
        // Agregar un pequeño delay para permitir que se complete la selección
        setTimeout(() => {
            setIsFocused(false);
            setIsOpen(false);
        }, 150);
    };

    const handleOptionSelect = (option) => {
        setSearchTerm('');
        // Solo actualizar el valor del input si no hay onSelect
        if (!onSelect) {
            onChange(option[displayKey]);
        } else {
            // Si hay onSelect, solo llamarlo y no actualizar onChange automáticamente
            onSelect(option);
        }
        setIsOpen(false);
        setIsFocused(false);
    };

    const handleClear = () => {
        setSearchTerm('');
        onChange('');
        setIsOpen(false);
        if (onClearSelection) onClearSelection();
    };

    const inputClasses = [
        styles.input,
        isFocused && styles.focused,
        error && styles.error,
        disabled && styles.disabled,
        (value || searchTerm) && styles.filled
    ].filter(Boolean).join(' ');

    const labelClasses = [
        styles.label,
        (isFocused || value || searchTerm) && styles.labelFloating,
        error && styles.labelError,
        disabled && styles.labelDisabled
    ].filter(Boolean).join(' ');

    return (
        <div className={styles.wrapper}>
            <div ref={searchRef} className={styles.container}>
                <div className={styles.inputContainer}>
                    <Search className={styles.searchIcon} size={20} />
                    <input
                        ref={ref}
                        className={inputClasses}
                        type="text"
                        value={searchTerm || value}
                        onChange={handleInputChange}
                        onFocus={handleFocus}
                        onBlur={handleBlur}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && onEnter) {
                                e.preventDefault();
                                onEnter(searchTerm || value || '');
                            }
                        }}
                        placeholder={isFocused ? placeholder : ''}
                        disabled={disabled}
                    />
                    {(value || searchTerm) && (
                        <button
                            className={styles.clearButton}
                            onClick={handleClear}
                            type="button"
                        >
                            <X size={16} />
                        </button>
                    )}
                    <label className={labelClasses}>
                        {label} {required && <span className={styles.required}>*</span>}
                    </label>
                </div>

                {isOpen && filteredOptions.length > 0 && (
                    <div className={styles.dropdown}>
                        {filteredOptions.map((option, index) => (
                            <div
                                key={option.id ?? option.value ?? index}
                                className={styles.option}
                                onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    handleOptionSelect(option);
                                }}
                            >
                                <div className={styles.optionMain}>
                                    {option[displayKey]}
                                </div>
                                {(option[subLabelKey] || option.code) && (
                                    <div className={styles.optionSecondary}>
                                        {option[subLabelKey] || option.code}
                                    </div>
                                )}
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
});

export default SearchInput;


