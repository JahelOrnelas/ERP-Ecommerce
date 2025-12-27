'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ShoppingBag, Plus } from 'lucide-react';
import { ProductImageGallery } from '@/components/OnlineCatalog/ProductImageGallery/ProductImageGallery';
import { CartSidebar } from '@/components/OnlineCatalog/Cart';
import { HeaderActions } from '@/components/OnlineCatalog/HeaderActions';
import { useCart } from '@/contexts/CartContext';
import { useCustomerAuth } from '@/contexts/CustomerAuthContext';
import { ProductDetailData } from '@/lib/catalog/getProductDetailData';
import styles from './page.module.css';

interface ProductDetailClientProps {
  productData: ProductDetailData;
  subdomain: string;
}

export default function ProductDetailClient({ productData, subdomain }: ProductDetailClientProps) {
  const router = useRouter();
  const [cartOpen, setCartOpen] = useState(false);
  const { addToCart, isInCart, getItemQuantity } = useCart();
  const { isAuthenticated } = useCustomerAuth();
  const { product, catalog } = productData;

  const primaryColor = catalog.primaryColor || '#007bff';
  const secondaryColor = catalog.secondaryColor || '#6c757d';

  // Registrar actividad de visualización de producto
  useEffect(() => {
    if (product?.id) {
      // Función helper para registrar actividad
      const recordActivity = async () => {
        try {
          // Intentar registrar en la API (si hay usuario autenticado)
          const response = await fetch('/api/catalog/customer/activities', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            credentials: 'include',
            body: JSON.stringify({
              activityType: 'PRODUCT_VIEWED',
              productId: product.id,
            }),
          });

          // Si no está autenticado o hay error, guardar en localStorage
          if (!response.ok) {
            const { saveActivityToLocalStorage } = await import('@/lib/catalog/localStorage-activities');
            saveActivityToLocalStorage({
              activityType: 'PRODUCT_VIEWED',
              productId: product.id,
            });
          }
        } catch (error) {
          // Si falla (cliente no autenticado o error de red), guardar en localStorage
          const { saveActivityToLocalStorage } = await import('@/lib/catalog/localStorage-activities');
          saveActivityToLocalStorage({
            activityType: 'PRODUCT_VIEWED',
            productId: product.id,
          });
        }
      };

      recordActivity();
    }
  }, [product?.id]);

  const handleAddToCart = () => {
    // Convertir ProductDetail a formato Product para el carrito
    const cartProduct = {
      id: product.id,
      sku: product.sku,
      name: product.name,
      description: product.description,
      imageUrl: product.imageUrl,
      productImages: product.productImages,
      category: product.category,
      price: product.price,
      availableStock: product.availableStock,
      isOutOfStock: product.isOutOfStock,
      isLowStock: product.isLowStock,
      characteristics: product.characteristics
    };
    addToCart(cartProduct);
  };

  const goBack = () => {
    router.push(`/shop/${subdomain}/products`);
  };

  const goToHome = () => {
    router.push(`/shop/${subdomain}`);
  };

  const hasCharacteristics =
    product.characteristics.years.length > 0 ||
    product.characteristics.brands.length > 0 ||
    product.characteristics.models.length > 0 ||
    product.characteristics.colors.length > 0 ||
    product.characteristics.sizes.length > 0;

  return (
    <div
      className={styles.container}
      style={{
        '--primary-color': primaryColor,
        '--secondary-color': secondaryColor,
      } as React.CSSProperties}
    >
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.headerContent}>
          <button className={styles.backButton} onClick={goBack}>
            <ArrowLeft size={20} />
            <span>Volver</span>
          </button>

          {catalog.logoUrl && (
            <img src={catalog.logoUrl} alt="Logo" className={styles.logo} />
          )}

          <h1>{catalog.welcomeTitle || 'Catálogo en Línea'}</h1>

          <div className={styles.headerActions}>
            <HeaderActions
              onCartClick={() => setCartOpen(true)}
              subdomain={subdomain}
              primaryColor={primaryColor}
              secondaryColor={secondaryColor}
            />
          </div>
        </div>
      </header>

      {/* Main content */}
      <div className={styles.main}>
        {/* Breadcrumbs */}
        <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
          <a href={`/shop/${subdomain}`} className={styles.breadcrumbLink}>
            Inicio
          </a>
          <span className={styles.breadcrumbSeparator}>/</span>
          <a href={`/shop/${subdomain}/products`} className={styles.breadcrumbLink}>
            Productos
          </a>
          {product.category && (
            <>
              <span className={styles.breadcrumbSeparator}>/</span>
              <a
                href={`/shop/${subdomain}/products?categoryId=${product.category.id}`}
                className={styles.breadcrumbLink}
              >
                {product.category.name}
              </a>
            </>
          )}
          <span className={styles.breadcrumbSeparator}>/</span>
          <span className={styles.breadcrumbCurrent}>{product.name}</span>
        </nav>

        {/* Product detail */}
        <div className={styles.productDetail}>
          {/* Left column - Gallery */}
          <div className={styles.galleryColumn}>
            <ProductImageGallery
              images={product.productImages}
              fallbackImage={product.imageUrl}
              productName={product.name}
            />
          </div>

          {/* Right column - Info */}
          <div className={styles.infoColumn}>
            {/* Category badge */}
            {product.category && (
              <span className={styles.categoryBadge}>
                {product.category.name}
              </span>
            )}

            {/* Stock badge */}
            {product.isOutOfStock && (
              <span className={`${styles.stockBadge} ${styles.stockBadgeOutOfStock}`}>
                SIN EXISTENCIAS
              </span>
            )}
            {!product.isOutOfStock && product.isLowStock && product.availableStock !== undefined && (
              <span className={`${styles.stockBadge} ${styles.stockBadgeLowStock}`}>
                ÚLTIMAS {product.availableStock} UNIDADES
              </span>
            )}

            {/* Product name */}
            <h1 className={styles.productName}>{product.name}</h1>

            {/* SKU */}
            <div className={styles.sku}>
              SKU: <span className={styles.skuValue}>{product.sku}</span>
            </div>

            {/* Price */}
            {product.price && (
              <div className={styles.priceContainer}>
                <span className={styles.priceLabel}>Precio:</span>
                <span className={styles.price}>
                  ${parseFloat(product.price.toString()).toFixed(2)}
                </span>
              </div>
            )}

            {/* Add to cart button */}
            <button
              className={`${styles.addToCartButton} ${isInCart(product.id) ? styles.inCart : ''}`}
              onClick={handleAddToCart}
              disabled={!product.price || product.isOutOfStock}
              title={product.isOutOfStock ? 'Producto sin existencias disponibles' : undefined}
            >
              {product.isOutOfStock ? (
                <>
                  <ShoppingBag size={20} />
                  <span>Sin existencias</span>
                </>
              ) : isInCart(product.id) ? (
                <>
                  <Plus size={20} />
                  <span>{getItemQuantity(product.id)} en carrito</span>
                </>
              ) : (
                <>
                  <ShoppingBag size={20} />
                  <span>Agregar al Carrito</span>
                </>
              )}
            </button>

            {/* Description */}
            {product.description && (
              <div className={styles.section}>
                <h2 className={styles.sectionTitle}>Descripción</h2>
                <p className={styles.description}>{product.description}</p>
              </div>
            )}

            {/* Characteristics */}
            {hasCharacteristics && (
              <div className={styles.section}>
                <h2 className={styles.sectionTitle}>Características</h2>
                <div className={styles.characteristics}>
                  {product.characteristics.years.length > 0 && (
                    <div className={styles.charGroup}>
                      <strong>Año:</strong>
                      <span>
                        {product.characteristics.years.map(y => y.value).join(', ')}
                      </span>
                    </div>
                  )}
                  {product.characteristics.brands.length > 0 && (
                    <div className={styles.charGroup}>
                      <strong>Marca:</strong>
                      <span>
                        {product.characteristics.brands.map(b => b.name).join(', ')}
                      </span>
                    </div>
                  )}
                  {product.characteristics.models.length > 0 && (
                    <div className={styles.charGroup}>
                      <strong>Modelo:</strong>
                      <span>
                        {product.characteristics.models.map(m => m.name).join(', ')}
                      </span>
                    </div>
                  )}
                  {product.characteristics.colors.length > 0 && (
                    <div className={styles.charGroup}>
                      <strong>Color:</strong>
                      <span>
                        {product.characteristics.colors.map(c => c.name).join(', ')}
                      </span>
                    </div>
                  )}
                  {product.characteristics.sizes.length > 0 && (
                    <div className={styles.charGroup}>
                      <strong>Talla:</strong>
                      <span>
                        {product.characteristics.sizes.map(s => s.name).join(', ')}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Sidebar del carrito */}
      <CartSidebar
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        subdomain={subdomain}
        primaryColor={catalog.primaryColor}
        secondaryColor={catalog.secondaryColor}
      />
    </div>
  );
}

