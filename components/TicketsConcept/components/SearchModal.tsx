import React from 'react';
import { Search, Package, DollarSign } from 'lucide-react';
import { formatCurrency } from '../utils/ticketsConceptHelpers';
import styles from '../TicketsConcept.module.css';
import type { Product } from '../types';

interface SearchModalProps {
  showDropdown: boolean;
  searchQuery: string;
  searchResults: Product[];
  selectedModalIndex: number;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onClose: () => void;
  onSearch: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onProductClick: (product: Product) => void;
}

const SearchModal: React.FC<SearchModalProps> = ({
  showDropdown,
  searchQuery,
  searchResults,
  selectedModalIndex,
  searchInputRef,
  onClose,
  onSearch,
  onKeyDown,
  onProductClick
}) => {
  if (!showDropdown) return null;

  return (
    <div className={styles.searchOverlay} onClick={onClose}>
      <div className={styles.searchModal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.searchHeader}>
          <h4>Buscar Producto</h4>
          <button onClick={onClose} className={styles.closeButton}>×</button>
        </div>

        <div className={styles.searchInputContainer}>
          <Search size={16} className={styles.searchIcon} />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={onSearch}
            onKeyDown={onKeyDown}
            placeholder="Buscar por código, código de barras o nombre..."
            className={styles.searchInput}
            autoComplete="off"
          />
        </div>

        <div className={styles.searchResults}>
          {searchResults.length > 0 ? (
            searchResults.map((product, index) => (
              <div
                key={product.id}
                onClick={() => onProductClick(product)}
                className={`${styles.productItem} ${index === selectedModalIndex ? styles.productItemActive : ''
                  }`}
              >
                <div className={styles.productHeader}>
                  <span className={styles.productName}>
                    <Package size={14} />
                    {product.name}
                  </span>
                  <span className={styles.productCode}>{product.sku}</span>
                </div>
                <div className={styles.productPrice}>
                  <DollarSign size={12} />
                  {formatCurrency(product.price)}
                </div>
              </div>
            ))
          ) : searchQuery ? (
            <div className={styles.noResults}>
              No se encontraron productos. Puede crear un concepto libre.
            </div>
          ) : (
            <div className={styles.noResults}>
              Escriba para buscar productos...
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SearchModal;

