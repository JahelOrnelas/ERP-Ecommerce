import React from 'react';
import styles from './FormulaTooltip.module.css';

const FormulaTooltip = ({ show, position = 'top' }) => {
  if (!show) return null;

  return (
    <div className={`${styles.tooltip} ${styles[position]}`}>
      <div className={styles.tooltipContent}>
        <span className={styles.tooltipText}>
          Operadores: <strong>+</strong> <strong>-</strong> <strong>*</strong> <strong>/</strong> <strong>( )</strong>
        </span>
        <span className={styles.tooltipExample}>(Ej: (50-5)*10 = 450)</span>
      </div>
    </div>
  );
};

export default FormulaTooltip;

