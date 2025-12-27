'use client';

import React from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { ShoppingBag, User, Grid3x3 } from 'lucide-react';
import { useCart } from '@/contexts/CartContext';
import { useCustomerAuth } from '@/contexts/CustomerAuthContext';
import { UserChip } from '@/components/OnlineCatalog/UserChip/UserChip';
import { Tooltip } from './Tooltip';
import styles from './HeaderActions.module.css';

interface HeaderActionsProps {
  onCartClick: () => void;
  onUserClick?: () => void;
  onCatalogClick?: () => void;
  subdomain?: string;
  primaryColor?: string;
  secondaryColor?: string;
}

export function HeaderActions({
  onCartClick,
  onUserClick,
  onCatalogClick,
  subdomain,
  primaryColor = '#007bff',
  secondaryColor = '#6c757d'
}: HeaderActionsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { cart } = useCart();
  const { isAuthenticated, isLoading } = useCustomerAuth();

  // Obtener subdomain de la ruta si no se proporciona
  const getSubdomainFromPath = () => {
    if (subdomain) return subdomain;
    const match = pathname?.match(/\/shop\/([^/]+)/);
    return match ? match[1] : '';
  };

  const currentSubdomain = getSubdomainFromPath();

  const handleCatalogClick = () => {
    if (onCatalogClick) {
      onCatalogClick();
    } else if (currentSubdomain) {
      router.push(`/shop/${currentSubdomain}/products`);
    }
  };

  const handleUserClick = () => {
    if (onUserClick) {
      onUserClick();
    } else if (currentSubdomain) {
      router.push(`/shop/${currentSubdomain}/login`);
    }
  };

  // Detectar si estamos en la página de productos
  const isOnProductsPage = pathname?.includes('/products') && !pathname?.includes('/products/');

  return (
    <div
      className={styles.actionsContainer}
      style={{
        '--primary-color': primaryColor,
        '--secondary-color': secondaryColor,
      } as React.CSSProperties}
    >
      {isLoading ? (
        <div className={styles.skeletonChip}>
          <div className={styles.skeletonAvatar}></div>
          <div className={styles.skeletonName}></div>
        </div>
      ) : isAuthenticated ? (
        <UserChip
          subdomain={currentSubdomain}
          primaryColor={primaryColor}
          secondaryColor={secondaryColor}
        />
      ) : (
        <Tooltip text="Iniciar sesión">
          <button
            className={styles.actionButton}
            onClick={handleUserClick}
          >
            <User size={20} />
          </button>
        </Tooltip>
      )}

      <Tooltip text="Catálogo">
        <button
          className={styles.actionButton}
          onClick={handleCatalogClick}
          disabled={isOnProductsPage}
        >
          <Grid3x3 size={20} />
        </button>
      </Tooltip>

      <Tooltip text="Ver carrito">
        <button
          className={styles.actionButton}
          onClick={onCartClick}
        >
          <ShoppingBag size={20} />
          {cart.totalItems > 0 && (
            <span className={styles.badge}>
              {cart.totalItems > 99 ? '99+' : cart.totalItems}
            </span>
          )}
        </button>
      </Tooltip>
    </div>
  );
}
