'use client';

import React from 'react';
import { ShoppingBag } from 'lucide-react';
import { useCart } from '@/contexts/CartContext';
import styles from './CartButton.module.css';

interface CartButtonProps {
  onClick: () => void;
  className?: string;
}

export function CartButton({ onClick, className }: CartButtonProps) {
  const { cart } = useCart();

  return (
    <button
      className={`${styles.cartButton} ${className || ''}`}
      onClick={onClick}
      title="Ver carrito"
    >
      <ShoppingBag size={20} />
      {cart.totalItems > 0 && (
        <span className={styles.badge}>
          {cart.totalItems > 99 ? '99+' : cart.totalItems}
        </span>
      )}
    </button>
  );
}
