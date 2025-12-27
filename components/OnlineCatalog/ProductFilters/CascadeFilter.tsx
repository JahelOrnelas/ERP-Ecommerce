import React from 'react';
import styles from './CascadeFilter.module.css';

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

interface CascadeFilterProps {
  years: Year[];
  brands: Brand[];
  models: Model[];
  selectedYearId: string | null;
  selectedBrandId: string | null;
  selectedModelId: string | null;
  onYearChange: (yearId: string | null) => void;
  onBrandChange: (brandId: string | null) => void;
  onModelChange: (modelId: string | null) => void;
  loading?: boolean;
}

export const CascadeFilter: React.FC<CascadeFilterProps> = ({
  years,
  brands,
  models,
  selectedYearId,
  selectedBrandId,
  selectedModelId,
  onYearChange,
  onBrandChange,
  onModelChange,
  loading = false
}) => {
  const handleYearChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value || null;
    onYearChange(value);
  };

  const handleBrandChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value || null;
    onBrandChange(value);
  };

  const handleModelChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value || null;
    onModelChange(value);
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h4>Año / Marca / Modelo</h4>
        {(selectedYearId || selectedBrandId || selectedModelId) && (
          <button
            className={styles.clearButton}
            onClick={() => {
              onYearChange(null);
              onBrandChange(null);
              onModelChange(null);
            }}
          >
            Limpiar
          </button>
        )}
      </div>

      <div className={styles.filters}>
        {/* Filtro de Año */}
        <div className={styles.filterGroup}>
          <label htmlFor="year-filter">Año</label>
          <select
            id="year-filter"
            value={selectedYearId || ''}
            onChange={handleYearChange}
            disabled={loading || years.length === 0}
            className={styles.select}
          >
            <option value="">Todos los años</option>
            {years.map(year => (
              <option key={year.id} value={year.id}>
                {year.value}
                {year.productCount !== undefined && ` (${year.productCount})`}
              </option>
            ))}
          </select>
        </div>

        {/* Filtro de Marca */}
        <div className={styles.filterGroup}>
          <label htmlFor="brand-filter">Marca</label>
          <select
            id="brand-filter"
            value={selectedBrandId || ''}
            onChange={handleBrandChange}
            disabled={loading || brands.length === 0}
            className={styles.select}
          >
            <option value="">Todas las marcas</option>
            {brands.map(brand => (
              <option
                key={brand.id}
                value={brand.id}
                className={brand.hasRelation === false ? styles.noRelation : ''}
              >
                {brand.name}
                {brand.productCount !== undefined && ` (${brand.productCount})`}
                {brand.hasRelation === false && ' *'}
              </option>
            ))}
          </select>
          {brands.some(b => b.hasRelation === false) && (
            <span className={styles.hint}>
              * Sin relación con el año seleccionado
            </span>
          )}
        </div>

        {/* Filtro de Modelo */}
        <div className={styles.filterGroup}>
          <label htmlFor="model-filter">Modelo</label>
          <select
            id="model-filter"
            value={selectedModelId || ''}
            onChange={handleModelChange}
            disabled={loading || models.length === 0}
            className={styles.select}
          >
            <option value="">Todos los modelos</option>
            {models.map(model => (
              <option
                key={model.id}
                value={model.id}
                className={model.hasRelation === false ? styles.noRelation : ''}
              >
                {model.name}
                {model.productCount !== undefined && ` (${model.productCount})`}
                {model.hasRelation === false && ' *'}
              </option>
            ))}
          </select>
          {models.some(m => m.hasRelation === false) && (
            <span className={styles.hint}>
              * Sin relación con año/marca seleccionado
            </span>
          )}
        </div>
      </div>

      {loading && (
        <div className={styles.loadingIndicator}>
          <div className={styles.spinner}></div>
          <span>Cargando opciones...</span>
        </div>
      )}
    </div>
  );
};

