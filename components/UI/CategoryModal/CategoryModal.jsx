import React, { useState, useEffect } from 'react';
import {
  X,
  Plus,
  Tag,
  Package,
  Search,
  Trash2,
  Edit2,
  Check,
  XCircle,
  Eye,
  EyeOff
} from 'lucide-react';
import Button from '../Button/Button';
import ConfirmDialog from '../ConfirmDialog/ConfirmDialog';
import styles from './CategoryModal.module.css';

const CategoryModal = ({
  isOpen,
  onClose,
  categories = [],
  onAddCategory,
  onEditCategory,
  onDeleteCategory,
  onToggleStatus,
  loading = false,
  error = null
}) => {
  const [newCategory, setNewCategory] = useState('');
  const [editingCategory, setEditingCategory] = useState(null);
  const [editValue, setEditValue] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [localLoading, setLocalLoading] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState({
    isOpen: false,
    category: null
  });

  // Filtrar categorías basado en la búsqueda
  const filteredCategories = categories.filter(category =>
    category.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Limpiar formulario cuando se abre/cierra el modal
  useEffect(() => {
    if (isOpen) {
      setNewCategory('');
      setEditingCategory(null);
      setEditValue('');
      setSearchTerm('');
    }
  }, [isOpen]);

  const handleAddCategory = async () => {
    if (!newCategory.trim()) return;

    setLocalLoading(true);
    try {
      await onAddCategory(newCategory.trim());
      setNewCategory('');
    } catch (error) {
      console.error('Error al añadir categoría:', error);
    } finally {
      setLocalLoading(false);
    }
  };

  const handleEditStart = (category) => {
    setEditingCategory(category.id);
    setEditValue(category.name);
  };

  const handleEditSave = async () => {
    if (!editValue.trim()) return;

    setLocalLoading(true);
    try {
      await onEditCategory(editingCategory, editValue.trim());
      setEditingCategory(null);
      setEditValue('');
    } catch (error) {
      console.error('Error al editar categoría:', error);
    } finally {
      setLocalLoading(false);
    }
  };

  const handleEditCancel = () => {
    setEditingCategory(null);
    setEditValue('');
  };

  const handleDeleteCategory = (category) => {
    setDeleteConfirm({
      isOpen: true,
      category: category
    });
  };

  const handleConfirmDelete = async () => {
    if (deleteConfirm.category) {
      setLocalLoading(true);
      try {
        await onDeleteCategory(deleteConfirm.category.id);
        setDeleteConfirm({
          isOpen: false,
          category: null
        });
      } catch (error) {
        console.error('Error al eliminar categoría:', error);
      } finally {
        setLocalLoading(false);
      }
    }
  };

  const handleCancelDelete = () => {
    setDeleteConfirm({
      isOpen: false,
      category: null
    });
  };

  const handleToggleStatus = async (category) => {
    if (onToggleStatus) {
      setLocalLoading(true);
      try {
        await onToggleStatus(category.id, category.status);
      } catch (error) {
        console.error('Error al cambiar estatus:', error);
      } finally {
        setLocalLoading(false);
      }
    }
  };

  const handleKeyPress = (e, action) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (action === 'add') {
        handleAddCategory();
      } else if (action === 'edit') {
        handleEditSave();
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        {/* Header del modal */}
        <div className={styles.header}>
          <div className={styles.headerContent}>
            <div className={styles.titleSection}>
              <div className={styles.titleIcon}>
                <Tag size={24} />
              </div>
              <div>
                <h2 className={styles.title}>Gestión de Categorías</h2>
                <p className={styles.subtitle}>
                  Administra las categorías de productos
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className={styles.closeButton}
              aria-label="Cerrar modal"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Contenido del modal */}
        <div className={styles.content}>
          {/* Sección de añadir nueva categoría */}
          <div className={styles.addSection}>
            <div className={styles.addHeader}>
              <h3 className={styles.sectionTitle}>Añadir Nueva Categoría</h3>
            </div>
            <div className={styles.addForm}>
              <div className={styles.inputGroup}>
                <input
                  type="text"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  onKeyPress={(e) => handleKeyPress(e, 'add')}
                  placeholder="Nombre de la nueva categoría..."
                  className={styles.categoryInput}
                  disabled={loading || localLoading}
                />
                <Button
                  onClick={handleAddCategory}
                  variant="primary"
                  icon={<Plus size={16} />}
                  disabled={!newCategory.trim() || loading || localLoading}
                  size="small"
                >
                  Añadir
                </Button>
              </div>
            </div>
          </div>

          {/* Sección de búsqueda */}
          <div className={styles.searchSection}>
            <div className={styles.searchBox}>
              <Search size={20} className={styles.searchIcon} />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar categorías..."
                className={styles.searchInput}
              />
            </div>
          </div>

          {/* Lista de categorías */}
          <div className={styles.categoriesSection}>
            <div className={styles.categoriesHeader}>
              <h3 className={styles.sectionTitle}>
                Categorías Existentes ({filteredCategories.length})
              </h3>
            </div>

            {filteredCategories.length === 0 ? (
              <div className={styles.emptyState}>
                <div className={styles.emptyIcon}>
                  <Package size={48} />
                </div>
                <h4>No hay categorías</h4>
                <p>
                  {searchTerm
                    ? 'No se encontraron categorías con ese nombre'
                    : 'Añade tu primera categoría para comenzar'
                  }
                </p>
              </div>
            ) : (
              <div className={styles.categoriesList}>
                {filteredCategories.map((category) => (
                  <div key={category.id} className={styles.categoryItem}>
                    <div className={styles.categoryInfo}>
                      <div className={styles.categoryIcon}>
                        <Tag size={16} />
                      </div>

                      {editingCategory === category.id ? (
                        <div className={styles.editForm}>
                          <input
                            type="text"
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onKeyPress={(e) => handleKeyPress(e, 'edit')}
                            className={styles.editInput}
                            autoFocus
                            disabled={loading || localLoading}
                          />
                          <div className={styles.editActions}>
                            <button
                              onClick={handleEditSave}
                              className={styles.saveButton}
                              disabled={!editValue.trim() || loading || localLoading}
                              title="Guardar"
                            >
                              <Check size={16} />
                            </button>
                            <button
                              onClick={handleEditCancel}
                              className={styles.cancelButton}
                              disabled={loading || localLoading}
                              title="Cancelar"
                            >
                              <XCircle size={16} />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className={styles.categoryDetails}>
                          <div className={styles.categoryHeader}>
                            <span className={styles.categoryName}>{category.name}</span>
                            <span className={`${styles.statusBadge} ${styles[`status${category.status?.charAt(0).toUpperCase() + category.status?.slice(1)}`]}`}>
                              {category.status === 'activo' ? 'Activo' : category.status === 'archivado' ? 'Archivado' : 'Inactivo'}
                            </span>
                          </div>
                          <div className={styles.categoryStats}>
                            <span className={styles.productCount}>
                              <Package size={14} />
                              {category.productCount} productos
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {editingCategory !== category.id && (
                      <div className={styles.categoryActions}>
                        {onToggleStatus && (
                          <button
                            onClick={() => handleToggleStatus(category)}
                            className={`${styles.actionButton} ${styles.toggleButton}`}
                            title={`${category.status === 'activo' ? 'Archivar' : 'Activar'} categoría`}
                            disabled={loading || localLoading}
                          >
                            {category.status === 'activo' ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        )}
                        <button
                          onClick={() => handleEditStart(category)}
                          className={styles.actionButton}
                          title="Editar categoría"
                          disabled={loading || localLoading}
                        >
                          <Edit2 size={16} />
                        </button>
                        {category.productCount === 0 && (
                          <button
                            onClick={() => handleDeleteCategory(category)}
                            className={`${styles.actionButton} ${styles.deleteButton}`}
                            title="Eliminar categoría"
                            disabled={loading || localLoading}
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer del modal */}
        <div className={styles.footer}>
          <div className={styles.footerInfo}>
            <span className={styles.infoText}>
              Total: {categories.length} categorías
            </span>
          </div>
          <div className={styles.footerActions}>
            <Button
              onClick={onClose}
              variant="secondary"
            >
              Cerrar
            </Button>
          </div>
        </div>
      </div>

      {/* Diálogo de confirmación para eliminar categoría */}
      <ConfirmDialog
        isOpen={deleteConfirm.isOpen}
        onClose={handleCancelDelete}
        onConfirm={handleConfirmDelete}
        title="Eliminar Categoría"
        message={`¿Estás seguro de que deseas eliminar la categoría "${deleteConfirm.category?.name}"? Los productos asociados no se eliminarán.`}
        confirmText="Eliminar"
        cancelText="Cancelar"
        variant="danger"
      />
    </div>
  );
};

export default CategoryModal;
