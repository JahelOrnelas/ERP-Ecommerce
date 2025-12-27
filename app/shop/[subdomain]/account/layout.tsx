'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, usePathname, useParams } from 'next/navigation';
import { User, ShoppingCart, MapPin, ShoppingBag } from 'lucide-react';
import { useCustomerAuth } from '@/contexts/CustomerAuthContext';
import { SearchDropdown } from '@/components/OnlineCatalog/SearchDropdown/SearchDropdown';
import { HeaderActions } from '@/components/OnlineCatalog/HeaderActions';
import { CartSidebar } from '@/components/OnlineCatalog/Cart';
import styles from './accountLayout.module.css';

interface CatalogConfig {
  logoUrl?: string | null;
  welcomeTitle?: string | null;
  primaryColor?: string;
  secondaryColor?: string;
}

export default function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams();
  const subdomain = params.subdomain as string;
  const { customer, isLoading, isAuthenticated } = useCustomerAuth();
  const [catalogConfig, setCatalogConfig] = useState<CatalogConfig | null>(null);
  const [cartOpen, setCartOpen] = useState(false);

  // Redirigir si no está autenticado
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push(`/shop/${subdomain}/login`);
    }
  }, [isLoading, isAuthenticated, router, subdomain]);

  // Cargar datos del catálogo desde la API
  useEffect(() => {
    const loadCatalogConfig = async () => {
      try {
        const response = await fetch(`/api/catalog/${subdomain}/config`);
        if (response.ok) {
          const data = await response.json();
          setCatalogConfig({
            logoUrl: data.catalog?.logoUrl,
            welcomeTitle: data.catalog?.welcomeTitle,
            primaryColor: data.catalog?.primaryColor || '#007bff',
            secondaryColor: data.catalog?.secondaryColor || '#6c757d',
          });
        } else {
          setCatalogConfig({
            primaryColor: '#007bff',
            secondaryColor: '#6c757d',
          });
        }
      } catch (error) {
        console.error('Error loading catalog config:', error);
        setCatalogConfig({
          primaryColor: '#007bff',
          secondaryColor: '#6c757d',
        });
      }
    };

    if (subdomain) {
      loadCatalogConfig();
    }
  }, [subdomain]);

  if (isLoading || !customer || !catalogConfig) {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.loading}>Cargando...</div>
      </div>
    );
  }

  const menuItems = [
    {
      icon: User,
      label: 'Mi Perfil',
      href: `/shop/${subdomain}/account/profile`,
      path: '/account/profile',
      action: null,
    },
    {
      icon: ShoppingCart,
      label: 'Mis Compras',
      href: `/shop/${subdomain}/account/orders`,
      path: '/account/orders',
      action: null,
    },
    {
      icon: MapPin,
      label: 'Direcciones',
      href: `/shop/${subdomain}/account/addresses`,
      path: '/account/addresses',
      action: null,
    },
    {
      icon: ShoppingBag,
      label: 'Carrito de Compras',
      href: `/shop/${subdomain}/account/cart`,
      path: '/account/cart',
      action: null,
    },
  ];

  const primaryColor = catalogConfig?.primaryColor || '#007bff';
  const secondaryColor = catalogConfig?.secondaryColor || '#6c757d';

  // Determinar la opción activa basándose en el pathname
  const isActive = (itemPath: string) => {
    return pathname?.endsWith(itemPath) || false;
  };

  return (
    <div
      className={styles.accountContainer}
      style={{
        '--primary-color': primaryColor,
        '--secondary-color': secondaryColor,
      } as React.CSSProperties}
    >
      {/* Header del catálogo */}
      <div className={styles.catalogHeaderWrapper}>
        <header className={styles.header}>
          <div className={styles.headerContent}>
            <div className={styles.headerLeft}>
              <button
                className={styles.logoButton}
                onClick={() => router.push(`/shop/${subdomain}`)}
              >
                {catalogConfig?.logoUrl && (
                  <img src={catalogConfig.logoUrl} alt="Logo" className={styles.logo} />
                )}
                <div className={styles.headerText}>
                  <h1>{catalogConfig?.welcomeTitle || 'Catálogo en Línea'}</h1>
                </div>
              </button>
            </div>

            <div className={styles.headerCenter}>
              <SearchDropdown
                subdomain={subdomain}
                onProductClick={(productId) => router.push(`/shop/${subdomain}/products/${productId}`)}
              />
            </div>

            <div className={styles.headerRight}>
              <HeaderActions
                onCartClick={() => setCartOpen(true)}
                subdomain={subdomain}
                primaryColor={primaryColor}
                secondaryColor={secondaryColor}
              />
            </div>
          </div>
        </header>
      </div>

      {/* Contenedor principal con sidebar y contenido */}
      <div className={styles.contentWrapper}>
        {/* Sidebar */}
        <aside className={styles.sidebar}>
          <nav className={styles.sidebarNav}>
            {menuItems.map((item, index) => {
              const Icon = item.icon;
              const itemActive = item.path ? isActive(item.path) : false;
              
              return (
                <button
                  key={item.href || `action-${index}`}
                  className={`${styles.sidebarItem} ${itemActive ? styles.active : ''}`}
                  onClick={() => {
                    if (item.action) {
                      item.action();
                    } else if (item.href) {
                      router.push(item.href);
                    }
                  }}
                >
                  <Icon size={20} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Área de contenido */}
        <main className={styles.mainContent}>
          {children}
        </main>
      </div>

      {/* Sidebar del carrito */}
      <CartSidebar
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        subdomain={subdomain}
        primaryColor={primaryColor}
        secondaryColor={secondaryColor}
      />
    </div>
  );
}

