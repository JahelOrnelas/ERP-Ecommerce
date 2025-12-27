'use client';

import React, { useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { formatValue } from '../../utils/formatters.jsx';
import styles from './TableRow.module.css';

const TableRow = ({
  row,
  index,
  columns,
  enableSelection,
  isSelected,
  rowActions,
  onSelection
}) => {
  const [showActions, setShowActions] = useState(false);
  const rowId = row.id || index;

  const handleRowClick = (e) => {
    // Evitar selección si se hace clic en elementos interactivos
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON' || e.target.closest('button')) {
      return;
    }

    if (enableSelection) {
      onSelection(rowId, !isSelected);
    }
  };

  const handleActionClick = (action) => {
    setShowActions(false);
    action.onClick(row);
  };

  return (
    <tr
      className={`${styles.tableRow} ${isSelected ? styles.selected : ''}`}
      onClick={handleRowClick}
    >
      {enableSelection && (
        <td className={styles.cell}>
          <input
            type="checkbox"
            checked={isSelected}
            onChange={(e) => onSelection(rowId, e.target.checked)}
            className={styles.checkbox}
            onClick={(e) => e.stopPropagation()}
          />
        </td>
      )}

      {columns.map(column => (
        <td key={column.field} className={styles.cell}>
          <div className={styles.cellContent}>
            {column.render ?
              column.render(row[column.field], row) :
              formatValue(row[column.field], column.type, column.customComponent)
            }
          </div>
        </td>
      ))}

      {/* Columna de acciones */}
      <td className={styles.cell}>
        {rowActions && rowActions.length > 0 && (
          <div className={styles.actionsContainer}>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowActions(!showActions);
              }}
              className={styles.actionsButton}
            >
              <MoreHorizontal size={16} />
            </button>

            {showActions && (
              <div className={styles.actionsMenu}>
                {rowActions.map((action, actionIndex) => (
                  <button
                    key={action.key || actionIndex}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleActionClick(action);
                    }}
                    className={`${styles.actionItem} ${styles[action.variant || 'default']}`}
                  >
                    {action.icon && <span className={styles.actionIcon}>{action.icon}</span>}
                    {action.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </td>
    </tr>
  );
};

export default TableRow;