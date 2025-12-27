'use client';

import React, { useState } from 'react';
import { CheckCircle, AlertCircle, Info } from 'lucide-react';
import styles from './ProgressIndicator.module.css';

const ProgressIndicator = ({
  overallPercentage = 0,
  sections = [],
  totalFields = 0,
  completedFields = 0,
  onSectionClick,
}) => {
  const [hoveredSection, setHoveredSection] = useState(null);

  const getStatusIcon = (status) => {
    switch (status) {
      case 'complete':
        return <CheckCircle size={14} className={styles.iconComplete} />;
      case 'incomplete':
        return <AlertCircle size={14} className={styles.iconIncomplete} />;
      case 'optional':
        return <Info size={14} className={styles.iconOptional} />;
      default:
        return null;
    }
  };

  const getStatusClass = (status) => {
    switch (status) {
      case 'complete':
        return styles.chipComplete;
      case 'incomplete':
        return styles.chipIncomplete;
      case 'optional':
        return styles.chipOptional;
      default:
        return '';
    }
  };

  return (
    <div className={styles.container}>
      {/* Barra de progreso global compacta */}
      <div className={styles.overallProgress}>
        <span className={styles.progressLabel}>Progreso General</span>
        <div className={styles.progressBarContainer}>
          <div
            className={styles.progressBar}
            style={{ width: `${overallPercentage}%` }}
          />
        </div>
        <span className={styles.progressPercentage}>{overallPercentage}%</span>
      </div>

      {/* Chips compactos de secciones */}
      {sections.length > 0 && (
        <div className={styles.chipsContainer}>
          {sections.map((section) => (
            <div
              key={section.id}
              className={`${styles.chip} ${getStatusClass(section.status)} ${onSectionClick ? styles.clickable : ''}`}
              onClick={() => onSectionClick && onSectionClick(section.id)}
              onMouseEnter={() => setHoveredSection(section.id)}
              onMouseLeave={() => setHoveredSection(null)}
            >
              <div className={styles.chipIcon}>
                {getStatusIcon(section.status)}
              </div>
              <div className={styles.chipContent}>
                <span className={styles.chipName}>{section.name}</span>
                <span className={styles.chipPercentage}>{section.percentage}%</span>
              </div>

              {/* Tooltip con campos faltantes */}
              {hoveredSection === section.id && section.missingFields.length > 0 && (
                <div className={styles.tooltip}>
                  <div className={styles.tooltipArrow} />
                  <div className={styles.tooltipContent}>
                    <strong>Campos pendientes:</strong>
                    <ul>
                      {section.missingFields.map((field, index) => (
                        <li key={index}>{field}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ProgressIndicator;
