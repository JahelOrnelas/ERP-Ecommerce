'use client';

import React, { useState, useEffect } from 'react';
import { ChevronRight, ChevronDown, FolderTree, FileText, Loader2 } from 'lucide-react';
import styles from './CategoryTreeView.module.css';

/**
 * Nodo individual del árbol
 */
const TreeNode = ({
  category,
  depth,
  isExpanded,
  isSelected,
  onToggle,
  onSelect,
  onLoadChildren,
  children,
}) => {
  const [loadingChildren, setLoadingChildren] = useState(false);
  
  const hasChildren = category.hasChildren || category.childrenCount > 0;

  const handleToggle = async (e) => {
    e.stopPropagation();

    if (!category.hasChildren) return;

    if (!isExpanded) {
      // Expandir y cargar hijos si no los tiene
      setLoadingChildren(true);
      await onLoadChildren(category.id);
      setLoadingChildren(false);
    }

    onToggle(category.id);
  };

  const handleSelect = async (e) => {
    // Si la categoría tiene hijos, también ejecutar el toggle
    if (hasChildren) {
      // Evitar que se ejecute dos veces si se hace clic en el botón
      if (e.target.closest(`.${styles.expandButton}`)) {
        return;
      }
      
      if (!isExpanded) {
        // Expandir y cargar hijos si no los tiene
        setLoadingChildren(true);
        await onLoadChildren(category.id);
        setLoadingChildren(false);
      }
      
      onToggle(category.id);
    }
    
    // Siempre ejecutar el select
    onSelect(category.id);
  };

  return (
    <div className={styles.treeNode}>
      <div
        className={`${styles.nodeContent} ${isSelected ? styles.selected : ''}`}
        style={{ paddingLeft: `${depth * 24 + 8}px` }}
        onClick={handleSelect}
      >
        {/* Expand/Collapse Button */}
        <button
          className={styles.expandButton}
          onClick={handleToggle}
          disabled={!hasChildren}
          aria-label={isExpanded ? 'Colapsar' : 'Expandir'}
        >
          {loadingChildren ? (
            <Loader2 size={16} className={styles.spinning} />
          ) : hasChildren ? (
            isExpanded ? (
              <ChevronDown size={16} />
            ) : (
              <ChevronRight size={16} />
            )
          ) : (
            <span className={styles.spacer} />
          )}
        </button>

        {/* Icon */}
        <div className={styles.nodeIcon}>
          {hasChildren ? (
            <FolderTree size={18} className={styles.folderIcon} />
          ) : (
            <FileText size={18} className={styles.fileIcon} />
          )}
        </div>

        {/* Label */}
        <span className={styles.nodeLabel}>{category.name}</span>

        {/* Badges */}
        {hasChildren && (
          <span className={styles.childrenBadge} title="Subcategorías">
            {category.childrenCount}
          </span>
        )}
        {category.productsCount > 0 && (
          <span className={styles.productsBadge} title="Productos">
            {category.productsCount}
          </span>
        )}
      </div>

      {/* Children */}
      {isExpanded && children && (
        <div className={styles.nodeChildren}>
          {children}
        </div>
      )}
    </div>
  );
};

/**
 * Componente principal del árbol
 */
const CategoryTreeView = ({
  categories = [],
  selectedId = null,
  expandedIds = new Set(),
  onSelect = () => { },
  onToggle = () => { },
  onLoadChildren = async () => { },
  loading = false,
  emptyMessage = 'No hay categorías',
}) => {
  // Función recursiva para renderizar nodos
  const renderNode = (category, depth = 0) => {
    const isExpanded = expandedIds.has(category.id);
    const isSelected = category.id === selectedId;

    // Obtener hijos de esta categoría
    const children = categories.filter(cat => cat.parentId === category.id);

    return (
      <TreeNode
        key={category.id}
        category={category}
        depth={depth}
        isExpanded={isExpanded}
        isSelected={isSelected}
        onToggle={onToggle}
        onSelect={onSelect}
        onLoadChildren={onLoadChildren}
      >
        {children.length > 0 && children.map(child => renderNode(child, depth + 1))}
      </TreeNode>
    );
  };

  // Obtener categorías raíz
  const rootCategories = categories.filter(cat => !cat.parentId);

  if (loading && rootCategories.length === 0) {
    return (
      <div className={styles.loadingContainer}>
        <Loader2 size={32} className={styles.spinning} />
        <p className={styles.loadingText}>Cargando categorías...</p>
      </div>
    );
  }

  if (rootCategories.length === 0) {
    return (
      <div className={styles.emptyContainer}>
        <FolderTree size={48} className={styles.emptyIcon} />
        <p className={styles.emptyText}>{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className={styles.treeView}>
      {rootCategories.map(category => renderNode(category, 0))}
    </div>
  );
};

export default CategoryTreeView;

