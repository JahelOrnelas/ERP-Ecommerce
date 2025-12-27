'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { User, ShoppingCart, MapPin, LogOut } from 'lucide-react';
import { useCustomerAuth } from '@/contexts/CustomerAuthContext';
import styles from './UserChip.module.css';

interface UserChipProps {
  subdomain: string;
  primaryColor?: string;
  secondaryColor?: string;
}

export function UserChip({ subdomain, primaryColor, secondaryColor }: UserChipProps) {
  const router = useRouter();
  const { customer, logout } = useCustomerAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };

    if (isMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isMenuOpen]);

  const handleLogout = async () => {
    await logout();
    setIsMenuOpen(false);
    router.push(`/shop/${subdomain}`);
  };

  const getInitials = () => {
    if (!customer?.name) return 'U';
    return customer.name.substring(0, 2).toUpperCase();
  };

  const getAvatarColor = () => {
    if (!customer?.id) return primaryColor || '#007bff';
    const hash = customer.id.charCodeAt(0) * 137.5;
    return `hsl(${hash % 360}, 70%, 50%)`;
  };

  return (
    <div
      className={styles.container}
      ref={menuRef}
      style={{
        '--primary-color': primaryColor || '#007bff',
        '--secondary-color': secondaryColor || '#6c757d',
      } as React.CSSProperties}
    >
      <button
        className={styles.chip}
        onClick={() => setIsMenuOpen(!isMenuOpen)}
      >
        <div
          className={styles.avatar}
          style={{ backgroundColor: getAvatarColor() }}
        >
          {getInitials()}
        </div>
        <span className={styles.name}>{customer?.name || 'Usuario'}</span>
      </button>

      {isMenuOpen && (
        <div className={styles.menu}>
          <div className={styles.menuHeader}>
            <div
              className={styles.menuAvatar}
              style={{ backgroundColor: getAvatarColor() }}
            >
              {getInitials()}
            </div>
            <div className={styles.menuInfo}>
              <p className={styles.menuName}>{customer?.name}</p>
              <p className={styles.menuEmail}>{customer?.email}</p>
            </div>
          </div>

          <div className={styles.menuDivider} />

          <button
            className={styles.menuItem}
            onClick={() => {
              setIsMenuOpen(false);
              router.push(`/shop/${subdomain}/account`);
            }}
          >
            <User size={18} />
            <span>Mi cuenta</span>
          </button>

          <button
            className={styles.menuItem}
            onClick={() => {
              setIsMenuOpen(false);
              router.push(`/shop/${subdomain}/account/orders`);
            }}
          >
            <ShoppingCart size={18} />
            <span>Mis Compras</span>
          </button>

          <button
            className={styles.menuItem}
            onClick={() => {
              setIsMenuOpen(false);
              router.push(`/shop/${subdomain}/account/addresses`);
            }}
          >
            <MapPin size={18} />
            <span>Direcciones</span>
          </button>

          <div className={styles.menuDivider} />

          <button
            className={`${styles.menuItem} ${styles.menuItemDanger}`}
            onClick={handleLogout}
          >
            <LogOut size={18} />
            <span>Cerrar sesión</span>
          </button>
        </div>
      )}
    </div>
  );
}
