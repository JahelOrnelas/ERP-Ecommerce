'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Filter, X, ArrowLeft, Loader2 } from 'lucide-react';
import { ProductCard } from '@/components/OnlineCatalog/ProductCard/ProductCard';
import { ProductFilters } from '@/components/OnlineCatalog/ProductFilters/ProductFilters';
import { CartSidebar } from '@/components/OnlineCatalog/Cart';
import { HeaderActions } from '@/components/OnlineCatalog/HeaderActions';
import { useProductFilters } from '@/hooks/useProductFilters';
import styles from './page.module.css';
import { ProductsPageData, CategoryNode } from '@/lib/catalog/getProductsPageData';

interface ProductsClientProps {
  initialData: ProductsPageData;
  subdomain: string;
  searchParams: { [key: string]: string | string[] | undefined };
}

export default function ProductsClient({ initialData, subdomain, searchParams }: ProductsClientProps) {
  const router = useRouter();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);

  // Extraer filtros iniciales de searchParams
  const initialFilters = {
    search: typeof searchParams.search === 'string' ? searchParams.search : '',
    categoryId: typeof searchParams.categoryId === 'string' ? searchParams.categoryId : null,
    minPrice: typeof searchParams.minPrice === 'string' ? parseFloat(searchParams.minPrice) : null,
    maxPrice: typeof searchParams.maxPrice === 'string' ? parseFloat(searchParams.maxPrice) : null,
    yearId: typeof searchParams.yearId === 'string' ? searchParams.yearId : null,
    brandId: typeof searchParams.brandId === 'string' ? searchParams.brandId : null,
    modelId: typeof searchParams.modelId === 'string' ? searchParams.modelId : null,
    colorIds: typeof searchParams.colorIds === 'string'
      ? searchParams.colorIds.split(',').filter(Boolean)
      : Array.isArray(searchParams.colorIds)
        ? searchParams.colorIds.filter((id): id is string => typeof id === 'string')
        : [],
    sizeIds: typeof searchParams.sizeIds === 'string'
      ? searchParams.sizeIds.split(',').filter(Boolean)
      : Array.isArray(searchParams.sizeIds)
        ? searchParams.sizeIds.filter((id): id is string => typeof id === 'string')
        : []
  };

  // Hook de filtros con datos iniciales
  const {
    filters,
    products,
    loading,
    loadingCharacteristics,
    error,
    pagination,
    characteristics,
    applyFilter,
    clearFilters,
    loadMoreProducts,
    hasActiveFilters
  } = useProductFilters(subdomain, {
    products: initialData.products,
    pagination: initialData.pagination,
    characteristics: initialData.characteristics,
    filters: initialFilters
  });

  // Aplicar query params iniciales (solo una vez al montar)
  // Los filtros iniciales ya se pasaron al hook, no necesitamos aplicar de nuevo

  // Scroll infinito
  useEffect(() => {
    const loadMoreElement = loadMoreRef.current;

    if (!loadMoreElement) return;

    observerRef.current = new IntersectionObserver(
      (entries) => {
        const first = entries[0];
        if (first.isIntersecting && pagination.hasMore && !loading) {
          loadMoreProducts();
        }
      },
      { threshold: 0.1 }
    );

    observerRef.current.observe(loadMoreElement);

    return () => {
      if (observerRef.current && loadMoreElement) {
        observerRef.current.unobserve(loadMoreElement);
      }
    };
  }, [pagination.hasMore, loading, loadMoreProducts]);

  const goBack = () => {
    router.push(`/shop/${subdomain}`);
  };

  const primaryColor = initialData.catalog.primaryColor || '#007bff';
  const secondaryColor = initialData.catalog.secondaryColor || '#6c757d';

  // Encontrar nombre de categoría para breadcrumbs
  const findCategoryName = useCallback((categoryId: string | null): string | undefined => {
    if (!categoryId) return undefined;

    const findInTree = (nodes: CategoryNode[]): CategoryNode | undefined => {
      for (const node of nodes) {
        if (node.id === categoryId) return node;
        if (node.children.length > 0) {
          const found = findInTree(node.children);
          if (found) return found;
        }
      }
      return undefined;
    };

    return findInTree(initialData.categories)?.name;
  }, [initialData.categories]);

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
          </button>

          {initialData.catalog.logoUrl && (
            <img src={initialData.catalog.logoUrl} alt="Logo" className={styles.logo} />
          )}

          <h1>{initialData.catalog.welcomeTitle || 'Catálogo de Productos'}</h1>

          <div className={styles.headerActions}>
            <HeaderActions
              onCartClick={() => setCartOpen(true)}
              subdomain={subdomain}
              primaryColor={primaryColor}
              secondaryColor={secondaryColor}
            />

            <button
              className={styles.filterToggle}
              onClick={() => setFiltersOpen(!filtersOpen)}
            >
              <Filter size={20} />
              <span>Filtros</span>
              {hasActiveFilters && <span className={styles.filterBadge}>●</span>}
            </button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <div className={styles.main}>
        {/* Sidebar con filtros */}
        <ProductFilters
          categories={initialData.categories}
          years={characteristics.years}
          brands={characteristics.brands}
          models={characteristics.models}
          colors={characteristics.colors}
          sizes={characteristics.sizes}
          selectedCategoryId={filters.categoryId}
          selectedYearId={filters.yearId}
          selectedBrandId={filters.brandId}
          selectedModelId={filters.modelId}
          selectedColorIds={filters.colorIds}
          selectedSizeIds={filters.sizeIds}
          minPrice={filters.minPrice}
          maxPrice={filters.maxPrice}
          searchTerm={filters.search}
          onCategoryChange={(id) => applyFilter('categoryId', id)}
          onYearChange={(id) => applyFilter('yearId', id)}
          onBrandChange={(id) => applyFilter('brandId', id)}
          onModelChange={(id) => applyFilter('modelId', id)}
          onColorChange={(ids) => applyFilter('colorIds', ids)}
          onSizeChange={(ids) => applyFilter('sizeIds', ids)}
          onPriceChange={(min, max) => {
            applyFilter('minPrice', min);
            applyFilter('maxPrice', max);
          }}
          onSearchChange={(search) => applyFilter('search', search)}
          onClearAll={clearFilters}
          loading={loadingCharacteristics}
          isOpen={filtersOpen}
          onClose={() => setFiltersOpen(false)}
        />

        {/* Grid de productos */}
        <div className={styles.content}>
          {/* Breadcrumbs */}
          {hasActiveFilters && (
            <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
              <a href={`/shop/${subdomain}`} className={styles.breadcrumbLink}>
                Inicio
              </a>
              <span className={styles.breadcrumbSeparator}>/</span>
              <span className={styles.breadcrumbCurrent}>Productos</span>
              {filters.categoryId && (
                <>
                  <span className={styles.breadcrumbSeparator}>/</span>
                  <span className={styles.breadcrumbCurrent}>
                    {findCategoryName(filters.categoryId) || 'Categoría'}
                  </span>
                </>
              )}
              {filters.search && (
                <>
                  <span className={styles.breadcrumbSeparator}>/</span>
                  <span className={styles.breadcrumbCurrent}>
                    Buscando "{filters.search}"
                  </span>
                </>
              )}
            </nav>
          )}

          {/* Info bar */}
          <div className={`${styles.infoBar} ${hasActiveFilters ? styles.infoBarWithFilters : ''}`}>
            {!hasActiveFilters && (
              <p className={styles.resultsCount}>
                {loading && products.length === 0 ? (
                  'Buscando productos...'
                ) : (
                  <>
                    {products.length} producto{products.length !== 1 ? 's' : ''}
                    {pagination.hasMore && ' (mostrando primeros resultados)'}
                  </>
                )}
              </p>
            )}

            {hasActiveFilters && (
              <button className={styles.clearFiltersBtn} onClick={clearFilters}>
                <X size={16} />
                Limpiar filtros
              </button>
            )}
          </div>

          {/* Grid */}
          {error ? (
            <div className={styles.errorMessage}>
              <p>❌ {error}</p>
              <button onClick={() => window.location.reload()}>
                Reintentar
              </button>
            </div>
          ) : products.length === 0 && !loading ? (
            <div className={styles.emptyState}>
              <Filter size={64} />
              <h2>No se encontraron productos</h2>
              <p>
                {hasActiveFilters
                  ? 'Intenta ajustar los filtros para ver más resultados'
                  : 'No hay productos disponibles en este momento'}
              </p>
              {hasActiveFilters && (
                <button className={styles.clearFiltersBtn} onClick={clearFilters}>
                  Limpiar filtros
                </button>
              )}
            </div>
          ) : (
            <>
              <div className={styles.grid}>
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    primaryColor={primaryColor}
                    subdomain={subdomain}
                  />
                ))}
              </div>

              {/* Loading indicator para scroll infinito */}
              {pagination.hasMore && (
                <div ref={loadMoreRef} className={styles.loadMore}>
                  {loading && (
                    <>
                      <Loader2 className={styles.spinner} size={32} />
                      <p>Cargando más productos...</p>
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Sidebar del carrito */}
      <CartSidebar
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        subdomain={subdomain}
        primaryColor={initialData.catalog.primaryColor}
        secondaryColor={initialData.catalog.secondaryColor}
      />
    </div>
  );
}

