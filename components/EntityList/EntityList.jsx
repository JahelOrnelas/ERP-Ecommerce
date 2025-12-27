import React, { useState, useMemo } from 'react';
import { Search, Plus, Edit, Trash2, MoreVertical, MapPin, Phone, Mail } from 'lucide-react';
import { SkeletonLine, SkeletonBox } from '../UI/Skeleton/Skeleton';
import styles from './EntityList.module.css';

const EntityList = ({
  items = [],
  columns = [],
  title = "Lista",
  subtitle,
  onAdd,
  onEdit,
  onDelete,
  onSearch,
  searchPlaceholder = "Buscar...",
  emptyMessage = "No hay elementos para mostrar",
  loading = false,
  className = '',
  renderItem,
  renderActions,
  enableSearch = true,
  enableAdd = true,
  addButtonText = "Agregar",
  itemKey = 'id',
  isEditDisabled,
  isDeleteDisabled,
  ...props
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedItems, setSelectedItems] = useState([]);

  // Filtrar items basado en el término de búsqueda
  const filteredItems = useMemo(() => {
    if (!searchTerm.trim()) return items;

    return items.filter(item => {
      return columns.some(column => {
        const value = column.accessor ?
          (typeof column.accessor === 'function' ? column.accessor(item) : item[column.accessor]) :
          item[column.key];

        return String(value).toLowerCase().includes(searchTerm.toLowerCase());
      });
    });
  }, [items, searchTerm, columns]);

  const handleSearch = (e) => {
    const value = e.target.value;
    setSearchTerm(value);
    if (onSearch) onSearch(value);
  };

  const handleAdd = () => {
    if (onAdd) onAdd();
  };

  const handleEdit = (item) => {
    if (onEdit) onEdit(item);
  };

  const handleDelete = (item) => {
    if (onDelete) onDelete(item);
  };

  const handleItemSelect = (item, isSelected) => {
    setSelectedItems(prev =>
      isSelected
        ? [...prev, item]
        : prev.filter(selected => selected[itemKey] !== item[itemKey])
    );
  };

  const handleSelectAll = (isSelected) => {
    setSelectedItems(isSelected ? [...filteredItems] : []);
  };

  const renderItemContent = (item) => {
    if (renderItem) {
      return renderItem(item);
    }

    return (
      <div className={styles.itemContent}>
        <div className={styles.itemMain}>
          {columns.map((column, index) => {
            const value = column.accessor ?
              (typeof column.accessor === 'function' ? column.accessor(item) : item[column.accessor]) :
              item[column.key];

            return (
              <div key={column.key || index} className={styles.itemField}>
                {column.label && (
                  <span className={styles.fieldLabel}>{column.label}:</span>
                )}
                <span className={styles.fieldValue}>
                  {column.render ? column.render(value, item) : value}
                </span>
              </div>
            );
          })}
        </div>

        {renderActions && (
          <div className={styles.itemActions}>
            {renderActions(item)}
          </div>
        )}
      </div>
    );
  };

  const renderDefaultActions = (item) => {
    const editDisabled = isEditDisabled ? isEditDisabled(item) : false;
    const deleteDisabled = isDeleteDisabled ? isDeleteDisabled(item) : false;

    return (
      <div className={styles.defaultActions}>
        {onEdit && (
          <button
            onClick={() => handleEdit(item)}
            disabled={editDisabled}
            className={styles.actionButton}
            title={editDisabled ? 'No se puede editar este elemento' : 'Editar'}
          >
            <Edit size={16} />
          </button>
        )}
        {onDelete && (
          <button
            onClick={() => handleDelete(item)}
            disabled={deleteDisabled}
            className={`${styles.actionButton} ${styles.deleteButton}`}
            title={deleteDisabled ? 'No se puede eliminar este elemento' : 'Eliminar'}
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div className={`${styles.container} ${className}`} {...props}>
        {/* Header Skeleton */}
        <div className={styles.header}>
          <div className={styles.titleSection}>
            <SkeletonLine width="200px" height="24px" />
            {subtitle && <SkeletonLine width="300px" height="16px" style={{ marginTop: '8px' }} />}
          </div>
          {enableAdd && onAdd && (
            <SkeletonLine width="120px" height="36px" />
          )}
        </div>

        {/* Search Bar Skeleton */}
        {enableSearch && (
          <div className={styles.searchBar}>
            <SkeletonLine width="100%" height="40px" />
          </div>
        )}

        {/* Items Skeleton */}
        <div className={styles.itemsContainer}>
          <div className={styles.itemsList}>
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className={styles.item}>
                <div className={styles.itemContent}>
                  <div className={styles.itemMain}>
                    {columns.slice(0, 3).map((column, colIndex) => (
                      <div key={colIndex} className={styles.itemField}>
                        {column.label && (
                          <SkeletonLine width="80px" height="14px" />
                        )}
                        <SkeletonLine 
                          width={colIndex === 0 ? "200px" : colIndex === 1 ? "150px" : "100px"} 
                          height="16px" 
                        />
                      </div>
                    ))}
                  </div>
                  {(onEdit || onDelete || renderActions) && (
                    <div className={styles.itemActions} style={{ opacity: 1 }}>
                      <SkeletonBox width="32px" height="32px" />
                      <SkeletonBox width="32px" height="32px" />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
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

        {enableAdd && onAdd && (
          <button onClick={handleAdd} className={styles.addButton}>
            <Plus size={16} />
            {addButtonText}
          </button>
        )}
      </div>

      {/* Search Bar */}
      {enableSearch && (
        <div className={styles.searchBar}>
          <div className={styles.searchInput}>
            <Search size={16} className={styles.searchIcon} />
            <input
              type="text"
              placeholder={searchPlaceholder}
              value={searchTerm}
              onChange={handleSearch}
              className={styles.searchField}
            />
          </div>
        </div>
      )}

      {/* Items List */}
      <div className={styles.itemsContainer}>
        {filteredItems.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>
              <MapPin size={48} />
            </div>
            <h3 className={styles.emptyTitle}>No hay elementos</h3>
            <p className={styles.emptyMessage}>{emptyMessage}</p>
            {enableAdd && onAdd && (
              <button onClick={handleAdd} className={styles.emptyAddButton}>
                <Plus size={16} />
                {addButtonText}
              </button>
            )}
          </div>
        ) : (
          <div className={styles.itemsList}>
            {filteredItems.map((item, index) => (
              <div key={item[itemKey] || index} className={styles.item}>
                {renderItemContent(item)}
                {!renderActions && (onEdit || onDelete) && (
                  <div className={styles.itemActions}>
                    {renderDefaultActions(item)}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer Info */}
      {filteredItems.length > 0 && (
        <div className={styles.footer}>
          <span className={styles.count}>
            Mostrando {filteredItems.length} de {items.length} elementos
          </span>
        </div>
      )}
    </div>
  );
};

export default EntityList;
