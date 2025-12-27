'use client';

import styles from './Button.module.css';

const Button = ({
    children,
    onClick,
    variant = 'primary',
    size = 'medium',
    disabled = false,
    type = 'button',
    icon,
    iconPosition = 'left',
    fullWidth = false,
    loading,
    ...props
}) => {
    const buttonClasses = [
        styles.button,
        styles[variant],
        styles[size],
        disabled && styles.disabled,
        fullWidth && styles.fullWidth,
        icon && styles.withIcon,
        icon && !children && styles.iconOnly,
        loading && styles.loading
    ].filter(Boolean).join(' ');

    return (
        <button
            className={buttonClasses}
            onClick={onClick}
            disabled={disabled || loading}
            type={type}
            {...props}
        >
            {loading ? (
                <span className={styles.loadingSpinner}></span>
            ) : (
                <>
                    {icon && iconPosition === 'left' && (
                        <span className={children ? styles.iconLeft : styles.iconCenter}>{icon}</span>
                    )}
                    {children}
                    {icon && iconPosition === 'right' && (
                        <span className={children ? styles.iconRight : styles.iconCenter}>{icon}</span>
                    )}
                </>
            )}
        </button>
    );
};

export default Button;


