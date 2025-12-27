'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { FolderTree, Plus, Layers } from 'lucide-react';
import PermissionGate from '../../UI/PermissionGate/PermissionGate';
import Button from '../../UI/Button/Button';
import KPIsSlide from '../../UI/KPIsSlide/KPIsSlide';
import DynamicAlert from '../../UI/DynamicAlert/DynamicAlert';
import CategoryTreeView from './CategoryTreeView';
import CategoryDetailsPanel from './CategoryDetailsPanel';
import CategorySearchInput from './CategorySearchInput';
import CategoryFormModal from './CategoryFormModal';
import MoveCategoryModal from './MoveCategoryModal';
import { useCategoryTree } from '../../../hooks/useCategoryTree';
import { usePermissions } from '../../../hooks/usePermissions';
import styles from './CategoriesList.module.css';

const CategoriesList = () => {
  const { hasPermission } = usePermissions();
  const {
    categories,
    rootCategories,
    expandedIds,
    selectedId,
    loading,
    error,
    loadRootCategories,
    loadChildren,
    toggleExpand,
    selectCategory,
    createCategory,
    updateCategory,
    deleteCategory,
    moveCategory,
    searchCategories,
    getCategoryById,
    refreshCategory,
  } = useCategoryTree();

  const [showFormModal, setShowFormModal] = useState(false);
  const [showMoveModal, setShowMoveModal] = useState(false);
  const [formMode, setFormMode] = useState('create'); // 'create' | 'edit'
  const [formData, setFormData] = useState(null);
  const [alert, setAlert] = useState({ show: false, type: '', message: '' });

  // Cargar categorías raíz al montar
  useEffect(() => {
    loadRootCategories();
  }, [loadRootCategories]);

  // Calcular KPIs
  const kpis = useMemo(() => {
    const totalCategories = categories.length;
    const maxDepth = categories.length > 0
      ? Math.max(...categories.map(c => c.depth)) + 1
      : 0;
    const categoriesWithProducts = categories.filter(c => c.productsCount > 0).length;

    return [
      {
        label: 'Total Categorías',
        value: totalCategories,
        icon: <FolderTree size={28} />,
        color: 'primary',
        subtitle: `${categoriesWithProducts} con productos`,
      },
      {
        label: 'Niveles Usados',
        value: maxDepth,
        icon: <Layers size={28} />,
        color: 'secondary',
        subtitle: 'De 4 niveles máximo',
      },
    ];
  }, [categories]);

  // Handlers
  const handleAddRoot = () => {
    if (!hasPermission('CATEGORIES_CREATE')) {
      if (window.uiAlert?.warning) {
        window.uiAlert.warning('Sin permisos', 'No tienes permiso para crear categorías.');
      }
      return;
    }
    setFormMode('create');
    setFormData({ parentId: null });
    setShowFormModal(true);
  };

  const handleAddChild = (parentCategory) => {
    if (!hasPermission('CATEGORIES_CREATE')) {
      if (window.uiAlert?.warning) {
        window.uiAlert.warning('Sin permisos', 'No tienes permiso para crear categorías.');
      }
      return;
    }
    setFormMode('create');
    setFormData({ parentId: parentCategory.id });
    setShowFormModal(true);
  };

  const handleEdit = (category) => {
    if (!hasPermission('CATEGORIES_EDIT')) {
      if (window.uiAlert?.warning) {
        window.uiAlert.warning('Sin permisos', 'No tienes permiso para editar categorías.');
      }
      return;
    }
    setFormMode('edit');
    setFormData(category);
    setShowFormModal(true);
  };

  const handleDelete = async (category) => {
    if (!hasPermission('CATEGORIES_DELETE')) {
      if (window.uiAlert?.warning) {
        window.uiAlert.warning('Sin permisos', 'No tienes permiso para eliminar categorías.');
      }
      return;
    }
    try {
      const result = await deleteCategory(category.id);
      setAlert({
        show: true,
        type: 'success',
        message: result.message || 'Categoría eliminada exitosamente',
      });
      // Disparar evento para actualizar uso del plan
      window.dispatchEvent(new CustomEvent('categoriesUpdated'));
      window.dispatchEvent(new CustomEvent('planUsageUpdate'));
      // Recargar raíces
      await loadRootCategories();
    } catch (error) {
      setAlert({
        show: true,
        type: 'error',
        message: error.message || 'Error al eliminar categoría',
      });
    }
  };

  const handleMove = (category) => {
    setFormData(category);
    setShowMoveModal(true);
  };

  const handleFormSubmit = async (data) => {
    if (formMode === 'create') {
      const result = await createCategory(data);
      setAlert({
        show: true,
        type: 'success',
        message: result.message || 'Categoría creada exitosamente',
      });
      // Disparar evento para actualizar uso del plan
      window.dispatchEvent(new CustomEvent('categoriesUpdated'));
      window.dispatchEvent(new CustomEvent('planUsageUpdate'));
      await loadRootCategories();
    } else {
      const result = await updateCategory(formData.id, data);
      setAlert({
        show: true,
        type: 'success',
        message: result.message || 'Categoría actualizada exitosamente',
      });
      await refreshCategory(formData.id);
    }
  };

  const handleMoveSubmit = async (newParentId) => {
    const result = await moveCategory(formData.id, newParentId);
    setAlert({
      show: true,
      type: 'success',
      message: result.message || 'Categoría movida exitosamente',
    });
    await loadRootCategories();
  };

  const handleToggleExpand = async (categoryId) => {
    const wasExpanded = expandedIds.has(categoryId);

    if (!wasExpanded) {
      // Al expandir, cargar hijos
      await loadChildren(categoryId);
    }

    toggleExpand(categoryId);
  };

  const handleSelectCategory = (categoryId) => {
    selectCategory(categoryId);
  };

  const handleSearchSelect = (result) => {
    // Expandir el árbol hasta la categoría seleccionada
    if (result.breadcrumbs && result.breadcrumbs.length > 0) {
      result.breadcrumbs.forEach(crumb => {
        if (!expandedIds.has(crumb.id)) {
          handleToggleExpand(crumb.id);
        }
      });
    }
    // Seleccionar la categoría
    selectCategory(result.id);
  };

  const selectedCategory = selectedId ? getCategoryById(selectedId) : null;

  return (
    <PermissionGate permission="CATEGORIES_VIEW">
      <div className={styles.container}>
        {/* KPIs Section */}
        <div className={styles.kpisSection}>
          <h2 className={styles.sectionTitle}>Resumen de Categorías</h2>
          <KPIsSlide kpis={kpis} size="md" loading={loading && rootCategories.length === 0} />
        </div>

        {/* Main Content */}
        <div className={styles.mainContent}>
          {/* Header */}
          <div className={styles.header}>
            <div className={styles.titleSection}>
              <h1 className={styles.title}>Gestión de Categorías</h1>
              <p className={styles.subtitle}>
                Organiza tus productos en hasta 4 niveles de categorías
              </p>
            </div>

            <PermissionGate permission="CATEGORIES_CREATE">
              <Button
                variant="primary"
                size="medium"
                onClick={handleAddRoot}
                className={styles.addButton}
              >
                <Plus size={18} />
                Nueva Categoría
              </Button>
            </PermissionGate>
          </div>

          {/* Search */}
          <div className={styles.searchSection}>
            <CategorySearchInput
              onSelect={handleSearchSelect}
              onSearch={searchCategories}
              placeholder="Buscar categorías por nombre o ruta..."
            />
          </div>

          {/* Content Grid */}
          <div className={styles.contentGrid}>
            {/* Tree View */}
            <div className={styles.treeSection}>
              <div className={styles.treeSectionHeader}>
                <h3 className={styles.treeSectionTitle}>Árbol de Categorías</h3>
              </div>
              <CategoryTreeView
                categories={categories}
                selectedId={selectedId}
                expandedIds={expandedIds}
                onSelect={handleSelectCategory}
                onToggle={handleToggleExpand}
                onLoadChildren={loadChildren}
                loading={loading && rootCategories.length === 0}
                emptyMessage="No hay categorías. Crea la primera categoría para empezar."
              />
            </div>

            {/* Details Panel */}
            <div className={styles.detailsSection}>
              <CategoryDetailsPanel
                category={selectedCategory}
                categories={categories}
                onEdit={handleEdit}
                onDelete={handleDelete}
                onMove={handleMove}
                onCreateChild={handleAddChild}
                onNavigate={selectCategory}
                onCategoryUpdate={(updatedCategory) => {
                  // Actualizar la categoría en el árbol
                  refreshCategory(updatedCategory.id);
                }}
              />
            </div>
          </div>
        </div>

        {/* Alert */}
        <DynamicAlert
          show={alert.show}
          type={alert.type}
          message={alert.message}
          onClose={() => setAlert({ ...alert, show: false })}
          autoClose={true}
          duration={4000}
        />

        {/* Modals */}
        <CategoryFormModal
          open={showFormModal}
          mode={formMode}
          category={formMode === 'edit' ? formData : null}
          parentId={formMode === 'create' ? formData?.parentId : null}
          onClose={() => setShowFormModal(false)}
          onSubmit={handleFormSubmit}
        />

        <MoveCategoryModal
          open={showMoveModal}
          category={formData}
          onClose={() => setShowMoveModal(false)}
          onSubmit={handleMoveSubmit}
        />
      </div>
    </PermissionGate>
  );
};

export default CategoriesList;
