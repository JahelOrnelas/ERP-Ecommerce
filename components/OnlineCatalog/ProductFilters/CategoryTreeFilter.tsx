import React, { useState } from 'react';
import { ChevronRight, ChevronDown } from 'lucide-react';
import styles from './CategoryTreeFilter.module.css';

interface CategoryNode {
  id: string;
  name: string;
  slug: string;
  depth: number;
  productCount: number;
  children: CategoryNode[];
}

interface CategoryTreeFilterProps {
  categories: CategoryNode[];
  selectedCategoryId: string | null;
  onSelectCategory: (categoryId: string | null) => void;
}

export const CategoryTreeFilter: React.FC<CategoryTreeFilterProps> = ({
  categories,
  selectedCategoryId,
  onSelectCategory
}) => {
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());

  const toggleExpanded = (categoryId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newExpanded = new Set(expandedCategories);
    if (newExpanded.has(categoryId)) {
      newExpanded.delete(categoryId);
    } else {
      newExpanded.add(categoryId);
    }
    setExpandedCategories(newExpanded);
  };

  const handleSelectCategory = (categoryId: string) => {
    if (selectedCategoryId === categoryId) {
      onSelectCategory(null); // Deseleccionar si ya está seleccionado
    } else {
      onSelectCategory(categoryId);
    }
  };

  const renderCategoryNode = (category: CategoryNode, depth: number = 0) => {
    const hasChildren = category.children.length > 0;
    const isExpanded = expandedCategories.has(category.id);
    const isSelected = selectedCategoryId === category.id;

    return (
      <div key={category.id} className={styles.categoryNode}>
        <div
          className={`${styles.categoryItem} ${isSelected ? styles.selected : ''}`}
          style={{ paddingLeft: `${depth * 20 + 8}px` }}
          onClick={() => handleSelectCategory(category.id)}
        >
          {hasChildren && (
            <button
              className={styles.expandButton}
              onClick={(e) => toggleExpanded(category.id, e)}
              aria-label={isExpanded ? 'Colapsar' : 'Expandir'}
            >
              {isExpanded ? (
                <ChevronDown size={16} />
              ) : (
                <ChevronRight size={16} />
              )}
            </button>
          )}

          <span className={styles.categoryName}>{category.name}</span>

          {category.productCount > 0 && (
            <span className={styles.productCount}>
              ({category.productCount})
            </span>
          )}
        </div>

        {hasChildren && isExpanded && (
          <div className={styles.children}>
            {category.children.map(child => renderCategoryNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  if (categories.length === 0) {
    return (
      <div className={styles.emptyState}>
        <p>No hay categorías disponibles</p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h4>Categorías</h4>
        {selectedCategoryId && (
          <button
            className={styles.clearButton}
            onClick={() => onSelectCategory(null)}
          >
            Limpiar
          </button>
        )}
      </div>

      <div className={styles.tree}>
        {categories.map(category => renderCategoryNode(category, 0))}
      </div>
    </div>
  );
};

