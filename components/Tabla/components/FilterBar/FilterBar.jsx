'use client';

import React, { useState, useRef } from 'react';
import { Search, Filter, X, ChevronDown } from 'lucide-react';
import styles from './FilterBar.module.css';
import FilterPopup from '../FilterPopup/FilterPopup.jsx';

const FilterBar = ({
  columns,
  searchTerm,
  searchFields,
  activeFilters,
  onSearch,
  onFilter,
  onClearFilters,
  onClearSearch,
  enableFilters
}) => {
  const [showFilterPopup, setShowFilterPopup] = useState(false);
  const [localSearchTerm, setLocalSearchTerm] = useState(searchTerm);
  const [selectedSearchFields, setSelectedSearchFields] = useState(searchFields);
  const [showFieldsDropdown, setShowFieldsDropdown] = useState(false);
  const dropdownRef = useRef(null);

  const searchableColumns = columns.filter(col => col.searchable !== false);
  const hasActiveFilters = Object.keys(activeFilters).length > 0;

  const handleSearchChange = (e) => {
    const value = e.target.value;
    setLocalSearchTerm(value);
    onSearch(value, selectedSearchFields);
  };

  const handleSearchFieldToggle = (field) => {
    const newFields = selectedSearchFields.includes(field)
      ? selectedSearchFields.filter(f => f !== field)
      : [...selectedSearchFields, field];
    setSelectedSearchFields(newFields);
    onSearch(localSearchTerm, newFields);
  };

  const handleClearSearch = () => {
    setLocalSearchTerm('');
    setSelectedSearchFields([]);
    onClearSearch();
  };

  // Cerrar dropdown si se hace click fuera
  React.useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowFieldsDropdown(false);
      }
    }
    if (showFieldsDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
    } else {
      document.removeEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showFieldsDropdown]);

  return (
    <div className={styles.filterBar}>
      {/* Búsqueda y campos en una sola fila */}
      <div className={styles.searchRow}>
        <div className={styles.searchInput} style={{ flex: 1 }}>
          <Search className={styles.searchIcon} size={20} />
          <input
            type="text"
            placeholder="Buscar..."
            value={localSearchTerm}
            onChange={handleSearchChange}
            className={styles.input}
          />
          {localSearchTerm && (
            <button
              onClick={handleClearSearch}
              className={styles.clearButton}
            >
              <X size={16} />
            </button>
          )}
        </div>
        {/* Dropdown de campos de búsqueda */}
        {searchableColumns.length > 0 && (
          <div className={styles.fieldsDropdownWrapper} ref={dropdownRef}>
            <button
              className={styles.fieldsDropdownButton}
              onClick={() => setShowFieldsDropdown(v => !v)}
              type="button"
            >
              <span className={styles.fieldsDropdownLabel}>Buscar en</span>
              <ChevronDown size={16} />
            </button>
            {showFieldsDropdown && (
              <div className={styles.fieldsDropdownMenu}>
                {searchableColumns.map(column => (
                  <label key={column.field} className={styles.fieldCheckboxDropdown}>
                    <input
                      type="checkbox"
                      checked={selectedSearchFields.includes(column.field)}
                      onChange={() => handleSearchFieldToggle(column.field)}
                    />
                    {column.label || column.field}
                  </label>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Filtros */}
      {enableFilters && (
        <div className={styles.filterSection}>
          <button
            onClick={() => setShowFilterPopup(true)}
            className={`${styles.filterButton} ${hasActiveFilters ? styles.active : ''}`}
          >
            <Filter size={16} />
            Filtros
            {hasActiveFilters && (
              <span className={styles.filterCount}>
                {Object.keys(activeFilters).length}
              </span>
            )}
          </button>

          {hasActiveFilters && (
            <button
              onClick={onClearFilters}
              className={styles.clearFiltersButton}
            >
              Limpiar filtros
            </button>
          )}

          {showFilterPopup && (
            <FilterPopup
              columns={columns}
              activeFilters={activeFilters}
              onFilter={onFilter}
              onClose={() => setShowFilterPopup(false)}
            />
          )}
        </div>
      )}
    </div>
  );
};

export default FilterBar;