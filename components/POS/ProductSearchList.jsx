'use client';

import { Search, Plus, Package, AlertCircle } from 'lucide-react';
import styles from './ProductSearchList.module.css';
import { usePermissions } from '../../hooks/usePermissions';
import { SkeletonTable, SkeletonLine } from '../UI/Skeleton/Skeleton';

const ProductSearchList = ({
  products,
  searchTerm,
  onSearchChange,
  onAddProduct,
  onNewTicket,
  operationType = 'sale',
  loading = false
}) => {
  const { hasPermission } = usePermissions();
  const canSellWithoutStock = hasPermission('POS_SELL_WITHOUT_STOCK');
  // Modo compra eliminado, siempre es venta
  const canPurchase = false;

  // Función helper para validar si se puede añadir un producto
  const canAddProduct = (product, showAlert = false) => {
    // Si es modo compra, verificar permiso de compra
    if (operationType === 'purchase') {
      if (!canPurchase) {
        if (showAlert && window.uiAlert?.warning) {
          window.uiAlert.warning('Sin permisos', 'No tienes permiso para realizar compras.');
        }
        return false;
      }
      // En modo compra, siempre permitir añadir productos (sin validar stock)
      return true;
    }

    // Si es modo venta, validar existencia según permisos
    if (operationType === 'sale') {
      if ((product.stock || 0) === 0 && !canSellWithoutStock) {
        if (showAlert && window.uiAlert?.warning) {
          window.uiAlert.warning('Sin existencia', 'Este producto no tiene stock disponible.');
        }
        return false;
      }
      return true;
    }

    return true;
  };
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format(amount);
  };

  const getStockStatus = (product) => {
    const stock = product.stock || 0;
    const stockTotal = product.stockTotal || 0;
    const stockApartados = product.stockApartados || 0;

    if (stock === 0) {
      if (stockTotal > 0 && stockApartados > 0) {
        return {
          status: 'reserved',
          className: styles.stockReserved,
          text: `Apartados (${stockApartados}/${stockTotal})`,
          tooltip: `${stockApartados} unidades apartadas de ${stockTotal} total`
        };
      }
      return { status: 'out', className: styles.stockOut, text: 'Agotado' };
    }

    if (stock <= 10) {
      const text = stockApartados > 0 ?
        `${stock} disponibles (${stockApartados} apartados)` :
        `${stock} disponibles`;
      return {
        status: 'low',
        className: styles.stockLow,
        text,
        tooltip: stockApartados > 0 ? `${stockTotal} total - ${stockApartados} apartados = ${stock} disponibles` : undefined
      };
    }

    const text = stockApartados > 0 ?
      `${stock} disponibles (${stockApartados} apartados)` :
      `${stock} disponibles`;
    return {
      status: 'good',
      className: styles.stockGood,
      text,
      tooltip: stockApartados > 0 ? `${stockTotal} total - ${stockApartados} apartados = ${stock} disponibles` : undefined
    };
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.headerContent}>
          <div className={styles.searchContainer}>
            <Search size={16} className={styles.searchIcon} />
            <input
              type="text"
              className={styles.searchInput}
              placeholder="Buscar por nombre o código..."
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              disabled={loading}
            />
          </div>
        </div>
      </div>

      <div className={styles.productList}>
        {loading ? (
          <div className={styles.skeletonContainer}>
            <SkeletonTable columns={4} rows={6} showHeader={true} />
          </div>
        ) : products.length === 0 ? (
          <div className={styles.emptyState}>
            <Package size={48} className={styles.emptyIcon} />
            <p className={styles.emptyText}>
              {searchTerm ?
                `No se encontraron productos que coincidan con "${searchTerm}"` :
                'No hay productos disponibles'
              }
            </p>
          </div>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Producto</th>
                <th>Precio</th>
                <th>Stock</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => {
                const stockStatus = getStockStatus(product);
                const basePrice = product.prices?.[0]?.amount || product.price;

                return (
                  <tr key={product.id}>
                    <td>
                      <div className={styles.productInfo}>
                        <span className={styles.productName}>{product.name}</span>
                        <span className={styles.productSku}>SKU: {product.sku}</span>
                      </div>
                    </td>

                    <td>
                      <span className={styles.currency}>
                        {formatCurrency(basePrice)}
                      </span>
                      {product.prices && product.prices.length > 1 && (
                        <div style={{ fontSize: '10px', color: 'var(--md-text-secondary)' }}>
                          +{product.prices.length - 1} precio{product.prices.length > 2 ? 's' : ''}
                        </div>
                      )}
                    </td>

                    <td>
                      <div className={styles.stockInfo}>
                        {stockStatus.status === 'out' && <AlertCircle size={12} />}
                        {stockStatus.status === 'reserved' && <AlertCircle size={12} />}
                        <span
                          className={stockStatus.className}
                          title={stockStatus.tooltip}
                        >
                          {stockStatus.text}
                        </span>
                      </div>
                    </td>

                    <td>
                      <button
                        className={styles.addButton}
                        onClick={() => {
                          // Validar si se puede añadir el producto (con alertas)
                          if (!canAddProduct(product, true)) {
                            return;
                          }
                          if (window.addProductToTicket) {
                            window.addProductToTicket(product);
                          } else {
                            // Fallback a la función original
                            onAddProduct(product);
                          }
                        }}
                        disabled={!canAddProduct(product)}
                      >
                        <Plus size={14} />
                        Agregar
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default ProductSearchList;