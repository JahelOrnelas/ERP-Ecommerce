'use client';

import React, { useState } from 'react';
import {
  Edit,
  Trash2,
  Eye,
  EyeOff
} from 'lucide-react';
import Button from '../../UI/Button/Button';
import ConfirmDialog from '../../UI/ConfirmDialog/ConfirmDialog';
import { usePermissions } from '@/hooks/usePermissions';
import { useGlobalToast } from '@/contexts/ToastContext';
import { useNavigationContext } from '../../MenuLayout/context/NavigationContext';
import styles from './ProductActionsBar.module.css';

const ProductActionsBar = ({
  product,
  onEdit,
  onToggleActive,
  onDelete,
  loading = false
}) => {
  const { hasPermission } = usePermissions();
  const { showError, showSuccess } = useGlobalToast();
  const navigation = useNavigationContext();
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isToggling, setIsToggling] = useState(false);

  if (!product) return null;

  const canEdit = hasPermission('PRODUCTS_EDIT');
  const canDelete = hasPermission('PRODUCTS_DELETE');

  // Manejar edición
  const handleEdit = () => {
    if (onEdit) {
      onEdit();
    } else {
      // Navegar al formulario de edición del producto
      navigation.navegarAPantallaPorId('product-form', {
        productId: product.id,
        mode: 'edit'
      });
    }
  };

  // Manejar toggle de estado activo/inactivo
  const handleToggleActive = async () => {
    if (!onToggleActive) return;
    
    setIsToggling(true);
    try {
      await onToggleActive(!product.isActive);
      showSuccess(
        'Estado actualizado',
        `El producto ha sido ${product.isActive ? 'desactivado' : 'activado'} correctamente`
      );
    } catch (error) {
      showError('Error', 'No se pudo cambiar el estado del producto');
      console.error('Error toggling product status:', error);
    } finally {
      setIsToggling(false);
    }
  };

  // Manejar eliminación
  const handleDeleteClick = () => {
    setShowDeleteDialog(true);
  };

  const handleConfirmDelete = async () => {
    if (!onDelete) return;
    
    setIsDeleting(true);
    try {
      await onDelete();
      showSuccess('Producto eliminado', 'El producto ha sido eliminado correctamente');
      setShowDeleteDialog(false);
    } catch (error) {
      showError('Error', error.message || 'No se pudo eliminar el producto');
      console.error('Error deleting product:', error);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <div className={styles.actionsBar}>
        <div className={styles.actionsGroup}>
          {/* Acciones principales */}
          {canEdit && (
            <>
              <Button
                variant="outline"
                size="medium"
                onClick={handleEdit}
                icon={<Edit size={18} />}
                disabled={loading}
              >
                Editar Producto
              </Button>

              <Button
                variant="outline"
                size="medium"
                onClick={handleToggleActive}
                icon={product.isActive ? <EyeOff size={18} /> : <Eye size={18} />}
                disabled={loading || isToggling}
                loading={isToggling}
                style={{
                  borderColor: product.isActive ? 'var(--md-warning-300)' : 'var(--md-success-300)',
                  color: product.isActive ? 'var(--md-warning-600)' : 'var(--md-success-600)'
                }}
                onMouseEnter={(e) => {
                  if (product.isActive) {
                    e.currentTarget.style.backgroundColor = 'var(--md-warning-50)';
                    e.currentTarget.style.borderColor = 'var(--md-warning-500)';
                    e.currentTarget.style.color = 'var(--md-warning-700)';
                  } else {
                    e.currentTarget.style.backgroundColor = 'var(--md-success-50)';
                    e.currentTarget.style.borderColor = 'var(--md-success-500)';
                    e.currentTarget.style.color = 'var(--md-success-700)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (product.isActive) {
                    e.currentTarget.style.backgroundColor = '';
                    e.currentTarget.style.borderColor = 'var(--md-warning-300)';
                    e.currentTarget.style.color = 'var(--md-warning-600)';
                  } else {
                    e.currentTarget.style.backgroundColor = '';
                    e.currentTarget.style.borderColor = 'var(--md-success-300)';
                    e.currentTarget.style.color = 'var(--md-success-600)';
                  }
                }}
              >
                {product.isActive ? 'Desactivar' : 'Activar'}
              </Button>
            </>
          )}

          {canDelete && (
            <Button
              variant="outline"
              size="medium"
              onClick={handleDeleteClick}
              icon={<Trash2 size={18} />}
              disabled={loading || isDeleting}
              style={{
                borderColor: 'var(--md-error-300)',
                color: 'var(--md-error-600)'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = 'var(--md-error-50)';
                e.currentTarget.style.borderColor = 'var(--md-error-500)';
                e.currentTarget.style.color = 'var(--md-error-700)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '';
                e.currentTarget.style.borderColor = 'var(--md-error-300)';
                e.currentTarget.style.color = 'var(--md-error-600)';
              }}
            >
              Eliminar
            </Button>
          )}
        </div>
      </div>

      {/* Dialog de Confirmación de Eliminación */}
      <ConfirmDialog
        open={showDeleteDialog}
        title="Eliminar Producto"
        message={`¿Estás seguro de eliminar el producto "${product.name}"? Esta acción no se puede deshacer.`}
        onConfirm={handleConfirmDelete}
        onCancel={() => setShowDeleteDialog(false)}
        variant="danger"
        loading={isDeleting}
      />
    </>
  );
};

export default ProductActionsBar;

