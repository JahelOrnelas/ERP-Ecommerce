'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X, Loader2 } from 'lucide-react';
import styles from './SearchDropdown.module.css';

interface Product {
  id: string;
  name: string;
  imageUrl: string | null;
  productImages?: Array<{
    id: string;
    imageUrl: string;
    position: number;
  }>;
  category: {
    id: string;
    name: string;
  } | null;
  price: number | null;
}

interface SearchDropdownProps {
  subdomain: string;
  onProductClick?: (productId: string) => void;
}

export const SearchDropdown: React.FC<SearchDropdownProps> = ({
  subdomain,
  onProductClick
}) => {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState('');
  const [results, setResults] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Cerrar dropdown al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setSelectedIndex(-1);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Buscar productos con debounce
  useEffect(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    if (searchTerm.trim().length < 2) {
      setResults([]);
      setIsOpen(false);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setIsOpen(true);

    timeoutRef.current = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/catalog/${subdomain}/products-filtered?search=${encodeURIComponent(searchTerm.trim())}&limit=8`
        );

        if (response.ok) {
          const data = await response.json();
          setResults(data.products || []);
        } else {
          setResults([]);
        }
      } catch (error) {
        console.error('Error searching products:', error);
        setResults([]);
      } finally {
        setIsLoading(false);
      }
    }, 300);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [searchTerm, subdomain]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    setSelectedIndex(-1);
  };

  const handleInputFocus = () => {
    if (results.length > 0 || searchTerm.trim().length >= 2) {
      setIsOpen(true);
    }
  };

  // Función helper para registrar búsqueda
  const recordSearch = async (term: string) => {
    try {
      const response = await fetch('/api/catalog/customer/activities', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          activityType: 'SEARCH_PERFORMED',
          searchTerm: term,
        }),
      });

      // Si no está autenticado o hay error, guardar en localStorage
      if (!response.ok) {
        const { saveActivityToLocalStorage } = await import('@/lib/catalog/localStorage-activities');
        saveActivityToLocalStorage({
          activityType: 'SEARCH_PERFORMED',
          searchTerm: term,
        });
      }
    } catch (error) {
      // Si falla (cliente no autenticado o error de red), guardar en localStorage
      const { saveActivityToLocalStorage } = await import('@/lib/catalog/localStorage-activities');
      saveActivityToLocalStorage({
        activityType: 'SEARCH_PERFORMED',
        searchTerm: term,
      });
    }
  };

  const handleProductClick = (productId: string) => {
    // Registrar búsqueda si hay término
    if (searchTerm.trim()) {
      recordSearch(searchTerm.trim());
    }
    
    if (onProductClick) {
      onProductClick(productId);
    } else {
      router.push(`/shop/${subdomain}/products/${productId}`);
    }
    setSearchTerm('');
    setIsOpen(false);
    setResults([]);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || results.length === 0) {
      if (e.key === 'Enter' && searchTerm.trim()) {
        // Registrar búsqueda antes de navegar
        recordSearch(searchTerm.trim());
        router.push(`/shop/${subdomain}/products?search=${encodeURIComponent(searchTerm.trim())}`);
        setSearchTerm('');
        setIsOpen(false);
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex((prev) => (prev < results.length - 1 ? prev + 1 : prev));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : -1));
        break;
      case 'Enter':
        e.preventDefault();
        if (selectedIndex >= 0 && selectedIndex < results.length) {
          handleProductClick(results[selectedIndex].id);
        } else if (searchTerm.trim()) {
          // Registrar búsqueda antes de navegar
          recordSearch(searchTerm.trim());
          router.push(`/shop/${subdomain}/products?search=${encodeURIComponent(searchTerm.trim())}`);
          setSearchTerm('');
          setIsOpen(false);
        }
        break;
      case 'Escape':
        setIsOpen(false);
        setSelectedIndex(-1);
        break;
    }
  };

  const handleClear = () => {
    setSearchTerm('');
    setResults([]);
    setIsOpen(false);
    setSelectedIndex(-1);
    inputRef.current?.focus();
  };

  const getProductImage = (product: Product) => {
    return product.productImages && product.productImages.length > 0
      ? product.productImages[0].imageUrl
      : product.imageUrl;
  };

  return (
    <div className={styles.searchContainer} ref={searchRef}>
      <div className={styles.searchInputWrapper}>
        <Search className={styles.searchIcon} size={20} />
        <input
          ref={inputRef}
          type="text"
          placeholder="Buscar productos..."
          value={searchTerm}
          onChange={handleInputChange}
          onFocus={handleInputFocus}
          onKeyDown={handleKeyDown}
          className={styles.searchInput}
        />
        {isLoading && (
          <Loader2 className={styles.loaderIcon} size={20} />
        )}
        {searchTerm && !isLoading && (
          <button
            type="button"
            onClick={handleClear}
            className={styles.clearButton}
            aria-label="Limpiar búsqueda"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {isOpen && (
        <div className={styles.dropdown}>
          {isLoading ? (
            <div className={styles.loadingState}>
              <Loader2 className={styles.spinner} size={24} />
              <span>Buscando productos...</span>
            </div>
          ) : results.length > 0 ? (
            <>
              <div className={styles.resultsHeader}>
                <span>{results.length} resultado{results.length !== 1 ? 's' : ''} encontrado{results.length !== 1 ? 's' : ''}</span>
              </div>
              <div className={styles.resultsList}>
                {results.map((product, index) => {
                  const productImage = getProductImage(product);
                  return (
                    <div
                      key={product.id}
                      className={`${styles.resultItem} ${index === selectedIndex ? styles.selected : ''}`}
                      onClick={() => handleProductClick(product.id)}
                      onMouseEnter={() => setSelectedIndex(index)}
                    >
                      <div className={styles.resultImage}>
                        {productImage ? (
                          <img
                            src={productImage}
                            alt={product.name}
                            loading="lazy"
                          />
                        ) : (
                          <div className={styles.noImage}>
                            <Search size={20} />
                          </div>
                        )}
                      </div>
                      <div className={styles.resultInfo}>
                        <h4 className={styles.resultName}>{product.name}</h4>
                        <div className={styles.resultMeta}>
                          {product.category && (
                            <span className={styles.resultCategory}>{product.category.name}</span>
                          )}
                          {product.price && (
                            <span className={styles.resultPrice}>
                              ${parseFloat(product.price.toString()).toFixed(2)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              {searchTerm.trim() && (
                <div className={styles.viewAll}>
                  <button
                    onClick={() => {
                      recordSearch(searchTerm.trim());
                      router.push(`/shop/${subdomain}/products?search=${encodeURIComponent(searchTerm.trim())}`);
                      setSearchTerm('');
                      setIsOpen(false);
                    }}
                    className={styles.viewAllButton}
                  >
                    Ver todos los resultados para "{searchTerm}"
                  </button>
                </div>
              )}
            </>
          ) : searchTerm.trim().length >= 2 ? (
            <div className={styles.emptyState}>
              <Search size={32} />
              <p>No se encontraron productos</p>
              <span>Intenta con otros términos de búsqueda</span>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
};
