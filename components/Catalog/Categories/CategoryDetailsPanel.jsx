'use client';

import React, { useState, useEffect } from 'react';
import {
  Edit,
  Trash2,
  Move,
  Plus,
  Package,
  FolderTree,
  Info,
  TrendingUp,
  Image as ImageIcon,
} from 'lucide-react';
import Card from '../../UI/Card/Card';
import Button from '../../UI/Button/Button';
import PermissionGate from '../../UI/PermissionGate/PermissionGate';
import ConfirmDialog from '../../UI/ConfirmDialog/ConfirmDialog';
import CategoryBreadcrumbs from './CategoryBreadcrumbs';
import CategoryImageModal from './CategoryImageModal';
import styles from './CategoryDetailsPanel.module.css';

const CategoryDetailsPanel = ({
  category,
  categories = [],
  onEdit = () => { },
  onDelete = () => { },
  onMove = () => { },
  onCreateChild = () => { },
  onNavigate = () => { },
  onCategoryUpdate = () => { },
}) => {
  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [currentCategory, setCurrentCategory] = useState(category);

  // Actualizar categoría local cuando cambia la prop
  useEffect(() => {
    setCurrentCategory(category);
  }, [category]);

  // Cargar productos de la categoría
  useEffect(() => {
    if (!category) {
      setProducts([]);
      return;
    }

    const loadProducts = async () => {
      try {
        setLoadingProducts(true);
        const response = await fetch(
          `/api/categories/${category.id}/products?includeDescendants=false`
        );
        const data = await response.json();

        if (response.ok) {
          setProducts(data.products.slice(0, 5)); // Solo primeros 5
        }
      } catch (error) {
        console.error('Error al cargar productos:', error);
      } finally {
        setLoadingProducts(false);
      }
    };

    loadProducts();
  }, [category]);

  const handleDelete = async () => {
    try {
      setDeleting(true);
      await onDelete(category);
      setConfirmDelete(false);
    } catch (error) {
      console.error('Error al eliminar:', error);
    } finally {
      setDeleting(false);
    }
  };

  const handleImageSave = (updatedCategory) => {
    setCurrentCategory(updatedCategory);
    if (onCategoryUpdate) {
      onCategoryUpdate(updatedCategory);
    }
  };

  const displayCategory = currentCategory || category;

  if (!displayCategory) {
    return (
      <div className={styles.emptyPanel}>
        <FolderTree size={64} className={styles.emptyIcon} />
        <h3 className={styles.emptyTitle}>Ninguna categoría seleccionada</h3>
        <p className={styles.emptyText}>
          Selecciona una categoría del árbol para ver sus detalles
        </p>
      </div>
    );
  }

  const canCreateChild = displayCategory.depth < 3; // Max depth 4 (0-indexed)

  return (
    <div className={styles.detailsPanel}>
      {/* Breadcrumbs */}
      {/* <CategoryBreadcrumbs
        categoryId={category.id}
        onNavigate={onNavigate}
      /> */}

      {/* Header */}
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <h2 className={styles.title}>{displayCategory.name}</h2>
          <p className={styles.subtitle}>{displayCategory.path}</p>
        </div>

        <div className={styles.actions}>
          <PermissionGate permission="CATEGORIES_CREATE">
            {canCreateChild && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onCreateChild(displayCategory)}
                title="Crear subcategoría"
              >
                <Plus size={16} />
                Subcategoría
              </Button>
            )}
          </PermissionGate>

          <PermissionGate permission="CATEGORIES_EDIT">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setImageModalOpen(true)}
              title="Gestionar imagen"
            >
              <ImageIcon size={16} />
              Imagen
            </Button>
          </PermissionGate>

          <PermissionGate permission="CATEGORIES_EDIT">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onEdit(displayCategory)}
              title="Editar categoría"
            >
              <Edit size={16} />
              Editar
            </Button>
          </PermissionGate>

          <PermissionGate permission="CATEGORIES_EDIT">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onMove(displayCategory)}
              title="Mover categoría"
            >
              <Move size={16} />
              Mover
            </Button>
          </PermissionGate>

          <PermissionGate permission="CATEGORIES_DELETE">
            <Button
              variant="danger"
              size="sm"
              onClick={() => setConfirmDelete(true)}
              title="Eliminar categoría"
            >
              <Trash2 size={16} />
            </Button>
          </PermissionGate>
        </div>
      </div>

      {/* Information Card */}
      <Card title="Información" icon={<Info size={18} />} className={styles.card}>
        {displayCategory.imageUrl && (
          <div className={styles.imageThumbnail}>
            <img 
              src={displayCategory.imageUrl} 
              alt={displayCategory.name}
              className={styles.thumbnailImage}
            />
          </div>
        )}
        <div className={styles.infoGrid}>
          <div className={styles.infoItem}>
            <span className={styles.infoLabel}>Ficha:</span>
            <span className={styles.infoValue}>{displayCategory.slug}</span>
          </div>
          <div className={styles.infoItem}>
            <span className={styles.infoLabel}>Nivel:</span>
            <span className={styles.infoValue}>{displayCategory.depth + 1}</span>
          </div>
          <div className={styles.infoItem}>
            <span className={styles.infoLabel}>Tipo:</span>
            <span className={styles.infoValue}>
              {displayCategory.isLeaf ? 'Solo productos' : 'Agrupadora'}
            </span>
          </div>
          <div className={styles.infoItem}>
            <span className={styles.infoLabel}>Categoría Padre:</span>
            <span className={styles.infoValue}>
              {displayCategory.parentId 
                ? (categories.find(cat => cat.id === displayCategory.parentId)?.name || 'N/A')
                : 'Es Principal'}
            </span>
          </div>
        </div>
      </Card>

      {/* Statistics Card */}
      <Card title="Estadísticas" icon={<TrendingUp size={18} />} className={styles.card}>
        <div className={styles.statsGrid}>
          <div className={styles.statItem}>
            <div className={styles.statValue}>{displayCategory.childrenCount || 0}</div>
            <div className={styles.statLabel}>Subcategorías</div>
          </div>
          <div className={styles.statItem}>
            <div className={styles.statValue}>{displayCategory.productsCount || 0}</div>
            <div className={styles.statLabel}>Productos directos</div>
          </div>
        </div>
      </Card>

      {/* Products Card */}
      {displayCategory.productsCount > 0 && (
        <Card 
          title="Productos" 
          subtitle="Solo los primeros 5"
          icon={<Package size={18} />} 
          className={styles.card}
        >
          {loadingProducts ? (
            <p className={styles.loadingText}>Cargando productos...</p>
          ) : products.length > 0 ? (
            <>
              <div className={styles.productsList}>
                {products.slice(0, 5).map((product) => (
                  <div key={product.id} className={styles.productItem}>
                    <span className={styles.productName}>{product.name}</span>
                    <span className={styles.productPrice}>
                      ${parseFloat(product.price).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
              {displayCategory.productsCount > 5 && (
                <p className={styles.moreProducts}>
                  Y {displayCategory.productsCount - 5} productos más...
                </p>
              )}
            </>
          ) : (
            <p className={styles.emptyProducts}>No hay productos en esta categoría</p>
          )}
        </Card>
      )}

      {/* Image Modal */}
      <CategoryImageModal
        isOpen={imageModalOpen}
        onClose={() => setImageModalOpen(false)}
        category={displayCategory}
        onSave={handleImageSave}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={confirmDelete}
        title="Eliminar Categoría"
        message={`¿Estás seguro de que deseas eliminar "${displayCategory.name}"? ${displayCategory.productsCount > 0
          ? `Los ${displayCategory.productsCount} productos quedarán sin categoría.`
          : ''
          } Esta acción no se puede deshacer.`}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
        confirmText="Eliminar"
        confirmVariant="danger"
        loading={deleting}
      />
    </div>
  );
};

export default CategoryDetailsPanel;

