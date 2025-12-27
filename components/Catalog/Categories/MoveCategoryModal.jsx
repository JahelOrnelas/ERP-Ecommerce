'use client';

import React, { useState, useEffect } from 'react';
import { X, Move } from 'lucide-react';
import Button from '../../UI/Button/Button';
import CategoryTreeView from './CategoryTreeView';
import { useCategoryTree } from '../../../hooks/useCategoryTree';
import styles from './MoveCategoryModal.module.css';

const MoveCategoryModal = ({
  open = false,
  category = null,
  onClose = () => { },
  onSubmit = async () => { },
}) => {
  const {
    categories,
    rootCategories,
    expandedIds,
    loadRootCategories,
    loadChildren,
    toggleExpand,
  } = useCategoryTree();

  const [selectedParentId, setSelectedParentId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      loadRootCategories();
      setSelectedParentId(null);
      setError('');
    }
  }, [open, loadRootCategories]);

  const handleToggleExpand = async (categoryId) => {
    const wasExpanded = expandedIds.has(categoryId);

    if (!wasExpanded) {
      await loadChildren(categoryId);
    }

    toggleExpand(categoryId);
  };

  const handleSubmit = async () => {
    if (!category) return;

    try {
      setLoading(true);
      setError('');

      await onSubmit(selectedParentId);
      onClose();
    } catch (err) {
      setError(err.message || 'Error al mover categoría');
    } finally {
      setLoading(false);
    }
  };

  // Filtrar categorías: excluir la categoría actual y sus descendientes
  const filteredCategories = categories.filter(cat => {
    // No puede ser su propio hijo
    if (cat.id === category?.id) return false;
    // No puede ser movida a sus descendientes
    // (esto se valida en el backend también)
    return true;
  });

  if (!open || !category) return null;

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <h2 className={styles.modalTitle}>Mover Categoría</h2>
          <button onClick={onClose} className={styles.closeButton} aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>

        <div className={styles.modalBody}>
          <div className={styles.info}>
            <p className={styles.infoText}>
              Moviendo: <strong>{category.name}</strong>
            </p>
            <p className={styles.infoSubtext}>
              Selecciona la nueva categoría padre o deja sin seleccionar para mover a la raíz
            </p>
          </div>

          {error && <div className={styles.error}>{error}</div>}

          <div className={styles.treeContainer}>
            <div className={styles.treeOption} onClick={() => setSelectedParentId(null)}>
              <input
                type="radio"
                checked={selectedParentId === null}
                onChange={() => setSelectedParentId(null)}
                className={styles.radio}
              />
              <span>Raíz (sin categoría padre)</span>
            </div>

            <CategoryTreeView
              categories={filteredCategories}
              selectedId={selectedParentId}
              expandedIds={expandedIds}
              onSelect={setSelectedParentId}
              onToggle={handleToggleExpand}
              onLoadChildren={loadChildren}
              emptyMessage="No hay categorías disponibles"
            />
          </div>

          <div className={styles.modalFooter}>
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Cancelar
            </Button>
            <Button type="button" variant="primary" onClick={handleSubmit} disabled={loading}>
              <Move size={16} />
              {loading ? 'Moviendo...' : 'Mover Categoría'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MoveCategoryModal;

