'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import styles from './ConfigurationSection.module.css';

const ConfigurationSection = ({
  id,
  title,
  description,
  status = 'incomplete', // 'complete' | 'incomplete' | 'optional'
  percentage = 0,
  missingFields = [],
  children,
  defaultExpanded = false,
  onToggle,
}) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  const handleToggle = () => {
    const newState = !isExpanded;
    setIsExpanded(newState);
    if (onToggle) {
      onToggle(id, newState);
    }
  };

  const getStatusClass = () => {
    switch (status) {
      case 'complete':
        return styles.statusComplete;
      case 'incomplete':
        return styles.statusIncomplete;
      case 'optional':
        return styles.statusOptional;
      default:
        return '';
    }
  };

  const getStatusIcon = () => {
    switch (status) {
      case 'complete':
        return '✓';
      case 'incomplete':
        return '⚠';
      case 'optional':
        return 'ⓘ';
      default:
        return '';
    }
  };

  const getStatusText = () => {
    if (status === 'complete') return 'Completo';
    if (status === 'optional') return 'Opcional';
    if (missingFields.length > 0) {
      return `Faltan ${missingFields.length} campo${missingFields.length !== 1 ? 's' : ''}`;
    }
    return 'Incompleto';
  };

  return (
    <div className={`${styles.section} ${getStatusClass()}`}>
      {/* Header clickeable */}
      <button
        type="button"
        className={styles.header}
        onClick={handleToggle}
        aria-expanded={isExpanded}
      >
        <div className={styles.headerLeft}>
          <div className={styles.statusIndicator}>
            <span className={styles.statusIcon}>{getStatusIcon()}</span>
          </div>
          <div className={styles.headerInfo}>
            <h3 className={styles.title}>{title}</h3>
            {description && (
              <p className={styles.description}>{description}</p>
            )}
          </div>
        </div>

        <div className={styles.headerRight}>
          <div className={styles.statusBadge}>
            <span className={styles.percentage}>{percentage}%</span>
            <span className={styles.statusText}>{getStatusText()}</span>
          </div>
          <div className={styles.expandIcon}>
            {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
          </div>
        </div>
      </button>

      {/* Contenido expandible */}
      {isExpanded && (
        <div className={styles.content}>
          {children}
        </div>
      )}
    </div>
  );
};

export default ConfigurationSection;
