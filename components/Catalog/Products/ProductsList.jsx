'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Package, TrendingUp, AlertTriangle, Edit, Trash2, Plus, Eye, Upload } from 'lucide-react';
import KPIsSlide from '../../UI/KPIsSlide/KPIsSlide';
import DataTable from '../../Tabla/DataTable';
import Avatar from '../../UI/Avatar/Avatar';
import PermissionGate from '../../UI/PermissionGate/PermissionGate';
import ConfirmDialog from '../../UI/ConfirmDialog/ConfirmDialog';
import ProductImportModal from './ProductImportModal';
import { useProducts } from '../../../hooks/useProducts';
import { usePermissions } from '../../../hooks/usePermissions';
import { useNavigationContext } from '../../MenuLayout/context/NavigationContext';
import styles from './ProductsList.module.css';

const ProductsList = () => {
  const { hasPermission } = usePermissions();
  const navigation = useNavigationContext();
  const [showImportModal, setShowImportModal] = useState(false);
  const [clearSelection, setClearSelection] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState({
    open: false,
    title: '',
    message: '',
    type: null, // 'single' o 'bulk'
    items: null
  });

  // Usar el hook de productos
  const {
    products,
    loading,
    error,
    deleteProduct,
    bulkDeleteProducts,
    refetch
  } = useProducts({ autoFetch: true });

  // Escuchar eventos de actualización de productos
  useEffect(() => {
    const handleProductsUpdated = () => {
      refetch();
    };

    window.addEventListener('productsUpdated', handleProductsUpdated);
    return () => {
      window.removeEventListener('productsUpdated', handleProductsUpdated);
    };
  }, [refetch]);


  // Usar solo productos reales
  const displayProducts = products;

  // Calcular KPIs
  const kpis = useMemo(() => {
    const totalProducts = displayProducts.length;
    const activeProducts = displayProducts.filter(p => p.isActive).length;
    const lowStockProducts = displayProducts.filter(p => {
      const stock = parseFloat(p.stock || 0);
      const minStock = parseFloat(p.minStock || 5);
      return stock > 0 && stock <= minStock;
    }).length;

    return [
      {
        label: 'Total de Productos',
        value: totalProducts,
        icon: <Package size={28} />,
        color: 'primary',
        subtitle: `${activeProducts} activos`
      },
      {
        label: 'Bajo Stock',
        value: lowStockProducts,
        icon: <AlertTriangle size={28} />,
        color: 'warning',
        subtitle: 'Requieren atención'
      },
      {
        label: 'Categorías',
        value: new Set(displayProducts.map(p => p.category?.name).filter(Boolean)).size,
        icon: <TrendingUp size={28} />,
        color: 'success',
        subtitle: 'Diferentes categorías'
      }
    ];
  }, [displayProducts]);

  // Obtener categorías únicas para filtros
  const categories = useMemo(() => {
    const uniqueCategories = [...new Set(displayProducts.map(p => p.category?.name).filter(Boolean))];
    return uniqueCategories.map(cat => ({ value: cat, label: cat }));
  }, [displayProducts]);

  // Configuración de columnas
  const columns = [
    {
      key: 'product',
      label: 'Producto',
      accessor: 'name',
      sortable: true,
      width: '40%',
      render: (value, item) => (
        <div className={styles.productCell}>
          <Avatar
            src={
              item.productImages && item.productImages.length > 0
                ? item.productImages[0].imageUrl
                : item.imageUrl
            }
            name={value}
            size="md"
            variant="rounded"
          />
          <div className={styles.productInfo}>
            <span className={styles.productName}>{value}</span>
            <span className={styles.productCategory}>{item.category?.name || item.category || 'Sin categoría'}</span>
          </div>
        </div>
      )
    },
    {
      key: 'stock',
      label: 'Stock',
      accessor: 'stock',
      sortable: true,
      align: 'center',
      width: '15%',
      render: (value, item) => {
        const stock = parseFloat(value || 0);
        const minStock = parseFloat(item.minStock || 5);
        return (
          <span className={`${styles.stockBadge} ${stock === 0 ? styles.outOfStock :
            stock <= minStock ? styles.lowStock :
              styles.inStock
            }`}>
            {stock}
          </span>
        );
      }
    },
    {
      key: 'price',
      label: 'Precio',
      accessor: 'price',
      sortable: true,
      align: 'right',
      width: '15%',
      render: (value) => {
        const price = typeof value === 'number' ? value : parseFloat(value || 0);
        return <span className={styles.price}>${price.toFixed(2)}</span>;
      }
    }
  ];

  // Configuración de filtros
  const filters = [
    {
      key: 'category',
      label: 'Categoría',
      type: 'select',
      options: categories,
      filterFunction: (item, value) => {
        if (!value) return true;
        const categoryName = item.category?.name || item.category;
        return categoryName === value;
      }
    },
    {
      key: 'status',
      label: 'Estado',
      type: 'select',
      options: [
        { value: 'active', label: 'Activo' },
        { value: 'inactive', label: 'Inactivo' }
      ],
      filterFunction: (item, value) => {
        if (!value) return true;
        const isActive = item.isActive !== undefined ? item.isActive : (item.status === 'active');
        return value === 'active' ? isActive : !isActive;
      }
    },
    {
      key: 'stock_level',
      label: 'Nivel de Stock',
      type: 'select',
      options: [
        { value: 'all', label: 'Todos' },
        { value: 'low', label: 'Bajo Stock (≤5)' },
        { value: 'out', label: 'Sin Stock' },
        { value: 'available', label: 'Disponible (>5)' }
      ],
      filterFunction: (item, value) => {
        if (!value || value === 'all') return true;
        const stock = parseFloat(item.stock || 0);
        const minStock = parseFloat(item.minStock || 5);
        if (value === 'out') return stock === 0;
        if (value === 'low') return stock > 0 && stock <= minStock;
        if (value === 'available') return stock > minStock;
        return true;
      }
    },
    {
      key: 'price_range',
      label: 'Rango de Precio',
      type: 'range',
      filterFunction: (item, value) => {
        if (!value) return true;
        const { min, max } = value;
        const price = typeof item.price === 'number' ? item.price : parseFloat(item.price || 0);
        if (min && price < parseFloat(min)) return false;
        if (max && price > parseFloat(max)) return false;
        return true;
      }
    }
  ];

  const handleAddProduct = () => {
    if (!hasPermission('PRODUCTS_CREATE')) {
      if (window.uiAlert?.warning) {
        window.uiAlert.warning('Sin permisos', 'No tienes permiso para crear productos.');
      }
      return;
    }
    navigation.navegarAPantallaPorId('product-form', { mode: 'create' });
  };

  const handleOpenImport = () => {
    if (!hasPermission('PRODUCTS_CREATE')) {
      if (window.uiAlert?.warning) {
        window.uiAlert.warning('Sin permisos', 'No tienes permiso para importar productos.');
      }
      return;
    }
    setShowImportModal(true);
  };

  const handleImportComplete = (result) => {
    // Refrescar la lista de productos
    refetch();
    
    // Mostrar mensaje de éxito si hay productos importados
    if (result?.successful > 0 && window.uiAlert?.success) {
      window.uiAlert.success(
        'Importación completada',
        `Se importaron ${result.successful} productos correctamente.`
      );
    }
  };

  const handleEditProduct = async (product) => {
    if (!hasPermission('PRODUCTS_EDIT')) {
      if (window.uiAlert?.warning) {
        window.uiAlert.warning('Sin permisos', 'No tienes permiso para editar productos.');
      }
      return;
    }
    
    // Navegar al formulario con el ID del producto
    navigation.navegarAPantallaPorId('product-form', { 
      mode: 'edit', 
      productId: product.id 
    });
  };

  const handleDeleteProduct = (product) => {
    if (!hasPermission('PRODUCTS_DELETE')) {
      if (window.uiAlert?.warning) {
        window.uiAlert.warning('Sin permisos', 'No tienes permiso para eliminar productos.');
      }
      return;
    }
    setConfirmDialog({
      open: true,
      title: 'Eliminar Producto',
      message: `¿Estás seguro de eliminar el producto "${product.name}"? Esta acción no se puede deshacer.`,
      type: 'single',
      items: [product]
    });
  };

  const handleBulkDelete = (selectedProducts) => {
    if (!hasPermission('PRODUCTS_DELETE')) {
      if (window.uiAlert?.warning) {
        window.uiAlert.warning('Sin permisos', 'No tienes permiso para eliminar productos.');
      }
      return;
    }
    setConfirmDialog({
      open: true,
      title: 'Eliminar Productos',
      message: `¿Estás seguro de eliminar ${selectedProducts.length} productos seleccionados? Esta acción no se puede deshacer.`,
      type: 'bulk',
      items: selectedProducts
    });
  };

  const handleViewProduct = (product) => {
    navigation.navegarAPantallaPorId('product-details', { 
      productId: product.id 
    });
  };

  const handleConfirmDelete = async () => {
    try {
      const { type, items } = confirmDialog;

      if (type === 'single') {
        await deleteProduct(items[0].id);
      } else if (type === 'bulk') {
        const productIds = items.map(p => p.id);
        const result = await bulkDeleteProducts(productIds);

        // Mostrar información sobre productos que no se pudieron eliminar
        if (result.results.failed.length > 0) {
          const failedNames = result.results.failed.map(f => f.name || f.id).join(', ');
          console.warn(`No se pudieron eliminar: ${failedNames}`);
          // Aquí podrías mostrar un toast o modal con los productos que fallaron
        }

        // Limpiar selección después de eliminar
        setClearSelection(true);
        setTimeout(() => setClearSelection(false), 100);
      }

      // Disparar evento para que el POS actualice su catálogo y el uso del plan
      const event = new CustomEvent('productsUpdated');
      window.dispatchEvent(event);
      window.dispatchEvent(new CustomEvent('planUsageUpdate'));
    } catch (error) {
      console.error('Error deleting products:', error);
      // Aquí podrías mostrar un toast o alert más elegante
    } finally {
      setConfirmDialog({
        open: false,
        title: '',
        message: '',
        type: null,
        items: null
      });
    }
  };

  const handleCancelDelete = () => {
    setConfirmDialog({
      open: false,
      title: '',
      message: '',
      type: null,
      items: null
    });
  };

  // Render custom actions
  const renderActions = (item) => (
    <div className={styles.rowActions}>
      <PermissionGate permission="PRODUCTS_VIEW">
        <button
          onClick={() => handleViewProduct(item)}
          className={`${styles.actionButton} ${styles.viewButton}`}
          title="Ver Detalles"
        >
          <Eye size={16} />
        </button>
      </PermissionGate>
      <PermissionGate permission="PRODUCTS_EDIT">
        <button
          onClick={() => handleEditProduct(item)}
          className={styles.actionButton}
          title="Editar"
        >
          <Edit size={16} />
        </button>
      </PermissionGate>
      <PermissionGate permission="PRODUCTS_DELETE">
        <button
          onClick={() => handleDeleteProduct(item)}
          className={`${styles.actionButton} ${styles.deleteAction}`}
          title="Eliminar"
        >
          <Trash2 size={16} />
        </button>
      </PermissionGate>
    </div>
  );

  return (
    <PermissionGate permission="PRODUCTS_VIEW">
      <div className={styles.container}>
        {/* Mostrar error si existe */}
        {error && (
          <div className={styles.errorBanner}>
            Error al cargar productos: {error}
          </div>
        )}

        {/* KPIs Section */}
        <div className={styles.kpisSection}>
          <h2 className={styles.sectionTitle}>Resumen de Productos</h2>
          <KPIsSlide kpis={kpis} size="md" loading={loading} />
        </div>

        {/* Products Table */}
        <DataTable
          data={displayProducts}
          columns={columns}
          title="Gestión de Productos"
          subtitle="Administra el catálogo completo de productos"
          filters={filters}
          onAdd={hasPermission('PRODUCTS_CREATE') ? handleAddProduct : undefined}
          onBulkDelete={hasPermission('PRODUCTS_DELETE') ? handleBulkDelete : undefined}
          addButtonText="Agregar Producto"
          headerActions={
            hasPermission('PRODUCTS_IMPORT') ? (
              <PermissionGate permission="PRODUCTS_IMPORT">
                <button
                  onClick={handleOpenImport}
                  className={styles.importButton}
                  title="Importar productos desde Excel o CSV"
                >
                  <Upload size={18} />
                  <span>Importar productos</span>
                </button>
              </PermissionGate>
            ) : null
          }
          renderActions={renderActions}
          enableSearch={true}
          searchPlaceholder="Buscar productos por nombre, SKU o código de barras..."
          emptyMessage="No hay productos registrados en el sistema"
          loading={loading}
          infiniteScroll={true}
          itemKey="id"
          enableSelection={hasPermission('PRODUCTS_DELETE')}
          clearSelection={clearSelection}
        />
        <ConfirmDialog
          open={confirmDialog.open}
          title={confirmDialog.title}
          message={confirmDialog.message}
          onConfirm={handleConfirmDelete}
          onCancel={handleCancelDelete}
          variant="danger"
        />

        {/* Product Import Modal */}
        <ProductImportModal
          isOpen={showImportModal}
          onClose={() => setShowImportModal(false)}
          onImportComplete={handleImportComplete}
        />
      </div>
    </PermissionGate>
  );
};

export default ProductsList;

