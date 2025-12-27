'use client';

import React from 'react';
import { ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react';
import styles from './TableHeader.module.css';

const TableHeader = ({
  columns,
  enableSelection,
  enableSorting,
  sortConfig,
  onSort,
  selectedRows,
  totalRows,
  onSelectAll,
  rowActions
}) => {
  const getSortIcon = (field) => {
    if (!enableSorting) return null;

    if (sortConfig.field === field) {
      return sortConfig.direction === 'asc' ?
        <ChevronUp size={16} className={styles.sortIcon} /> :
        <ChevronDown size={16} className={styles.sortIcon} />;
    }
    return <ChevronsUpDown size={16} className={styles.sortIconInactive} />;
  };

  const isAllSelected = totalRows > 0 && selectedRows.length === totalRows;
  const isIndeterminate = selectedRows.length > 0 && selectedRows.length < totalRows;

  return (
    <thead className={styles.tableHeader}>
      <tr>
        {enableSelection && (
          <th className={styles.headerCell}>
            <input
              type="checkbox"
              checked={isAllSelected}
              ref={input => {
                if (input) input.indeterminate = isIndeterminate;
              }}
              onChange={(e) => onSelectAll(e.target.checked)}
              className={styles.checkbox}
            />
          </th>
        )}

        {columns.map(column => (
          <th
            key={column.field}
            className={`${styles.headerCell} ${enableSorting && column.sortable !== false ? styles.sortable : ''
              }`}
            onClick={() => enableSorting && column.sortable !== false && onSort(column.field)}
            style={{ width: column.width }}
          >
            <div className={styles.headerContent}>
              <span className={styles.headerLabel}>
                {column.label || column.field}
              </span>
              {enableSorting && column.sortable !== false && getSortIcon(column.field)}
            </div>
          </th>
        ))}

        {/* Columna de acciones solo si hay rowActions */}
        {rowActions && rowActions.length > 0 && (
          <th key="actions" className={styles.headerCell}></th>
        )}
      </tr>
    </thead>
  );
};

export default TableHeader;