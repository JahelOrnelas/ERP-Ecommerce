import React, { useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import { Package, DollarSign } from 'lucide-react';
import { formatCurrency } from '../utils/ticketsConceptHelpers';
import styles from '../TicketsConcept.module.css';

const AutocompleteDropdown = ({
  isOpen,
  inputRef,
  searchResults,
  selectedIndex,
  onSelect,
  onClose,
  minCharacters = 3
}) => {
  const dropdownRef = useRef(null);
  const [position, setPosition] = React.useState({ top: 0, left: 0, width: 0 });

  // Calcular posición del dropdown basado en el input
  useEffect(() => {
    if (isOpen && inputRef?.current) {
      const updatePosition = () => {
        const rect = inputRef.current.getBoundingClientRect();
        const scrollY = window.scrollY || window.pageYOffset;
        const scrollX = window.scrollX || window.pageXOffset;

        setPosition({
          top: rect.bottom + scrollY + 4, // 4px de espacio
          left: rect.left + scrollX,
          width: rect.width
        });
      };

      updatePosition();

      // Actualizar posición al hacer scroll o resize
      window.addEventListener('scroll', updatePosition, true);
      window.addEventListener('resize', updatePosition);

      return () => {
        window.removeEventListener('scroll', updatePosition, true);
        window.removeEventListener('resize', updatePosition);
      };
    }
  }, [isOpen, inputRef]);

  // Cerrar al hacer clic fuera (usar click con captura para permitir clicks en items)
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e) => {
      // Solo cerrar si el click fue fuera del dropdown y del input
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target) &&
        inputRef?.current &&
        !inputRef.current.contains(e.target)
      ) {
        if (onClose) {
          onClose();
        }
      }
    };

    // Usar captura en fase de burbuja para que se procese después de los clicks en items
    document.addEventListener('click', handleClickOutside, true);
    return () => {
      document.removeEventListener('click', handleClickOutside, true);
    };
  }, [isOpen, onClose, inputRef]);

  // Auto-scroll al item seleccionado
  useEffect(() => {
    if (dropdownRef.current && selectedIndex >= 0) {
      const selectedItem = dropdownRef.current.querySelector(
        `[data-index="${selectedIndex}"]`
      );
      if (selectedItem) {
        selectedItem.scrollIntoView({
          block: 'nearest',
          behavior: 'smooth'
        });
      }
    }
  }, [selectedIndex]);

  if (!isOpen) return null;

  const dropdownContent = (
    <div
      ref={dropdownRef}
      className={styles.autocompleteDropdown}
      style={{
        position: 'fixed',
        top: `${position.top}px`,
        left: `${position.left}px`,
        minWidth: `${position.width}px`,
        maxWidth: '500px'
      }}
    >
      <div className={styles.autocompleteList}>
        {searchResults.length > 0 ? (
          searchResults.map((product, index) => (
            <div
              key={product.id}
              data-index={index}
              onMouseDown={(e) => {
                // Prevenir que el evento se propague y cierre el dropdown
                e.stopPropagation();
              }}
              onClick={(e) => {
                e.stopPropagation();
                console.log('Dropdown item clicked', { product: product.name, hasOnSelect: !!onSelect });
                // Llamar a onSelect directamente
                if (onSelect) {
                  console.log('Calling onSelect');
                  onSelect(product);
                } else {
                  console.warn('onSelect is not defined');
                }
              }}
              className={`${styles.autocompleteItem} ${index === selectedIndex ? styles.autocompleteItemActive : ''
                }`}
              style={{ cursor: 'pointer' }}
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
        ) : (
          <div className={styles.autocompleteNoResults}>
            Escribe al menos {minCharacters} caracteres para buscar...
          </div>
        )}
      </div>
    </div>
  );

  // Renderizar como portal en el body
  return ReactDOM.createPortal(dropdownContent, document.body);
};

export default AutocompleteDropdown;

