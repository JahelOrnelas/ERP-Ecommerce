import React from 'react';
import styles from './Card.module.css';

const Card = ({
  title,
  subtitle,
  children,
  className = '',
  variant = 'default',
  headerActions,
  ...props
}) => {
  return (
    <div
      className={`${styles.card} ${styles[variant]} ${className}`}
      {...props}
    >
      {(title || subtitle || headerActions) && (
        <div className={styles.header}>
          <div className={styles.titleSection}>
            {title && <h3 className={styles.title}>{title}</h3>}
            {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
          </div>
          {headerActions && (
            <div className={styles.headerActions}>
              {headerActions}
            </div>
          )}
        </div>
      )}
      <div className={styles.content}>
        {children}
      </div>
    </div>
  );
};

export default Card;
