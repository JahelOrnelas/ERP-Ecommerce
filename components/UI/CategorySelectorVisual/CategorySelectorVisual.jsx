'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Search, X, Check, Folder, Tag } from 'lucide-react';
import TextInput from '../TextInput/TextInput';
import styles from './CategorySelectorVisual.module.css';

const CategorySelectorVisual = ({
  categories = [],
  selectedIds = [],
  onChange,
  maxSelections,
  loading = false,
  placeholder = "Buscar categorías hoja...",
  emptyMessage = "No hay categorías hoja disponibles"
}) => {
  const [searchTerm, setSearchTerm] = useState('');

  // Filtrar categorías basado en búsqueda (solo categorías hoja)
  const filteredCategories = useMemo(() => {
    if (!searchTerm.trim()) return categories;

    return categories.filter(category =>
      category.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (category.description && category.description.toLowerCase().includes(searchTerm.toLowerCase()))
    );
  }, [categories, searchTerm]);

  // Verificar si una categoría está seleccionada
  const isSelected = (categoryId) => selectedIds.includes(categoryId);

  // Manejar selección/deselección
  const handleToggleCategory = (categoryId) => {
    if (isSelected(categoryId)) {
      // Deseleccionar
      onChange(selectedIds.filter(id => id !== categoryId));
    } else {
      // Seleccionar (si no hay máximo o no excede el máximo)
      if (maxSelections === undefined || selectedIds.length < maxSelections) {
        onChange([...selectedIds, categoryId]);
      }
    }
  };

  // Remover categoría seleccionada
  const handleRemoveSelected = (categoryId) => {
    onChange(selectedIds.filter(id => id !== categoryId));
  };

  // Obtener categorías seleccionadas para mostrar
  const selectedCategories = useMemo(() => {
    return categories.filter(category => selectedIds.includes(category.id));
  }, [categories, selectedIds]);

  const handleClearAll = () => {
    onChange([]);
  };

  return (
    <div className={styles.container}>
      {/* Header con búsqueda y contador */}
      <div className={styles.header}>
        <div className={styles.searchBox}>
          <TextInput
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder={placeholder}
            icon={Search}
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className={styles.clearSearch}
            >
              <X size={16} />
            </button>
          )}
        </div>

        {maxSelections !== undefined && (
          <div className={styles.counter}>
            <span className={selectedIds.length >= maxSelections ? styles.counterFull : styles.counterNormal}>
              {selectedIds.length} / {maxSelections}
            </span>
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className={styles.clearAll}
              >
                Limpiar
              </button>
            )}
          </div>
        )}
        {maxSelections === undefined && selectedIds.length > 0 && (
          <div className={styles.counter}>
            <span className={styles.counterNormal}>
              {selectedIds.length} {selectedIds.length === 1 ? 'categoría' : 'categorías'} seleccionada{selectedIds.length === 1 ? '' : 's'}
            </span>
            <button
              type="button"
              onClick={handleClearAll}
              className={styles.clearAll}
            >
              Limpiar
            </button>
          </div>
        )}
      </div>

      {/* Lista de categorías disponibles */}
      <div className={styles.availableContainer}>
        {loading ? (
          <div className={styles.loading}>
            <div className={styles.spinner}></div>
            <span>Cargando categorías...</span>
          </div>
        ) : filteredCategories.length === 0 ? (
          <div className={styles.empty}>
            <Folder size={32} />
            <span>{emptyMessage}</span>
          </div>
        ) : (
          <div className={styles.categoriesGrid}>
            {filteredCategories.map(category => {
              const isDisabled = maxSelections !== undefined && selectedIds.length >= maxSelections && !isSelected(category.id);
              return (
                <div
                  key={category.id}
                  className={`${styles.categoryItem} ${isSelected(category.id) ? styles.selected : ''} ${isDisabled ? styles.disabled : ''}`}
                  onClick={() => !isDisabled && handleToggleCategory(category.id)}
                >
                  <div className={styles.categoryIcon}>
                    {category.imageUrl ? (
                      <img
                        src={category.imageUrl}
                        alt={category.name}
                        className={styles.categoryImage}
                      />
                    ) : (
                      <Folder size={24} />
                    )}
                    {isSelected(category.id) && (
                      <div className={styles.selectedBadge}>
                        <Check size={16} />
                      </div>
                    )}
                  </div>
                  <div className={styles.categoryInfo}>
                    <h4 className={styles.categoryName}>{category.name}</h4>
                    <p className={styles.categoryDescription}>
                      {category.description || 'Sin descripción'}
                    </p>
                    {category.productCount !== undefined && (
                      <div className={styles.productCount}>
                        <Tag size={12} />
                        {category.productCount} productos
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default CategorySelectorVisual;
