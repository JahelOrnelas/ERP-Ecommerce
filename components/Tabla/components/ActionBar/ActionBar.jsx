'use client';

import React from 'react';
import styles from './ActionBar.module.css';

const ActionBar = ({ actions, selectedRows, hasSelectedRows, enableSelection }) => {
  const renderAction = (action, index) => {
    const isDisabled = action.requiresSelection && !hasSelectedRows;

    return (
      <button
        key={action.key || index}
        onClick={() => !isDisabled && action.onClick(selectedRows)}
        disabled={isDisabled}
        className={`${styles.actionButton} ${styles[action.variant || 'default']} ${isDisabled ? styles.disabled : ''
          }`}
        title={action.tooltip}
      >
        {action.icon && <span className={styles.icon}>{action.icon}</span>}
        {action.label}
        {action.requiresSelection && hasSelectedRows && (
          <span className={styles.selectionCount}>({selectedRows.length})</span>
        )}
      </button>
    );
  };

  if (!actions.length) return null;

  return (
    <div className={styles.actionBar}>
      <div className={styles.actions}>
        {actions.map(renderAction)}
      </div>

      {enableSelection && hasSelectedRows && (
        <div className={styles.selectionInfo}>
          <span className={styles.selectionText}>
            {selectedRows.length} elemento{selectedRows.length !== 1 ? 's' : ''} seleccionado{selectedRows.length !== 1 ? 's' : ''}
          </span>
        </div>
      )}
    </div>
  );
};

export default ActionBar;