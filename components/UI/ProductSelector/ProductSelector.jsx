'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Search, X, Check, Package, Image as ImageIcon } from 'lucide-react';
import styles from './ProductSelector.module.css';

const ProductSelector = ({
  products = [],
  selectedIds = [],
  onChange,
  maxSelections = 4,
  loading = false,
  placeholder = "Buscar productos destacados...",
  emptyMessage = "No hay productos disponibles"
}) => {
  const [searchTerm, setSearchTerm] = useState('');

  // Filtrar productos basado en búsqueda
  const filteredProducts = useMemo(() => {
    if (!searchTerm.trim()) return products;

    return products.filter(product =>
      product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (product.description && product.description.toLowerCase().includes(searchTerm.toLowerCase()))
    );
  }, [products, searchTerm]);

  // Verificar si un producto está seleccionado
  const isSelected = (productId) => selectedIds.includes(productId);

  // Manejar selección/deselección
  const handleToggleProduct = (productId) => {
    if (isSelected(productId)) {
      // Deseleccionar
      onChange(selectedIds.filter(id => id !== productId));
    } else {
      // Seleccionar (si no excede el máximo)
      if (selectedIds.length < maxSelections) {
        onChange([...selectedIds, productId]);
      }
    }
  };

  // Remover producto seleccionado
  const handleRemoveSelected = (productId) => {
    onChange(selectedIds.filter(id => id !== productId));
  };

  // Obtener productos seleccionados para mostrar
  const selectedProducts = useMemo(() => {
    return products.filter(product => selectedIds.includes(product.id));
  }, [products, selectedIds]);

  // Función helper para obtener la imagen del producto (productImages tiene prioridad sobre imageUrl)
  const getProductImage = (product) => {
    if (product.productImages && product.productImages.length > 0) {
      return product.productImages[0].imageUrl;
    }
    return product.imageUrl;
  };

  return (
    <div className={styles.container}>
      {/* Campo de búsqueda */}
      <div className={styles.searchContainer}>
        <div className={styles.searchInput}>
          <Search size={18} className={styles.searchIcon} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={placeholder}
            className={styles.input}
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className={styles.clearButton}
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Contador de selecciones */}
      <div className={styles.selectionInfo}>
        <span className={styles.counter}>
          {selectedIds.length} / {maxSelections} seleccionados
        </span>
        {selectedIds.length > 0 && (
          <button
            onClick={() => onChange([])}
            className={styles.clearAllButton}
          >
            Limpiar todo
          </button>
        )}
      </div>

      {/* Productos seleccionados */}
      {selectedProducts.length > 0 && (
        <div className={styles.selectedContainer}>
          <h4 className={styles.selectedTitle}>Productos Destacados Seleccionados:</h4>
          <div className={styles.selectedGrid}>
            {selectedProducts.map(product => (
              <div key={product.id} className={styles.selectedItem}>
                <div className={styles.selectedImage}>
                  {getProductImage(product) ? (
                    <img src={getProductImage(product)} alt={product.name} />
                  ) : (
                    <div className={styles.noImage}>
                      <Package size={20} />
                    </div>
                  )}
                </div>
                <div className={styles.selectedInfo}>
                  <span className={styles.selectedName}>{product.name}</span>
                  <span className={styles.selectedPrice}>
                    ${product.price?.toFixed(2) || '0.00'}
                  </span>
                </div>
                <button
                  onClick={() => handleRemoveSelected(product.id)}
                  className={styles.removeButton}
                >
                  <X size={16} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Lista de productos disponibles */}
      <div className={styles.availableContainer}>
        <h4 className={styles.availableTitle}>Productos Disponibles:</h4>
        {loading ? (
          <div className={styles.loading}>
            <div className={styles.spinner}></div>
            <span>Cargando productos...</span>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className={styles.empty}>
            <Package size={32} />
            <span>{emptyMessage}</span>
          </div>
        ) : (
          <div className={styles.productsGrid}>
            {filteredProducts.map(product => (
              <div
                key={product.id}
                className={`${styles.productItem} ${isSelected(product.id) ? styles.selected : ''} ${selectedIds.length >= maxSelections && !isSelected(product.id) ? styles.disabled : ''}`}
                onClick={() => handleToggleProduct(product.id)}
              >
                <div className={styles.productImage}>
                  {getProductImage(product) ? (
                    <img src={getProductImage(product)} alt={product.name} />
                  ) : (
                    <div className={styles.noImage}>
                      <ImageIcon size={24} />
                    </div>
                  )}
                  {isSelected(product.id) && (
                    <div className={styles.selectedBadge}>
                      <Check size={16} />
                    </div>
                  )}
                </div>
                <div className={styles.productInfo}>
                  <h4 className={styles.productName}>{product.name}</h4>
                  <p className={styles.productDescription}>
                    {product.description || 'Sin descripción'}
                  </p>
                  <div className={styles.productPrice}>
                    ${product.price?.toFixed(2) || '0.00'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductSelector;
