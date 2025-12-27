'use client';

import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown, Search, X, FolderTree } from 'lucide-react';
import styles from './CategorySelector.module.css';

const CategorySelector = ({
  value = null, // categoryId
  onChange = () => { },
  label = 'Categoría',
  placeholder = 'Seleccionar categoría...',
  error = '',
  required = false,
  disabled = false,
  leavesOnly = true, // Solo permitir categorías hoja
}) => {
  const [open, setOpen] = useState(false);
  const [leaves, setLeaves] = useState([]);
  const [allCategories, setAllCategories] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    loadCategories();
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    if (open) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [open]);

  const loadCategories = async () => {
    try {
      setLoading(true);

      if (leavesOnly) {
        // Cargar solo hojas
        const response = await fetch('/api/categories/leaves');
        const data = await response.json();
        if (response.ok) {
          setLeaves(data.leaves || []);
        }
      } else {
        // Cargar todas
        const response = await fetch('/api/categories');
        const data = await response.json();
        if (response.ok) {
          setAllCategories(data.categories || []);
        }
      }
    } catch (error) {
      console.error('Error al cargar categorías:', error);
    } finally {
      setLoading(false);
    }
  };

  const getDisplayCategories = () => {
    const categories = leavesOnly ? leaves : allCategories;

    if (!searchQuery.trim()) {
      return categories;
    }

    const query = searchQuery.toLowerCase();
    return categories.filter(cat =>
      cat.name.toLowerCase().includes(query) ||
      cat.path.toLowerCase().includes(query)
    );
  };

  const selectedCategory = (leavesOnly ? leaves : allCategories).find(
    cat => cat.id === value
  );

  const handleSelect = (category) => {
    onChange(category.id);
    setOpen(false);
    setSearchQuery('');
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange(null);
  };

  const displayCategories = getDisplayCategories();

  return (
    <div className={styles.container} ref={containerRef}>
      {label && (
        <label className={styles.label}>
          {label}
          {required && <span className={styles.required}>*</span>}
        </label>
      )}

      <div
        className={`${styles.selector} ${open ? styles.open : ''} ${error ? styles.error : ''} ${disabled ? styles.disabled : ''}`}
        onClick={() => !disabled && setOpen(!open)}
      >
        <div className={styles.selectedValue}>
          {selectedCategory ? (
            <>
              <span className={styles.selectedName}>{selectedCategory.name}</span>
              <span className={styles.selectedPath}>{selectedCategory.path}</span>
            </>
          ) : (
            <span className={styles.placeholder}>{placeholder}</span>
          )}
        </div>

        <div className={styles.actions}>
          {selectedCategory && !disabled && (
            <button
              type="button"
              className={styles.clearButton}
              onClick={handleClear}
              aria-label="Limpiar selección"
            >
              <X size={16} />
            </button>
          )}
          <ChevronDown size={18} className={styles.chevron} />
        </div>
      </div>

      {error && <span className={styles.errorMessage}>{error}</span>}

      {open && (
        <div className={styles.dropdown}>
          <div className={styles.searchBox}>
            <Search size={16} className={styles.searchIcon} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar..."
              className={styles.searchInput}
              autoFocus
            />
          </div>

          <div className={styles.options}>
            {loading ? (
              <div className={styles.loadingMessage}>Cargando categorías...</div>
            ) : displayCategories.length === 0 ? (
              <div className={styles.emptyMessage}>
                {searchQuery ? 'No se encontraron categorías' : 'No hay categorías disponibles'}
              </div>
            ) : (
              displayCategories.map((category) => (
                <div
                  key={category.id}
                  className={`${styles.option} ${value === category.id ? styles.selected : ''}`}
                  onClick={() => handleSelect(category)}
                >
                  <div className={styles.optionMain}>
                    <span className={styles.optionName}>{category.name}</span>
                    <span className={styles.optionPath}>{category.path}</span>
                  </div>
                  <span className={styles.optionLevel}>Nivel {category.depth + 1}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CategorySelector;

