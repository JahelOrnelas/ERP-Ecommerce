'use client';

import React, { useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { ShoppingBag, Trash2, Plus, Minus, ArrowLeft } from 'lucide-react';
import { useCart } from '@/contexts/CartContext';
import styles from './cart.module.css';

export default function CartPage() {
  const router = useRouter();
  const params = useParams();
  const subdomain = params.subdomain as string;
  const { cart, removeFromCart, updateQuantity, clearCart } = useCart();

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
    }).format(price);
  };

  const handleQuantityChange = (productId: string, newQuantity: number) => {
    if (newQuantity <= 0) {
      removeFromCart(productId);
    } else {
      updateQuantity(productId, newQuantity);
    }
  };

  // Calcular subtotal, tax y total
  const subtotal = cart.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const tax = subtotal * 0.16; // 16% IVA
  const total = subtotal + tax;

  if (cart.items.length === 0) {
    return (
      <div className={styles.container}>
        <div className={styles.header}>
          <button className={styles.backButton} onClick={() => router.back()}>
            <ArrowLeft size={20} />
            Volver
          </button>
          <div>
            <h1>Mi Carrito</h1>
            <p>Gestiona los productos en tu carrito</p>
          </div>
        </div>

        <div className={styles.empty}>
          <ShoppingBag size={64} />
          <h2>Tu carrito está vacío</h2>
          <p>Agrega productos desde el catálogo para comenzar</p>
          <button
            className={styles.continueShoppingButton}
            onClick={() => router.push(`/shop/${subdomain}/products`)}
          >
            Continuar Comprando
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <button className={styles.backButton} onClick={() => router.back()}>
          <ArrowLeft size={20} />
          Volver
        </button>
        <div>
          <h1>Mi Carrito</h1>
          <p>{cart.items.length} {cart.items.length === 1 ? 'producto' : 'productos'}</p>
        </div>
        {cart.items.length > 0 && (
          <button className={styles.clearButton} onClick={clearCart}>
            <Trash2 size={18} />
            Vaciar Carrito
          </button>
        )}
      </div>

      <div className={styles.content}>
        <div className={styles.cartItems}>
          {cart.items.map((item) => {
            // Obtener imagen: primero de productImages, luego imageUrl
            const productImage = (item.productImages && item.productImages.length > 0)
              ? item.productImages[0].imageUrl
              : (item.imageUrl || null);
            
            const itemTotal = (item.price || 0) * item.quantity;
            
            return (
              <div key={item.id} className={styles.cartItem}>
                <div className={styles.itemImage}>
                  {productImage ? (
                    <img
                      src={productImage}
                      alt={item.name}
                      onClick={() => router.push(`/shop/${subdomain}/products/${item.productId}`)}
                    />
                  ) : (
                    <div className={styles.noImage}>
                      <ShoppingBag size={32} />
                    </div>
                  )}
                </div>

                <div className={styles.itemDetails}>
                  <h3
                    className={styles.itemName}
                    onClick={() => router.push(`/shop/${subdomain}/products/${item.productId}`)}
                  >
                    {item.name}
                  </h3>
                  {item.sku && (
                    <p className={styles.itemSku}>SKU: {item.sku}</p>
                  )}
                  <div className={styles.itemPrice}>
                    {formatPrice(item.price || 0)} c/u
                  </div>
                </div>

                <div className={styles.itemControls}>
                  <div className={styles.quantityControl}>
                    <button
                      className={styles.quantityButton}
                      onClick={() => handleQuantityChange(item.productId, item.quantity - 1)}
                      aria-label="Disminuir cantidad"
                    >
                      <Minus size={16} />
                    </button>
                    <span className={styles.quantity}>{item.quantity}</span>
                    <button
                      className={styles.quantityButton}
                      onClick={() => handleQuantityChange(item.productId, item.quantity + 1)}
                      aria-label="Aumentar cantidad"
                    >
                      <Plus size={16} />
                    </button>
                  </div>

                  <div className={styles.itemTotal}>
                    <strong>{formatPrice(itemTotal)}</strong>
                  </div>

                  <button
                    className={styles.removeButton}
                    onClick={() => removeFromCart(item.productId)}
                    aria-label="Eliminar producto"
                    title="Eliminar"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className={styles.summary}>
          <div className={styles.summaryCard}>
            <h2>Resumen del Pedido</h2>
            
            <div className={styles.summaryRow}>
              <span>Subtotal:</span>
              <span>{formatPrice(subtotal)}</span>
            </div>
            
            <div className={styles.summaryRow}>
              <span>IVA (16%):</span>
              <span>{formatPrice(tax)}</span>
            </div>
            
            <div className={styles.summaryRowTotal}>
              <span>Total:</span>
              <span>{formatPrice(total)}</span>
            </div>

            <div className={styles.summaryActions}>
              <button
                className={styles.continueShoppingButton}
                onClick={() => router.push(`/shop/${subdomain}/products`)}
              >
                Continuar Comprando
              </button>
              <button
                className={styles.checkoutButton}
                onClick={() => router.push(`/shop/${subdomain}/checkout`)}
              >
                Proceder al Checkout
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

