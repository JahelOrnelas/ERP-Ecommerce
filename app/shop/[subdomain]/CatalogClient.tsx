'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Phone, Mail, MapPin, Facebook, Instagram, MessageCircle, Search, ShoppingBag, Star, ChevronLeft, ChevronRight, ArrowDown, Plus, Eye } from 'lucide-react';
import { CartSidebar } from '@/components/OnlineCatalog/Cart';
import { HeaderActions } from '@/components/OnlineCatalog/HeaderActions';
import { SearchDropdown } from '@/components/OnlineCatalog/SearchDropdown/SearchDropdown';
import { useCart } from '@/contexts/CartContext';
import styles from './page.module.css';
import { CatalogData, Product, Category, CatalogConfig } from '@/lib/catalog/getCatalogData';

interface CatalogClientProps {
  initialData: CatalogData;
  subdomain: string;
}

export default function CatalogClient({ initialData, subdomain }: CatalogClientProps) {
  const router = useRouter();
  const [cartOpen, setCartOpen] = useState(false);
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);
  const [scrollY, setScrollY] = useState(0);

  // Hook del carrito
  const { addToCart, isInCart, getItemQuantity } = useCart();

  const handleViewProduct = (productId: string) => {
    router.push(`/shop/${subdomain}/products/${productId}`);
  };

  const goToProducts = () => {
    window.location.href = `/shop/${subdomain}/products`;
  };

  // Auto-rotate banner images
  useEffect(() => {
    if (initialData.catalog.bannerImages && initialData.catalog.bannerImages.length > 1) {
      const interval = setInterval(() => {
        setCurrentBannerIndex((prev) =>
          (prev + 1) % initialData.catalog.bannerImages.length
        );
      }, 5000); // Change every 5 seconds
      return () => clearInterval(interval);
    }
  }, [initialData.catalog.bannerImages]);

  // Parallax effect for hero
  useEffect(() => {
    const handleScroll = () => {
      setScrollY(window.scrollY);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);


  const handleAddToCart = (product: Product) => {
    addToCart(product);
  };

  const nextBanner = () => {
    if (initialData.catalog.bannerImages && initialData.catalog.bannerImages.length > 1) {
      setCurrentBannerIndex((prev) =>
        (prev + 1) % initialData.catalog.bannerImages.length
      );
    }
  };

  const prevBanner = () => {
    if (initialData.catalog.bannerImages && initialData.catalog.bannerImages.length > 1) {
      setCurrentBannerIndex((prev) =>
        prev === 0 ? initialData.catalog.bannerImages.length - 1 : prev - 1
      );
    }
  };

  const primaryColor = initialData.catalog.primaryColor || '#007bff';
  const secondaryColor = initialData.catalog.secondaryColor || '#6c757d';

  return (
    <div
      className={styles.catalogContainer}
      style={{
        '--primary-color': primaryColor,
        '--secondary-color': secondaryColor,
      } as React.CSSProperties}
    >
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.headerContent}>
          <div className={styles.headerLeft}>
            <button
              className={styles.logoButton}
              onClick={() => router.push(`/shop/${subdomain}`)}
            >
              {initialData.catalog.logoUrl && (
                <img src={initialData.catalog.logoUrl} alt="Logo" className={styles.logo} />
              )}
              <div className={styles.headerText}>
                <h1>{initialData.catalog.welcomeTitle || 'Catálogo en Línea'}</h1>
              </div>
            </button>
          </div>

          <div className={styles.headerCenter}>
            <SearchDropdown
              subdomain={subdomain}
              onProductClick={handleViewProduct}
            />
          </div>

          <div className={styles.headerRight}>
            <HeaderActions
              onCartClick={() => setCartOpen(true)}
              subdomain={subdomain}
              primaryColor={initialData.catalog.primaryColor}
              secondaryColor={initialData.catalog.secondaryColor}
            />
          </div>
        </div>
      </header>

      {/* Banner Slider */}
      {(initialData.catalog.bannerImages.length > 0 || initialData.catalog.bannerUrl) && (
        <div className={styles.bannerSection}>
          <div className={styles.bannerSlider}>
            {initialData.catalog.bannerImages.length > 0 ? (
              <>
                <img
                  src={initialData.catalog.bannerImages[currentBannerIndex]}
                  alt="Banner"
                  className={styles.bannerImage}
                  style={{
                    transform: `translateY(${scrollY * 0.3}px)`,
                  }}
                />
                {initialData.catalog.bannerImages.length > 1 && (
                  <>
                    <button className={styles.bannerPrev} onClick={prevBanner}>
                      <ChevronLeft size={24} />
                    </button>
                    <button className={styles.bannerNext} onClick={nextBanner}>
                      <ChevronRight size={24} />
                    </button>
                    <div className={styles.bannerDots}>
                      {initialData.catalog.bannerImages.map((_, index) => (
                        <button
                          key={index}
                          className={`${styles.bannerDot} ${index === currentBannerIndex ? styles.active : ''}`}
                          onClick={() => setCurrentBannerIndex(index)}
                        />
                      ))}
                    </div>
                  </>
                )}
              </>
            ) : initialData.catalog.bannerUrl ? (
              <img
                src={initialData.catalog.bannerUrl}
                alt="Banner"
                className={styles.bannerImage}
                style={{
                  transform: `translateY(${scrollY * 0.3}px)`,
                }}
              />
            ) : null}

            {initialData.catalog.welcomeMessage && (
              <div className={styles.bannerOverlay}>
                <p>{initialData.catalog.welcomeMessage}</p>
                <div className={styles.bannerActions}>
                  <button className={styles.bannerButton} onClick={goToProducts}>
                    <ArrowDown size={20} />
                    Ver productos
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Welcome Section (si no hay banner) */}
      {!initialData.catalog.bannerUrl && !initialData.catalog.bannerImages.length && initialData.catalog.welcomeMessage && (
        <div className={styles.welcomeSection}>
          <p>{initialData.catalog.welcomeMessage}</p>
        </div>
      )}

      {/* Featured Categories */}
      <section className={styles.featuredSection}>
            <div className={styles.contentWrapper}>
          <h2>Categorías Destacadas</h2>
          {initialData.featuredCategories.length > 0 ? (
            <>
              <div className={styles.categoriesGrid}>
                {initialData.featuredCategories.map((category) => (
                  <div
                    key={category.id}
                    className={styles.categoryCard}
                  >
                    <div className={styles.categoryImage}>
                      {category.imageUrl ? (
                        <img
                          src={category.imageUrl}
                          alt={`Categoría ${category.name} - ${initialData.catalog.welcomeTitle || 'Nuestro Catálogo'}`}
                          loading="lazy"
                        />
                      ) : (
                        <div className={styles.categoryInitials}>
                          {category.name.substring(0, 2)}
                        </div>
                      )}
                    </div>
                    <div className={styles.categoryInfo}>
                      <h3>{category.name}</h3>
                      <button
                        className={styles.categoryButton}
                        onClick={() => {
                          window.location.href = `/shop/${subdomain}/products?categoryId=${category.id}`;
                        }}
                      >
                        Ir ahora
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className={styles.sectionAction}>
                <button className={styles.viewProductsBtn} onClick={goToProducts}>
                  Ver productos
                </button>
              </div>
            </>
          ) : (
            <div className={styles.comingSoonMessage}>
              <ShoppingBag size={48} />
              <h3>Próximamente categorías</h3>
              <p>Estamos preparando nuestras categorías destacadas para ti</p>
            </div>
          )}
            </div>
          </section>

          {/* Featured Products */}
          <section className={styles.featuredSection}>
            <div className={styles.contentWrapper}>
          <h2>Productos Destacados</h2>
          {initialData.featuredProducts.length > 0 ? (
            <>
              <div className={styles.productsGrid}>
                {initialData.featuredProducts.map((product) => {
                  // Obtener la primera y segunda imagen del producto
                  const firstImage = product.productImages && product.productImages.length > 0
                    ? product.productImages[0].imageUrl
                    : product.imageUrl;
                  const secondImage = product.productImages && product.productImages.length > 1
                    ? product.productImages[1].imageUrl
                    : null;

                  return (
                    <div
                      key={product.id}
                      className={styles.productCard}
                      onMouseEnter={(e) => {
                        if (secondImage) {
                          const img = e.currentTarget.querySelector(`.${styles.productImage} img`);
                          if (img) (img as HTMLImageElement).src = secondImage;
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (secondImage && firstImage) {
                          const img = e.currentTarget.querySelector(`.${styles.productImage} img`);
                          if (img) (img as HTMLImageElement).src = firstImage;
                        }
                      }}
                    >
                      <div
                        className={styles.productImage}
                        onClick={() => handleViewProduct(product.id)}
                      >
                        {firstImage ? (
                          <img
                            src={firstImage}
                            alt={`${product.name} - ${product.category?.name || 'Producto'} - ${initialData.catalog.welcomeTitle || 'Nuestro Catálogo'}`}
                            loading="lazy"
                          />
                        ) : (
                          <div className={styles.noImage}>
                            <ShoppingBag size={48} />
                          </div>
                        )}
                        {product.category && (
                          <span className={styles.productCategoryBadge}>
                            {product.category.name}
                          </span>
                        )}
                        {/* Ribbon de stock */}
                        {product.isOutOfStock && (
                          <span className={styles.stockRibbon} style={{
                            position: 'absolute',
                            top: '12px',
                            left: '12px',
                            background: 'linear-gradient(135deg, #dc2626, #b91c1c)',
                            color: 'white',
                            padding: '0.25rem 0.625rem',
                            borderRadius: '4px',
                            fontSize: '0.65rem',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            letterSpacing: '0.5px',
                            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.25)',
                            zIndex: 3,
                            whiteSpace: 'nowrap',
                          }}>
                            SIN EXISTENCIAS
                          </span>
                        )}
                        {!product.isOutOfStock && product.isLowStock && product.availableStock !== Infinity && (
                          <span className={styles.stockRibbon} style={{
                            position: 'absolute',
                            top: '12px',
                            left: '12px',
                            background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                            color: 'white',
                            padding: '0.25rem 0.625rem',
                            borderRadius: '4px',
                            fontSize: '0.65rem',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            letterSpacing: '0.5px',
                            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.25)',
                            zIndex: 3,
                            whiteSpace: 'nowrap',
                          }}>
                            ÚLTIMAS {product.availableStock || 0} UNIDADES
                          </span>
                        )}
                      </div>
                      <div className={styles.productInfo}>
                        <h3 className={styles.productName}>{product.name}</h3>
                        {product.price && (
                          <span className={styles.productPrice}>
                            ${parseFloat(product.price.toString()).toFixed(2)}
                          </span>
                        )}
                        <div className={styles.productButtons}>
                          <button
                            className={styles.viewProductBtn}
                            onClick={() => handleViewProduct(product.id)}
                          >
                            Ver detalles
                          </button>
                          <button
                            className={`${styles.addToCartBtn} ${isInCart(product.id) ? styles.inCart : ''}`}
                            onClick={() => handleAddToCart(product)}
                            disabled={!product.price || product.isOutOfStock}
                            title={product.isOutOfStock ? 'Producto sin existencias disponibles' : undefined}
                          >
                            {product.isOutOfStock ? (
                              <>Sin existencias</>
                            ) : isInCart(product.id) ? (
                              <>+ Agregar ({getItemQuantity(product.id)})</>
                            ) : (
                              <>Agregar al carrito</>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className={styles.sectionAction}>
                <button className={styles.viewProductsBtn} onClick={goToProducts}>
                  Ver todos los productos
                </button>
              </div>
            </>
          ) : (
            <div className={styles.comingSoonMessage}>
              <ShoppingBag size={48} />
              <h3>Próximamente productos</h3>
              <p>Estamos preparando nuestros productos destacados para ti</p>
            </div>
          )}
        </div>
      </section>

      {/* Sidebar del carrito */}
      <CartSidebar
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        subdomain={subdomain}
        primaryColor={initialData.catalog.primaryColor}
        secondaryColor={initialData.catalog.secondaryColor}
      />

      {/* Footer */}
      <footer className={styles.footer}>
          <div className={styles.footerContent}>
            {/* Contact Info */}
            {(initialData.catalog.contactPhone || initialData.catalog.contactEmail || initialData.catalog.contactAddress) && (
              <div className={styles.footerSection}>
                <h3>Contacto</h3>
                {initialData.catalog.contactPhone && (
                  <div className={styles.contactItem}>
                    <Phone size={18} />
                    <span>{initialData.catalog.contactPhone}</span>
                  </div>
                )}
                {initialData.catalog.contactEmail && (
                  <div className={styles.contactItem}>
                    <Mail size={18} />
                    <span>{initialData.catalog.contactEmail}</span>
                  </div>
                )}
                {initialData.catalog.contactAddress && (
                  <div className={styles.contactItem}>
                    <MapPin size={18} />
                    <span>{initialData.catalog.contactAddress}</span>
                  </div>
                )}
              </div>
            )}

            {/* Social Media */}
            {(initialData.catalog.socialFacebook || initialData.catalog.socialInstagram || initialData.catalog.socialWhatsapp) && (
              <div className={styles.footerSection}>
                <h3>Síguenos</h3>
                <div className={styles.socialLinks}>
                  {initialData.catalog.socialFacebook && (
                    <a
                      href={initialData.catalog.socialFacebook}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.socialLink}
                    >
                      <Facebook size={24} />
                    </a>
                  )}
                  {initialData.catalog.socialInstagram && (
                    <a
                      href={initialData.catalog.socialInstagram}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.socialLink}
                    >
                      <Instagram size={24} />
                    </a>
                  )}
                  {initialData.catalog.socialWhatsapp && (
                    <a
                      href={`https://wa.me/${initialData.catalog.socialWhatsapp.replace(/\D/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.socialLink}
                    >
                      <MessageCircle size={24} />
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>

        <div className={styles.footerBottom}>
          <p>© {new Date().getFullYear()} - Todos los derechos reservados</p>
        </div>
      </footer>
    </div>
  );
}

