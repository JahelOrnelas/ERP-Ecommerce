'use client';

import React from 'react';
import TableRow from '../TableRow/TableRow.jsx';
import styles from './TableBody.module.css';

function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState(window.innerWidth <= 768);
  React.useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  return isMobile;
}

const TableBody = ({
  columns,
  data,
  enableSelection,
  selectedRows,
  rowActions,
  onRowSelection
}) => {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <div className={styles.cardsContainer}>
        {data.map((row, index) => (
          <div key={row.id || index} className={styles.card}>
            {enableSelection && (
              <div className={styles.cardSelect}>
                <input
                  type="checkbox"
                  checked={selectedRows.includes(row.id || index)}
                  onChange={e => onRowSelection(row.id || index, e.target.checked)}
                  className={styles.checkbox}
                />
              </div>
            )}
            <div className={styles.cardContent}>
              {columns.map(column => (
                <div key={column.field} className={styles.cardField}>
                  <span className={styles.cardLabel}>{column.label || column.field}:</span>
                  <span className={styles.cardValue}>
                    {column.render
                      ? column.render(row[column.field], row)
                      : row[column.field] != null
                        ? String(row[column.field])
                        : '-'}
                  </span>
                </div>
              ))}
            </div>
            {rowActions && rowActions.length > 0 && (
              <div className={styles.cardActions}>
                {rowActions.map(action => (
                  <button
                    key={action.key}
                    className={styles.cardActionBtn}
                    onClick={() => action.onClick && action.onClick(row)}
                  >
                    {action.icon && <span className={styles.actionIcon}>{action.icon}</span>}
                    {action.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    );
  }

  // Desktop: tabla normal
  return (
    <tbody className={styles.tableBody}>
      {data.map((row, index) => (
        <TableRow
          key={row.id || index}
          row={row}
          index={index}
          columns={columns}
          enableSelection={enableSelection}
          isSelected={selectedRows.includes(row.id || index)}
          rowActions={rowActions && rowActions.length > 0 ? rowActions : undefined}
          onSelection={onRowSelection}
        />
      ))}
    </tbody>
  );
};

export default TableBody;