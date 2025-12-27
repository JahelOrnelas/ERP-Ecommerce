'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Search, X, Loader2 } from 'lucide-react';
import styles from './CategorySearchInput.module.css';

const CategorySearchInput = ({
  onSelect = () => { },
  onSearch = async () => [],
  placeholder = 'Buscar categorías...',
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const inputRef = useRef(null);
  const resultsRef = useRef(null);
  const debounceTimerRef = useRef(null);

  // Búsqueda con debounce
  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      setShowResults(false);
      return;
    }

    // Limpiar timer anterior
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    // Nuevo timer
    debounceTimerRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const searchResults = await onSearch(query);
        setResults(searchResults);
        setShowResults(true);
      } catch (error) {
        console.error('Error en búsqueda:', error);
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [query, onSearch]);

  // Click fuera para cerrar
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        resultsRef.current &&
        !resultsRef.current.contains(event.target) &&
        inputRef.current &&
        !inputRef.current.contains(event.target)
      ) {
        setShowResults(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleClear = () => {
    setQuery('');
    setResults([]);
    setShowResults(false);
    setHighlightedIndex(-1);
    inputRef.current?.focus();
  };

  const handleSelectResult = (result) => {
    onSelect(result);
    setQuery('');
    setResults([]);
    setShowResults(false);
    setHighlightedIndex(-1);
  };

  const handleKeyDown = (e) => {
    if (!showResults || results.length === 0) {
      if (e.key === 'Escape') {
        handleClear();
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex((prev) =>
          prev < results.length - 1 ? prev + 1 : prev
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : -1));
        break;
      case 'Enter':
        e.preventDefault();
        if (highlightedIndex >= 0 && highlightedIndex < results.length) {
          handleSelectResult(results[highlightedIndex]);
        }
        break;
      case 'Escape':
        e.preventDefault();
        handleClear();
        break;
    }
  };

  return (
    <div className={styles.searchContainer}>
      <div className={styles.searchInputWrapper}>
        <Search size={18} className={styles.searchIcon} />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => {
            if (results.length > 0) setShowResults(true);
          }}
          placeholder={placeholder}
          className={styles.searchInput}
          aria-label="Buscar categorías"
          aria-autocomplete="list"
          aria-controls="search-results"
          aria-expanded={showResults}
        />
        {loading && <Loader2 size={18} className={`${styles.loadingIcon} ${styles.spinning}`} />}
        {query && !loading && (
          <button
            onClick={handleClear}
            className={styles.clearButton}
            aria-label="Limpiar búsqueda"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {showResults && (
        <div ref={resultsRef} id="search-results" className={styles.searchResults} role="listbox">
          {results.length === 0 ? (
            <div className={styles.noResults}>No se encontraron categorías</div>
          ) : (
            results.map((result, index) => (
              <button
                key={result.id}
                onClick={() => handleSelectResult(result)}
                className={`${styles.searchResultItem} ${index === highlightedIndex ? styles.highlighted : ''
                  }`}
                role="option"
                aria-selected={index === highlightedIndex}
              >
                <div className={styles.resultMain}>
                  <span className={styles.resultName}>{result.name}</span>
                  {result.breadcrumbs && result.breadcrumbs.length > 0 && (
                    <span className={styles.resultPath}>
                      {result.breadcrumbs.map(b => b.name).join(' / ')}
                    </span>
                  )}
                </div>
                {(result.childrenCount > 0 || result.productsCount > 0) && (
                  <div className={styles.resultMeta}>
                    {result.childrenCount > 0 && (
                      <span className={styles.metaBadge}>{result.childrenCount} sub</span>
                    )}
                    {result.productsCount > 0 && (
                      <span className={styles.metaBadge}>{result.productsCount} prod</span>
                    )}
                  </div>
                )}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default CategorySearchInput;

