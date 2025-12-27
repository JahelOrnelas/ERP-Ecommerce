'use client';

import React, { useState } from 'react';
import { X, Calendar, Hash, Type, Mail, Phone, DollarSign } from 'lucide-react';
import styles from './FilterPopup.module.css';

const FilterPopup = ({ columns, activeFilters, onFilter, onClose }) => {
  const [localFilters, setLocalFilters] = useState(activeFilters);

  const allowedTypes = ['date', 'datetime', 'number', 'currency', 'boolean'];
  const filterableColumns = columns.filter(
    col => col.filterable !== false && allowedTypes.includes(col.type)
  );

  const getColumnIcon = (type) => {
    switch (type) {
      case 'date':
      case 'datetime':
        return <Calendar size={16} />;
      case 'number':
        return <Hash size={16} />;
      case 'currency':
        return <DollarSign size={16} />;
      case 'email':
        return <Mail size={16} />;
      case 'phone':
        return <Phone size={16} />;
      default:
        return <Type size={16} />;
    }
  };

  const handleFilterChange = (column, filterType, value) => {
    const filterKey = `${column.field}_${filterType}`;
    setLocalFilters(prev => ({
      ...prev,
      [filterKey]: value
    }));
  };

  const applyFilters = () => {
    Object.entries(localFilters).forEach(([key, value]) => {
      onFilter(key, value);
    });
    onClose();
  };

  const clearLocalFilters = () => {
    setLocalFilters({});
  };

  const renderColumnFilter = (column) => {
    const { field, type = 'text', label } = column;

    switch (type) {
      case 'date':
      case 'datetime':
        return (
          <div className={styles.filterGroup}>
            <label className={styles.filterLabel}>Rango de fechas:</label>
            <div className={styles.dateRange}>
              <input
                type="date"
                placeholder="Desde"
                value={localFilters[`${field}_range`]?.start || ''}
                onChange={(e) => handleFilterChange(column, 'range', {
                  ...localFilters[`${field}_range`],
                  start: e.target.value
                })}
                className={styles.input}
              />
              <input
                type="date"
                placeholder="Hasta"
                value={localFilters[`${field}_range`]?.end || ''}
                onChange={(e) => handleFilterChange(column, 'range', {
                  ...localFilters[`${field}_range`],
                  end: e.target.value
                })}
                className={styles.input}
              />
            </div>
          </div>
        );

      case 'number':
      case 'currency':
        return (
          <div className={styles.filterGroup}>
            <label className={styles.filterLabel}>Rango numérico:</label>
            <div className={styles.numberRange}>
              <input
                type="number"
                placeholder="Min"
                value={localFilters[`${field}_range`]?.min || ''}
                onChange={(e) => handleFilterChange(column, 'range', {
                  ...localFilters[`${field}_range`],
                  min: e.target.value
                })}
                className={styles.input}
              />
              <input
                type="number"
                placeholder="Max"
                value={localFilters[`${field}_range`]?.max || ''}
                onChange={(e) => handleFilterChange(column, 'range', {
                  ...localFilters[`${field}_range`],
                  max: e.target.value
                })}
                className={styles.input}
              />
            </div>
          </div>
        );

      case 'boolean':
        return (
          <div className={styles.filterGroup}>
            <label className={styles.filterLabel}>Valor:</label>
            <select
              value={localFilters[`${field}_boolean`] || ''}
              onChange={(e) => handleFilterChange(column, 'boolean', e.target.value === 'true')}
              className={styles.select}
            >
              <option value="">Todos</option>
              <option value="true">Sí</option>
              <option value="false">No</option>
            </select>
          </div>
        );

      default:
        return (
          <div className={styles.filterGroup}>
            <label className={styles.filterLabel}>Texto:</label>
            <div className={styles.textFilters}>
              <input
                type="text"
                placeholder="Contiene..."
                value={localFilters[`${field}_contains`] || ''}
                onChange={(e) => handleFilterChange(column, 'contains', e.target.value)}
                className={styles.input}
              />
              <input
                type="text"
                placeholder="Igual a..."
                value={localFilters[`${field}_equals`] || ''}
                onChange={(e) => handleFilterChange(column, 'equals', e.target.value)}
                className={styles.input}
              />
            </div>
          </div>
        );
    }
  };

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.popup} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <h3 className={styles.title}>Filtros</h3>
          <button onClick={onClose} className={styles.closeButton}>
            <X size={20} />
          </button>
        </div>

        <div className={styles.content}>
          {filterableColumns.map(column => (
            <div key={column.field} className={styles.columnFilter}>
              <div className={styles.columnHeader}>
                {getColumnIcon(column.type)}
                <span className={styles.columnLabel}>
                  {column.label || column.field}
                </span>
              </div>
              {renderColumnFilter(column)}
            </div>
          ))}
        </div>

        <div className={styles.footer}>
          <button onClick={clearLocalFilters} className={styles.clearButton}>
            Limpiar
          </button>
          <button onClick={applyFilters} className={styles.applyButton}>
            Aplicar Filtros
          </button>
        </div>
      </div>
    </div>
  );
};

export default FilterPopup;