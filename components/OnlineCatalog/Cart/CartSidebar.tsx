'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { X, Plus, Minus, Trash2, ShoppingBag, ShoppingCart } from 'lucide-react';
import { useCart } from '@/contexts/CartContext';
import styles from './CartSidebar.module.css';

interface CartSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  subdomain?: string;
  primaryColor?: string;
  secondaryColor?: string;
}

export function CartSidebar({ isOpen, onClose, subdomain, primaryColor, secondaryColor }: CartSidebarProps) {
  const router = useRouter();
  const {
    cart,
    removeFromCart,
    updateQuantity,
    clearCart
  } = useCart();

  if (!isOpen) return null;

  const handleQuantityChange = (productId: string, newQuantity: number) => {
    if (newQuantity <= 0) {
      removeFromCart(productId);
    } else {
      updateQuantity(productId, newQuantity);
    }
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format(price);
  };

  const handleCheckout = () => {
    if (subdomain) {
      router.push(`/shop/${subdomain}/checkout`);
    }
  };

  return (
    <>
      {/* Overlay para móvil */}
      {isOpen && <div className={styles.overlay} onClick={onClose} />}

      {/* Sidebar */}
      <div
        className={`${styles.sidebar} ${isOpen ? styles.open : ''}`}
        style={{
          '--primary-color': primaryColor || '#007bff',
          '--secondary-color': secondaryColor || '#6c757d',
        } as React.CSSProperties}
      >
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <ShoppingBag size={24} />
            <h2>Carrito de Compras</h2>
            <span className={styles.itemCount}>{cart.totalItems}</span>
          </div>
          <button className={styles.closeButton} onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className={styles.content}>
          {cart.items.length === 0 ? (
            <div className={styles.emptyCart}>
              <ShoppingBag size={48} className={styles.emptyIcon} />
              <h3>Tu carrito está vacío</h3>
              <p>Agrega algunos productos para comenzar</p>
            </div>
          ) : (
            <div className={styles.itemsList}>
              {cart.items.map((item) => {
                // Obtener imagen: primero de productImages, luego imageUrl
                const productImage = (item.productImages && item.productImages.length > 0)
                  ? item.productImages[0].imageUrl
                  : (item.imageUrl || null);

                return (
                  <div key={item.id} className={styles.cartItem}>
                    <div className={styles.itemImageContainer}>
                      {productImage ? (
                        <img
                          src={productImage}
                          alt={item.name}
                          className={styles.productImage}
                          onError={(e) => {
                            // Si la imagen falla al cargar, mostrar placeholder
                            const target = e.target as HTMLImageElement;
                            target.style.display = 'none';
                            const parent = target.parentElement;
                            if (parent && !parent.querySelector(`.${styles.placeholderImage}`)) {
                              const placeholder = document.createElement('div');
                              placeholder.className = styles.placeholderImage;
                              placeholder.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path><line x1="3" y1="6" x2="21" y2="6"></line><path d="M16 10a4 4 0 0 1-8 0"></path></svg>';
                              parent.appendChild(placeholder);
                            }
                          }}
                        />
                      ) : (
                        <div className={styles.placeholderImage}>
                          <ShoppingBag size={24} />
                        </div>
                      )}
                    </div>

                    <div className={styles.itemContent}>
                      <div className={styles.itemHeader}>
                        <h4 className={styles.itemName}>{item.name}</h4>
                        <button
                          className={styles.removeButton}
                          onClick={() => removeFromCart(item.productId)}
                          title="Eliminar del carrito"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>

                      <div className={styles.itemMeta}>
                        {item.category && (
                          <span className={styles.itemCategory}>
                            {item.category.name}
                          </span>
                        )}
                        <span className={styles.itemSku}>SKU: {item.sku}</span>
                      </div>

                      <div className={styles.itemPriceRow}>
                        <div className={styles.priceInfo}>
                          <span className={styles.unitPrice}>
                            {formatPrice(item.price)}
                          </span>
                          <span className={styles.unitLabel}>c/u</span>
                        </div>
                        <div className={styles.totalPrice}>
                          {formatPrice(item.price * item.quantity)}
                        </div>
                      </div>

                      <div className={styles.quantityControls}>
                        <button
                          className={styles.quantityButton}
                          onClick={() => handleQuantityChange(item.productId, item.quantity - 1)}
                          disabled={item.quantity <= 1}
                        >
                          <Minus size={16} />
                        </button>
                        <span className={styles.quantity}>{item.quantity}</span>
                        <button
                          className={styles.quantityButton}
                          onClick={() => handleQuantityChange(item.productId, item.quantity + 1)}
                        >
                          <Plus size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        {cart.items.length > 0 && (
          <div className={styles.footer}>
            <div className={styles.summary}>
              <div className={styles.summaryRow}>
                <span>Total ({cart.totalItems} productos):</span>
                <span className={styles.totalAmount}>
                  {formatPrice(cart.totalAmount)}
                </span>
              </div>
            </div>

            <div className={styles.actions}>
              <button
                className={styles.clearButton}
                onClick={clearCart}
              >
                Limpiar Carrito
              </button>
              <button
                className={styles.checkoutButton}
                onClick={handleCheckout}
                disabled={!subdomain}
              >
                <ShoppingCart size={16} />
                Realizar Pedido
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
