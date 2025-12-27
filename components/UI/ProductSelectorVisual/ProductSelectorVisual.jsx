'use client';

import React, { useState, useMemo } from 'react';
import { Search, Package, Check, X, Loader2 } from 'lucide-react';
import TextInput from '../TextInput/TextInput';
import styles from './ProductSelectorVisual.module.css';

const ProductSelectorVisual = ({
  products = [],
  selectedIds = [],
  onChange,
  maxSelections,
  loading = false,
  placeholder = 'Buscar productos...',
  emptyMessage = 'No hay productos disponibles',
  showCounter = true,
}) => {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredProducts = useMemo(() => {
    if (!searchTerm.trim()) return products;

    const term = searchTerm.toLowerCase();
    return products.filter(product =>
      product.name.toLowerCase().includes(term) ||
      product.sku?.toLowerCase().includes(term) ||
      product.description?.toLowerCase().includes(term)
    );
  }, [products, searchTerm]);

  const handleToggleProduct = (productId) => {
    if (selectedIds.includes(productId)) {
      // Deseleccionar
      onChange(selectedIds.filter(id => id !== productId));
    } else {
      // Seleccionar (si no hay máximo o no se ha alcanzado el máximo)
      if (maxSelections === undefined || selectedIds.length < maxSelections) {
        onChange([...selectedIds, productId]);
      }
    }
  };

  const handleClearAll = () => {
    onChange([]);
  };

  const isSelected = (productId) => selectedIds.includes(productId);
  const canSelectMore = maxSelections === undefined || selectedIds.length < maxSelections;
  const selectionCount = selectedIds.length;

  if (loading) {
    return (
      <div className={styles.loadingContainer}>
        <Loader2 size={32} className={styles.spinner} />
        <p>Cargando productos...</p>
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className={styles.emptyContainer}>
        <Package size={48} className={styles.emptyIcon} />
        <p>{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* Header con búsqueda y contador */}
      <div className={styles.header}>
        <div className={styles.searchBox}>
          <TextInput
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder={placeholder}
            icon={Search}
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className={styles.clearSearch}
            >
              <X size={16} />
            </button>
          )}
        </div>

        {showCounter && maxSelections !== undefined && (
          <div className={styles.counter}>
            <span className={selectionCount >= maxSelections ? styles.counterFull : styles.counterNormal}>
              {selectionCount} / {maxSelections}
            </span>
            {selectionCount > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className={styles.clearAll}
              >
                Limpiar
              </button>
            )}
          </div>
        )}
        {showCounter && maxSelections === undefined && selectionCount > 0 && (
          <div className={styles.counter}>
            <span className={styles.counterNormal}>
              {selectionCount} {selectionCount === 1 ? 'producto' : 'productos'} seleccionado{selectionCount === 1 ? '' : 's'}
            </span>
            <button
              type="button"
              onClick={handleClearAll}
              className={styles.clearAll}
            >
              Limpiar
            </button>
          </div>
        )}
      </div>

      {/* Grid de productos */}
      <div className={styles.grid}>
        {filteredProducts.length === 0 ? (
          <div className={styles.noResults}>
            <p>No se encontraron productos</p>
          </div>
        ) : (
          filteredProducts.map(product => {
            const selected = isSelected(product.id);
            const disabled = !selected && !canSelectMore;

            return (
              <div
                key={product.id}
                className={`${styles.productCard} ${selected ? styles.selected : ''} ${disabled ? styles.disabled : ''}`}
                onClick={() => !disabled && handleToggleProduct(product.id)}
              >
                {/* Checkbox visual */}
                <div className={styles.checkbox}>
                  {selected && <Check size={16} />}
                </div>

                {/* Imagen del producto */}
                <div className={styles.imageContainer}>
                  {(() => {
                    // Priorizar productImages si existe, luego imageUrl legacy
                    const imageUrl = product.productImages?.[0]?.imageUrl || product.imageUrl;
                    if (imageUrl) {
                      return (
                        <img
                          src={imageUrl}
                          alt={product.name}
                          className={styles.image}
                          onError={(e) => {
                            // Si falla la imagen, mostrar placeholder
                            e.target.style.display = 'none';
                          }}
                        />
                      );
                    }
                    return null;
                  })()}
                  {(!product.productImages?.[0]?.imageUrl && !product.imageUrl) && (
                    <div className={styles.noImage}>
                      <Package size={32} />
                    </div>
                  )}
                </div>

                {/* Info del producto */}
                <div className={styles.info}>
                  <h4 className={styles.name}>{product.name}</h4>
                  {product.sku && (
                    <p className={styles.sku}>SKU: {product.sku}</p>
                  )}
                  {product.price && (
                    <p className={styles.price}>
                      ${parseFloat(product.price).toFixed(2)}
                    </p>
                  )}
                </div>

                {/* Overlay cuando está deshabilitado */}
                {disabled && (
                  <div className={styles.disabledOverlay}>
                    <span>Máximo alcanzado</span>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Mensaje de ayuda */}
      {maxSelections !== undefined && !canSelectMore && (
        <div className={styles.maxReached}>
          Has alcanzado el máximo de {maxSelections} productos. Deselecciona uno para agregar otro.
        </div>
      )}
    </div>
  );
};

export default ProductSelectorVisual;
