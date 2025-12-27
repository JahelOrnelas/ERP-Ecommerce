import React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import Button from '../Button/Button';
import styles from './PriceWarningDialog.module.css';

/**
 * Modal de advertencia para precios por debajo del margen mínimo
 */
const PriceWarningDialog = ({
  open,
  productosConPrecioBajo = [],
  margenMinimo = 6,
  onContinue,
  onCancel,
  loading = false
}) => {
  if (!open) return null;

  const formatearPrecio = (precio) => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0
    }).format(precio);
  };

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.titleContainer}>
            <AlertTriangle className={styles.warningIcon} size={24} />
            <h2 className={styles.title}>Advertencia de Precio Bajo</h2>
          </div>
          <button
            className={styles.closeButton}
            onClick={onCancel}
            disabled={loading}
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className={styles.content}>
          <p className={styles.description}>
            Los siguientes productos tienen un precio de venta por debajo del margen mínimo de <strong>{margenMinimo}%</strong>:
          </p>

          <div className={styles.productsList}>
            {productosConPrecioBajo.map((producto, index) => (
              <div key={index} className={styles.productItem}>
                <div className={styles.productHeader}>
                  <span className={styles.productName}>{producto.nombre}</span>
                  <span className={`${styles.productMargin} ${styles.lowMargin}`}>
                    {producto.porcentaje.toFixed(2)}%
                  </span>
                </div>
                <div className={styles.productDetails}>
                  <div className={styles.priceRow}>
                    <span className={styles.priceLabel}>Costo:</span>
                    <span className={styles.priceValue}>{formatearPrecio(producto.costo)}</span>
                  </div>
                  <div className={styles.priceRow}>
                    <span className={styles.priceLabel}>Precio Actual:</span>
                    <span className={styles.priceValue}>{formatearPrecio(producto.precioActual)}</span>
                  </div>
                  <div className={styles.priceRow}>
                    <span className={styles.priceLabel}>Precio Mínimo:</span>
                    <span className={`${styles.priceValue} ${styles.minPrice}`}>
                      {formatearPrecio(producto.precioMinimo)}
                    </span>
                  </div>
                  <div className={styles.priceRow}>
                    <span className={styles.priceLabel}>Diferencia:</span>
                    <span className={`${styles.priceValue} ${styles.difference}`}>
                      -{formatearPrecio(producto.diferencia)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className={styles.warning}>
            <AlertTriangle size={20} />
            <div className={styles.warningText}>
              <p><strong>¿Deseas continuar?</strong></p>
              <p className={styles.warningNote}>
                Si continúas, esta remisión se guardará como <strong>"Pendiente de Aprobación"</strong> y
                <strong> NO afectará inventarios, precios ni crédito del cliente</strong> hasta que sea aprobada por un supervisor.
              </p>
              <p className={styles.warningNote}>
                Se generará un enlace de aprobación que deberás enviar al supervisor para revisar y confirmar esta remisión.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className={styles.footer}>
          <Button
            onClick={onCancel}
            variant="secondary"
            disabled={loading}
          >
            Cancelar
          </Button>
          <Button
            onClick={onContinue}
            variant="danger"
            disabled={loading}
          >
            {loading ? 'Guardando...' : 'Continuar de Todos Modos'}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default PriceWarningDialog;

