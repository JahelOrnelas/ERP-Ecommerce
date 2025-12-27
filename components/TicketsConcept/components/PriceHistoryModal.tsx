import React, { useState, useRef, useEffect } from 'react';
import { X, DollarSign, Clock, Check } from 'lucide-react';
import styles from './PriceHistoryModal.module.css';
import type { Product, ProductPrice } from '../types';

interface PriceHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  product?: Product | null;
  selectedPriceId?: string | null;
  onPriceSelect: (price: HistoricalPrice, rowIndex: number) => void;
  rowIndex: number;
  onFocusRestore?: (rowIndex: number, col: string) => void;
}

interface HistoricalPrice {
  id: string;
  amount: number;
  type: string;
  fecha: string;
}

const PriceHistoryModal: React.FC<PriceHistoryModalProps> = ({
  isOpen,
  onClose,
  product,
  selectedPriceId,
  onPriceSelect,
  rowIndex,
  onFocusRestore
}) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const modalRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Formatear moneda
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP'
    }).format(amount);
  };

  // Obtener todos los precios disponibles
  const allPrices: HistoricalPrice[] = product ? [
    { id: 'original', amount: product.price, type: 'Precio Actual', fecha: 'Actual' },
    ...(product.pricesHistorial || []).map((ph, idx) => ({
      id: `historial-${idx}`,
      amount: ph.precio,
      type: ph.nombre || 'Historial',
      fecha: ph.fecha_alta || 'Sin fecha'
    }))
  ] : [];

  // Manejar navegación con teclado
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex(prev =>
          prev < allPrices.length - 1 ? prev + 1 : 0
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex(prev =>
          prev > 0 ? prev - 1 : allPrices.length - 1
        );
        break;
      case 'Enter':
        e.preventDefault();
        if (allPrices[selectedIndex]) {
          onPriceSelect(allPrices[selectedIndex], rowIndex);
          onClose();
          // Restaurar focus al campo de precio después de un breve delay
          setTimeout(() => {
            if (onFocusRestore) {
              onFocusRestore(rowIndex, 'precio');
            }
          }, 100);
        }
        break;
      case 'Escape':
        e.preventDefault();
        onClose();
        // Restaurar focus al campo de precio después de un breve delay
        setTimeout(() => {
          if (onFocusRestore) {
            onFocusRestore(rowIndex, 'precio');
          }
        }, 100);
        break;
    }
  };

  // Enfocar modal al abrir
  useEffect(() => {
    if (isOpen && modalRef.current) {
      modalRef.current.focus();
    }
  }, [isOpen]);

  // Scroll al elemento seleccionado
  useEffect(() => {
    if (listRef.current && selectedIndex >= 0) {
      const selectedElement = listRef.current.children[selectedIndex] as HTMLElement;
      if (selectedElement) {
        selectedElement.scrollIntoView({
          block: 'nearest',
          behavior: 'smooth'
        });
      }
    }
  }, [selectedIndex]);

  // Encontrar índice inicial del precio seleccionado (solo al abrir el modal)
  useEffect(() => {
    if (isOpen && selectedPriceId && allPrices.length > 0) {
      const index = allPrices.findIndex(p => p.id === selectedPriceId);
      if (index >= 0) {
        setSelectedIndex(index);
      } else {
        // Si no encuentra el precio seleccionado, empezar en el primer precio
        setSelectedIndex(0);
      }
    } else if (isOpen && allPrices.length > 0) {
      // Si no hay precio seleccionado, empezar en el primer precio
      setSelectedIndex(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, selectedPriceId]); // Removemos allPrices de las dependencias

  // Resetear estado cuando se cierre el modal
  useEffect(() => {
    if (!isOpen) {
      setSelectedIndex(0);
    }
  }, [isOpen]);

  // Retornar null al final, después de todos los hooks
  if (!isOpen || !product) return null;

  return (
    <div className={styles.overlay} onClick={() => {
      onClose();
      // Restaurar focus al campo de precio después de un breve delay
      setTimeout(() => {
        if (onFocusRestore) {
          onFocusRestore(rowIndex, 'precio');
        }
      }, 100);
    }}>
      <div
        className={styles.modal}
        onClick={(e) => e.stopPropagation()}
        ref={modalRef}
        tabIndex={0}
        onKeyDown={handleKeyDown}
      >
        <div className={styles.header}>
          <div className={styles.headerContent}>
            <DollarSign size={20} />
            <h3>Historial de Precios</h3>
            <span className={styles.productName}>{product.name}</span>
          </div>
          <button onClick={() => {
            onClose();
            // Restaurar focus al campo de precio después de un breve delay
            setTimeout(() => {
              if (onFocusRestore) {
                onFocusRestore(rowIndex, 'precio');
              }
            }, 100);
          }} className={styles.closeButton}>
            <X size={16} />
          </button>
        </div>

        <div className={styles.content}>
          <div className={styles.instructions}>
            <p>Selecciona un precio usando las flechas ↑↓ y presiona Enter para aplicarlo</p>
          </div>

          <div className={styles.pricesList} ref={listRef}>
            {allPrices.map((price, index) => (
              <div
                key={price.id}
                className={`${styles.priceItem} ${index === selectedIndex ? styles.selected : ''}`}
                onClick={() => {
                  onPriceSelect(price, rowIndex);
                  onClose();
                  // Restaurar focus al campo de precio después de un breve delay
                  setTimeout(() => {
                    if (onFocusRestore) {
                      onFocusRestore(rowIndex, 'precio');
                    }
                  }, 100);
                }}
              >
                <div className={styles.priceInfo}>
                  <div className={styles.priceHeader}>
                    <span className={styles.priceType}>{price.type}</span>
                    <span className={styles.priceAmount}>{formatCurrency(price.amount)}</span>
                  </div>
                  <div className={styles.priceDetails}>
                    <Clock size={12} />
                    <span>{price.fecha}</span>
                  </div>
                </div>
                {index === selectedIndex && (
                  <Check size={16} className={styles.checkIcon} />
                )}
              </div>
            ))}
          </div>
        </div>

        <div className={styles.footer}>
          <div className={styles.shortcuts}>
            <span><kbd>↑↓</kbd> Navegar</span>
            <span><kbd>Enter</kbd> Seleccionar</span>
            <span><kbd>Esc</kbd> Cerrar</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PriceHistoryModal;

