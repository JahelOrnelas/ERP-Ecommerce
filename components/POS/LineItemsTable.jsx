'use client';

import { Minus, Plus, Trash2, ShoppingCart } from 'lucide-react';
import styles from './LineItemsTable.module.css';

const LineItemsTable = ({
  items,
  onUpdateQuantity,
  onUpdatePrice,
  onRemoveItem,
  products = []
}) => {
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format(amount);
  };

  const getProductPrices = (productId) => {
    const product = products.find(p => p.id === productId);
    return product?.prices || [{ id: 'retail', label: 'Público', amount: product?.price || 0 }];
  };

  if (items.length === 0) {
    return (
      <div className={styles.container}>
        <div className={styles.header}>
          <h2 className={styles.title}>Ticket Actual</h2>
        </div>
        <div className={styles.emptyState}>
          <ShoppingCart size={48} className={styles.emptyIcon} />
          <p className={styles.emptyText}>
            No hay productos en el ticket actual.<br />
            Agrega productos desde el catálogo.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h2 className={styles.title}>Ticket Actual ({items.length} productos)</h2>
      </div>

      <div className={styles.tableContainer}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Producto</th>
              <th>Precio</th>
              <th>Cantidad</th>
              <th>Subtotal</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const availablePrices = getProductPrices(item.productId);

              return (
                <tr key={item.id}>
                  <td>
                    <div className={styles.productInfo}>
                      <span className={styles.productName}>{item.name}</span>
                      <span className={styles.productSku}>SKU: {item.sku}</span>
                    </div>
                  </td>

                  <td>
                    {availablePrices.length > 1 ? (
                      <select
                        className={styles.priceSelect}
                        value={item.priceId}
                        onChange={(e) => onUpdatePrice(item.id, e.target.value)}
                      >
                        {availablePrices.map((price) => (
                          <option key={price.id} value={price.id}>
                            {price.label} - {formatCurrency(price.amount)}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className={styles.currency}>
                        {formatCurrency(item.unitPrice)}
                      </span>
                    )}
                  </td>

                  <td>
                    <div className={styles.quantityControls}>
                      <button
                        className={styles.quantityButton}
                        onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}
                        disabled={item.quantity <= 1}
                      >
                        <Minus size={14} />
                      </button>

                      <input
                        type="number"
                        className={styles.quantityInput}
                        value={item.quantity}
                        onChange={(e) => {
                          const newQty = parseInt(e.target.value) || 1;
                          onUpdateQuantity(item.id, newQty);
                        }}
                        min="1"
                      />

                      <button
                        className={styles.quantityButton}
                        onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </td>

                  <td>
                    <span className={styles.currency}>
                      {formatCurrency(item.subtotal)}
                    </span>
                  </td>

                  <td>
                    <button
                      className={styles.removeButton}
                      onClick={() => onRemoveItem(item.id)}
                      title="Eliminar producto"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default LineItemsTable;