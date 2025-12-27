'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Search, Plus, ChevronUp, ChevronDown, Trash2, MoreVertical } from 'lucide-react';
import styles from './DataTable.module.css';
import { SkeletonTable, SkeletonLine } from '../UI/Skeleton/Skeleton';

/**
 * DataTable - Componente de tabla reutilizable con funcionalidad avanzada
 */
const DataTable = ({
  data = [],
  columns = [],
  title = "Tabla",
  subtitle,
  filters = [],
  onAdd,
  onEdit,
  onDelete,
  onBulkDelete,
  enableSearch = true,
  searchPlaceholder = "Buscar...",
  emptyMessage = "No hay elementos para mostrar",
  loading = false,
  infiniteScroll = false,
  className = '',
  itemKey = 'id',
  enableSelection = false,
  onSelectionChange,
  renderActions,
  addButtonText = "Agregar",
  clearSelection,
  headerActions,
  onRowClick,
  ...props
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortColumn, setSortColumn] = useState(null);
  const [sortDirection, setSortDirection] = useState('asc');
  const [selectedItems, setSelectedItems] = useState([]);
  const [activeFilters, setActiveFilters] = useState({});
  const [displayedItemsCount, setDisplayedItemsCount] = useState(50);
  const tableBodyRef = useRef(null);

  // Limpiar selección cuando se solicite desde el padre
  useEffect(() => {
    if (clearSelection) {
      setSelectedItems([]);
    }
  }, [clearSelection]);

  // Filtrar items basado en búsqueda
  const searchedItems = useMemo(() => {
    if (!searchTerm.trim()) return data;

    return data.filter(item => {
      return columns.some(column => {
        const value = typeof column.accessor === 'function'
          ? column.accessor(item)
          : item[column.accessor || column.key];

        return String(value || '').toLowerCase().includes(searchTerm.toLowerCase());
      });
    });
  }, [data, searchTerm, columns]);

  // Aplicar filtros
  const filteredItems = useMemo(() => {
    let filtered = searchedItems;

    filters.forEach(filter => {
      const filterValue = activeFilters[filter.key];
      if (filterValue && filter.filterFunction) {
        filtered = filtered.filter(item => filter.filterFunction(item, filterValue));
      }
    });

    return filtered;
  }, [searchedItems, activeFilters, filters]);

  // Ordenar items
  const sortedItems = useMemo(() => {
    if (!sortColumn) return filteredItems;

    const sorted = [...filteredItems];
    const column = columns.find(col => col.key === sortColumn);

    sorted.sort((a, b) => {
      let aValue = typeof column.accessor === 'function'
        ? column.accessor(a)
        : a[column.accessor || column.key];
      let bValue = typeof column.accessor === 'function'
        ? column.accessor(b)
        : b[column.accessor || column.key];

      // Handle null/undefined
      if (aValue == null) return 1;
      if (bValue == null) return -1;

      // Numeric comparison
      if (typeof aValue === 'number' && typeof bValue === 'number') {
        return sortDirection === 'asc' ? aValue - bValue : bValue - aValue;
      }

      // String comparison
      aValue = String(aValue).toLowerCase();
      bValue = String(bValue).toLowerCase();

      if (sortDirection === 'asc') {
        return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
      } else {
        return aValue > bValue ? -1 : aValue < bValue ? 1 : 0;
      }
    });

    return sorted;
  }, [filteredItems, sortColumn, sortDirection, columns]);

  // Items a mostrar (para infinite scroll)
  const displayedItems = useMemo(() => {
    if (!infiniteScroll) return sortedItems;
    return sortedItems.slice(0, displayedItemsCount);
  }, [sortedItems, displayedItemsCount, infiniteScroll]);

  // Manejar scroll infinito
  useEffect(() => {
    if (!infiniteScroll || !tableBodyRef.current) return;

    const handleScroll = () => {
      const element = tableBodyRef.current;
      if (!element) return;

      const { scrollTop, scrollHeight, clientHeight } = element;
      const scrollPercentage = (scrollTop + clientHeight) / scrollHeight;

      if (scrollPercentage > 0.8 && displayedItemsCount < sortedItems.length) {
        setDisplayedItemsCount(prev => Math.min(prev + 50, sortedItems.length));
      }
    };

    const element = tableBodyRef.current;
    element.addEventListener('scroll', handleScroll);
    return () => element.removeEventListener('scroll', handleScroll);
  }, [infiniteScroll, displayedItemsCount, sortedItems.length]);

  const handleSort = (columnKey) => {
    const column = columns.find(col => col.key === columnKey);
    if (!column || column.sortable === false) return;

    if (sortColumn === columnKey) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(columnKey);
      setSortDirection('asc');
    }
  };

  const handleSelectItem = (item) => {
    // Prevenir selección de items del sistema
    if (item.isSystem === true) {
      return;
    }

    const isSelected = selectedItems.some(selected => selected[itemKey] === item[itemKey]);
    let newSelection;

    if (isSelected) {
      newSelection = selectedItems.filter(selected => selected[itemKey] !== item[itemKey]);
    } else {
      newSelection = [...selectedItems, item];
    }

    setSelectedItems(newSelection);
    if (onSelectionChange) onSelectionChange(newSelection);
  };

  const handleSelectAll = () => {
    if (selectedItems.length === displayedItems.length) {
      setSelectedItems([]);
      if (onSelectionChange) onSelectionChange([]);
    } else {
      // Solo seleccionar items que no sean del sistema
      const selectableItems = displayedItems.filter(item => item.isSystem !== true);
      setSelectedItems([...selectableItems]);
      if (onSelectionChange) onSelectionChange([...selectableItems]);
    }
  };

  const handleFilterChange = (filterKey, value) => {
    setActiveFilters(prev => ({
      ...prev,
      [filterKey]: value
    }));
  };

  const handleBulkDelete = () => {
    if (onBulkDelete && selectedItems.length > 0) {
      onBulkDelete(selectedItems);
      // No limpiar la selección aquí, se limpiará cuando se confirme la eliminación
    }
  };

  const renderSortIcon = (columnKey) => {
    if (sortColumn !== columnKey) {
      return <span className={styles.sortIconInactive}>⇅</span>;
    }
    return sortDirection === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />;
  };

  // Calcular número de columnas para el skeleton
  const skeletonColumns = columns.length + (enableSelection ? 1 : 0) + ((onEdit || onDelete || renderActions) ? 1 : 0);

  if (loading) {
    return (
      <div className={`${styles.container} ${className}`} {...props}>
        {/* Header Skeleton */}
        <div className={styles.header}>
          <div className={styles.titleSection}>
            <SkeletonLine width="200px" height="24px" />
            {subtitle && <SkeletonLine width="300px" height="16px" style={{ marginTop: '8px' }} />}
          </div>
          {onAdd && (
            <div className={styles.headerActions}>
              <SkeletonLine width="120px" height="36px" />
            </div>
          )}
        </div>

        {/* Search and Filters Skeleton */}
        {(enableSearch || filters.length > 0) && (
          <div className={styles.controlsSection}>
            {enableSearch && (
              <div className={styles.searchBar}>
                <SkeletonLine width="100%" height="40px" />
              </div>
            )}
            {filters.length > 0 && (
              <div className={styles.filtersBar}>
                {filters.map((filter, index) => (
                  <div key={index} className={styles.filterItem}>
                    <SkeletonLine width="100px" height="20px" style={{ marginBottom: '8px' }} />
                    <SkeletonLine width="150px" height="36px" />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Table Skeleton */}
        <div className={styles.tableWrapper}>
          <SkeletonTable 
            columns={skeletonColumns} 
            rows={6}
            showHeader={true}
          />
        </div>
      </div>
    );
  }

  return (
    <div className={`${styles.container} ${className}`} {...props}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <h2 className={styles.title}>{title}</h2>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        </div>

        <div className={styles.headerActions}>
          {headerActions}
          {onAdd && (
            <button onClick={onAdd} className={styles.addButton}>
              <Plus size={18} />
              {addButtonText}
            </button>
          )}
        </div>
      </div>

      {/* Search and Filters */}
      {(enableSearch || filters.length > 0) && (
        <div className={styles.controlsSection}>
          {/* Search Bar */}
          {enableSearch && (
            <div className={styles.searchBar}>
              <Search size={18} className={styles.searchIcon} />
              <input
                type="text"
                placeholder={searchPlaceholder}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className={styles.searchInput}
              />
            </div>
          )}

          {/* Filters */}
          {filters.length > 0 && (
            <div className={styles.filtersBar}>
              {filters.map((filter) => (
                <div key={filter.key} className={styles.filterItem}>
                  <label className={styles.filterLabel}>{filter.label}</label>
                  {filter.type === 'select' && (
                    <select
                      value={activeFilters[filter.key] || ''}
                      onChange={(e) => handleFilterChange(filter.key, e.target.value)}
                      className={styles.filterSelect}
                    >
                      <option value="">Todos</option>
                      {filter.options?.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  )}
                  {filter.type === 'range' && (
                    <div className={styles.rangeInputs}>
                      <input
                        type="number"
                        placeholder="Min"
                        className={styles.rangeInput}
                        onChange={(e) => handleFilterChange(filter.key, {
                          ...activeFilters[filter.key],
                          min: e.target.value
                        })}
                      />
                      <span>-</span>
                      <input
                        type="number"
                        placeholder="Max"
                        className={styles.rangeInput}
                        onChange={(e) => handleFilterChange(filter.key, {
                          ...activeFilters[filter.key],
                          max: e.target.value
                        })}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Bulk Actions */}
      {enableSelection && selectedItems.length > 0 && (
        <div className={styles.bulkActions}>
          <span className={styles.bulkCount}>
            {selectedItems.length} elemento(s) seleccionado(s)
          </span>
          {onBulkDelete && (
            <button onClick={handleBulkDelete} className={styles.bulkDeleteButton}>
              <Trash2 size={16} />
              Eliminar seleccionados
            </button>
          )}
        </div>
      )}

      {/* Table */}
      <div className={styles.tableWrapper}>
        <div className={styles.tableScroll} ref={tableBodyRef}>
          {displayedItems.length === 0 ? (
            <div className={styles.emptyState}>
              <p className={styles.emptyMessage}>{emptyMessage}</p>
              {onAdd && (
                <button onClick={onAdd} className={styles.emptyAddButton}>
                  <Plus size={16} />
                  {addButtonText}
                </button>
              )}
            </div>
          ) : (
            <table className={styles.table}>
              <thead className={styles.tableHead}>
                <tr>
                  {enableSelection && (
                    <th className={styles.checkboxColumn}>
                      <input
                        type="checkbox"
                        checked={
                          displayedItems.length > 0 &&
                          displayedItems.filter(item => item.isSystem !== true).length > 0 &&
                          selectedItems.length === displayedItems.filter(item => item.isSystem !== true).length
                        }
                        ref={(input) => {
                          if (input) {
                            const selectableItems = displayedItems.filter(item => item.isSystem !== true);
                            input.indeterminate =
                              selectedItems.length > 0 &&
                              selectedItems.length < selectableItems.length;
                          }
                        }}
                        onChange={handleSelectAll}
                        className={styles.checkbox}
                      />
                    </th>
                  )}
                  {columns.map((column) => (
                    <th
                      key={column.key}
                      className={`${styles.tableHeader} ${column.sortable !== false ? styles.sortable : ''} ${styles[`align-${column.align || 'left'}`]}`}
                      style={{ width: column.width }}
                      onClick={() => column.sortable !== false && handleSort(column.key)}
                    >
                      <div className={styles.headerContent}>
                        <span>{column.label}</span>
                        {column.sortable !== false && renderSortIcon(column.key)}
                      </div>
                    </th>
                  ))}
                  {(onEdit || onDelete || renderActions) && (
                    <th className={`${styles.tableHeader} ${styles.actionsColumn}`}>
                      Acciones
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className={styles.tableBody}>
                {displayedItems.map((item, index) => {
                  const isSelected = selectedItems.some(selected => selected[itemKey] === item[itemKey]);
                  const handleRowClickEvent = (e) => {
                    // Evitar navegación si se hace clic en elementos interactivos
                    if (
                      e.target.tagName === 'INPUT' || 
                      e.target.tagName === 'BUTTON' || 
                      e.target.closest('button') ||
                      e.target.closest('[data-no-row-click]')
                    ) {
                      return;
                    }

                    // Si hay onRowClick, ejecutarlo
                    if (onRowClick) {
                      onRowClick(item, e);
                    }
                  };

                  return (
                    <tr
                      key={item[itemKey] || index}
                      className={`${styles.tableRow} ${isSelected ? styles.selected : ''} ${onRowClick ? styles.clickableRow : ''}`}
                      onClick={handleRowClickEvent}
                    >
                      {enableSelection && (
                        <td className={styles.checkboxColumn}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleSelectItem(item)}
                            onClick={(e) => e.stopPropagation()}
                            className={styles.checkbox}
                            disabled={item.isSystem === true}
                            title={item.isSystem === true ? 'Este elemento del sistema no puede ser seleccionado' : ''}
                          />
                        </td>
                      )}
                      {columns.map((column) => {
                        const value = typeof column.accessor === 'function'
                          ? column.accessor(item)
                          : item[column.accessor || column.key];

                        return (
                          <td
                            key={column.key}
                            className={`${styles.tableCell} ${styles[`align-${column.align || 'left'}`]}`}
                          >
                            {column.render ? column.render(value, item) : value}
                          </td>
                        );
                      })}
                      {(onEdit || onDelete || renderActions) && (
                        <td className={`${styles.tableCell} ${styles.actionsCell}`} data-no-row-click>
                          <div className={styles.actions} data-no-row-click>
                            {renderActions ? (
                              <div data-no-row-click>{renderActions(item)}</div>
                            ) : (
                              <>
                                {onEdit && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onEdit(item);
                                    }}
                                    className={`${styles.actionButton} ${styles.editButton}`}
                                    title="Editar"
                                  >
                                    <MoreVertical size={16} />
                                  </button>
                                )}
                                {onDelete && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onDelete(item);
                                    }}
                                    className={`${styles.actionButton} ${styles.deleteButton}`}
                                    title="Eliminar"
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Footer */}
      {displayedItems.length > 0 && (
        <div className={styles.footer}>
          <span className={styles.count}>
            Mostrando {displayedItems.length} de {sortedItems.length} elementos
            {sortedItems.length !== data.length && ` (${data.length} totales)`}
          </span>
          {infiniteScroll && displayedItems.length < sortedItems.length && (
            <span className={styles.loadingMore}>Cargando más...</span>
          )}
        </div>
      )}
    </div>
  );
};

export default DataTable;
