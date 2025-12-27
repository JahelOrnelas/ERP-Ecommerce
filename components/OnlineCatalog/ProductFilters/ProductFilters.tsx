import React from 'react';
import { X, Filter } from 'lucide-react';
import { CategoryTreeFilter } from './CategoryTreeFilter';
import { CascadeFilter } from './CascadeFilter';
import { PriceRangeFilter } from './PriceRangeFilter';
import styles from './ProductFilters.module.css';

interface CategoryNode {
  id: string;
  name: string;
  slug: string;
  depth: number;
  productCount: number;
  children: CategoryNode[];
}

interface Year {
  id: string;
  value: string;
  productCount?: number;
}

interface Brand {
  id: string;
  name: string;
  productCount?: number;
  hasRelation?: boolean;
}

interface Model {
  id: string;
  name: string;
  brandId: string | null;
  productCount?: number;
  hasRelation?: boolean;
}

interface Color {
  id: string;
  name: string;
  productCount?: number;
}

interface Size {
  id: string;
  name: string;
  productCount?: number;
}

interface ProductFiltersProps {
  // Datos
  categories: CategoryNode[];
  years: Year[];
  brands: Brand[];
  models: Model[];
  colors: Color[];
  sizes: Size[];

  // Estados de filtros
  selectedCategoryId: string | null;
  selectedYearId: string | null;
  selectedBrandId: string | null;
  selectedModelId: string | null;
  selectedColorIds: string[];
  selectedSizeIds: string[];
  minPrice: number | null;
  maxPrice: number | null;
  searchTerm: string;

  // Callbacks
  onCategoryChange: (categoryId: string | null) => void;
  onYearChange: (yearId: string | null) => void;
  onBrandChange: (brandId: string | null) => void;
  onModelChange: (modelId: string | null) => void;
  onColorChange: (colorIds: string[]) => void;
  onSizeChange: (sizeIds: string[]) => void;
  onPriceChange: (min: number | null, max: number | null) => void;
  onSearchChange: (search: string) => void;
  onClearAll: () => void;

  // Estado
  loading?: boolean;
  isOpen?: boolean;
  onClose?: () => void;
}

export const ProductFilters: React.FC<ProductFiltersProps> = ({
  categories,
  years,
  brands,
  models,
  colors,
  sizes,
  selectedCategoryId,
  selectedYearId,
  selectedBrandId,
  selectedModelId,
  selectedColorIds,
  selectedSizeIds,
  minPrice,
  maxPrice,
  searchTerm,
  onCategoryChange,
  onYearChange,
  onBrandChange,
  onModelChange,
  onColorChange,
  onSizeChange,
  onPriceChange,
  onSearchChange,
  onClearAll,
  loading = false,
  isOpen = true,
  onClose
}) => {
  const hasActiveFilters =
    selectedCategoryId ||
    selectedYearId ||
    selectedBrandId ||
    selectedModelId ||
    selectedColorIds.length > 0 ||
    selectedSizeIds.length > 0 ||
    minPrice !== null ||
    maxPrice !== null ||
    searchTerm !== '';

  const handleColorToggle = (colorId: string) => {
    const newColorIds = selectedColorIds.includes(colorId)
      ? selectedColorIds.filter(id => id !== colorId)
      : [...selectedColorIds, colorId];
    onColorChange(newColorIds);
  };

  const handleSizeToggle = (sizeId: string) => {
    const newSizeIds = selectedSizeIds.includes(sizeId)
      ? selectedSizeIds.filter(id => id !== sizeId)
      : [...selectedSizeIds, sizeId];
    onSizeChange(newSizeIds);
  };

  return (
    <>
      {/* Overlay para móvil */}
      {isOpen && onClose && (
        <div className={styles.overlay} onClick={onClose} />
      )}

      <aside className={`${styles.sidebar} ${isOpen ? styles.open : ''}`}>
        <div className={styles.header}>
          <div className={styles.headerTitle}>
            <Filter size={20} />
            <h3>Filtros</h3>
          </div>
          {onClose && (
            <button className={styles.closeButton} onClick={onClose} aria-label="Cerrar filtros">
              <X size={24} />
            </button>
          )}
        </div>

        <div className={styles.content}>
          {/* Búsqueda */}
          <div className={styles.section}>
            <div className={styles.sectionHeader}>
              <h4>Buscar</h4>
              {searchTerm && (
                <button
                  className={styles.clearButton}
                  onClick={() => onSearchChange('')}
                >
                  Limpiar
                </button>
              )}
            </div>
            <input
              type="text"
              placeholder="Buscar productos..."
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              className={styles.searchInput}
            />
          </div>

          {/* Categorías */}
          {categories.length > 0 && (
            <div className={styles.section}>
              <CategoryTreeFilter
                categories={categories}
                selectedCategoryId={selectedCategoryId}
                onSelectCategory={onCategoryChange}
              />
            </div>
          )}

          {/* Precio */}
          <div className={styles.section}>
            <PriceRangeFilter
              minPrice={minPrice}
              maxPrice={maxPrice}
              onPriceChange={onPriceChange}
            />
          </div>

          {/* Año/Marca/Modelo */}
          {(years.length > 0 || brands.length > 0 || models.length > 0) && (
            <div className={styles.section}>
              <CascadeFilter
                years={years}
                brands={brands}
                models={models}
                selectedYearId={selectedYearId}
                selectedBrandId={selectedBrandId}
                selectedModelId={selectedModelId}
                onYearChange={onYearChange}
                onBrandChange={onBrandChange}
                onModelChange={onModelChange}
                loading={loading}
              />
            </div>
          )}

          {/* Colores */}
          {colors.length > 0 && (
            <div className={styles.section}>
              <div className={styles.sectionHeader}>
                <h4>Colores</h4>
                {selectedColorIds.length > 0 && (
                  <button
                    className={styles.clearButton}
                    onClick={() => onColorChange([])}
                  >
                    Limpiar
                  </button>
                )}
              </div>
              <div className={styles.checkboxList}>
                {colors.map(color => (
                  <label key={color.id} className={styles.checkbox}>
                    <input
                      type="checkbox"
                      checked={selectedColorIds.includes(color.id)}
                      onChange={() => handleColorToggle(color.id)}
                    />
                    <span>{color.name}</span>
                    {color.productCount !== undefined && (
                      <span className={styles.count}>({color.productCount})</span>
                    )}
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Tamaños */}
          {sizes.length > 0 && (
            <div className={styles.section}>
              <div className={styles.sectionHeader}>
                <h4>Tamaños</h4>
                {selectedSizeIds.length > 0 && (
                  <button
                    className={styles.clearButton}
                    onClick={() => onSizeChange([])}
                  >
                    Limpiar
                  </button>
                )}
              </div>
              <div className={styles.checkboxList}>
                {sizes.map(size => (
                  <label key={size.id} className={styles.checkbox}>
                    <input
                      type="checkbox"
                      checked={selectedSizeIds.includes(size.id)}
                      onChange={() => handleSizeToggle(size.id)}
                    />
                    <span>{size.name}</span>
                    {size.productCount !== undefined && (
                      <span className={styles.count}>({size.productCount})</span>
                    )}
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer con botón limpiar todo */}
        {hasActiveFilters && (
          <div className={styles.footer}>
            <button className={styles.clearAllButton} onClick={onClearAll}>
              Limpiar todos los filtros
            </button>
          </div>
        )}
      </aside>
    </>
  );
};

