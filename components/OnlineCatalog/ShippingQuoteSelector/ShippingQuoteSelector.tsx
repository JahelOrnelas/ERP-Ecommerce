'use client';

import React, { useState, useEffect } from 'react';
import { Truck, Clock, Package, Loader2, AlertCircle } from 'lucide-react';
import styles from './ShippingQuoteSelector.module.css';

interface ShippingOption {
  carrier: string;
  product: string;
  deliveryType: string;
  deliveryDays: number;
  totalCost: number;
  shipmentCount: number;
  rates: Array<{
    idRate: number;
    boxName: string;
    cost: number;
  }>;
}

interface ShippingQuoteSelectorProps {
  subdomain: string;
  cartItems: Array<{
    productId: string;
    qty: number;
  }>;
  destinationAddress: {
    street: string;
    numberExterior?: string;
    postalCode: string;
    colony?: string;
  };
  onSelect: (selectedRates: Array<{ idRate: number; carrier: string; product: string; cost: number }>) => void;
  selectedRates?: Array<{ idRate: number; carrier: string; product: string; cost: number }>;
  primaryColor?: string;
}

export default function ShippingQuoteSelector({
  subdomain,
  cartItems,
  destinationAddress,
  onSelect,
  selectedRates = [],
  primaryColor = '#007bff',
}: ShippingQuoteSelectorProps) {
  const [loading, setLoading] = useState(false);
  const [options, setOptions] = useState<ShippingOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [totalShipments, setTotalShipments] = useState(1);

  useEffect(() => {
    if (destinationAddress?.postalCode && cartItems.length > 0) {
      fetchQuotes();
    }
  }, [subdomain, destinationAddress?.postalCode, JSON.stringify(cartItems)]);

  const fetchQuotes = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/shop/${subdomain}/shipping/quote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cartItems,
          destinationAddress,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setOptions(data.data.shippingOptions || []);
        setTotalShipments(data.data.totalShipments || 1);
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Error al obtener cotizaciones');
      }
    } catch (err) {
      console.error('Error fetching quotes:', err);
      setError('Error de conexión al obtener cotizaciones');
    } finally {
      setLoading(false);
    }
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
    }).format(price);
  };

  const handleOptionSelect = (option: ShippingOption) => {
    // Seleccionar el rate de cada caja para esta opción
    // Cada rate ya tiene carrier y product en el objeto rate del endpoint
    const rates = option.rates.map((rate) => ({
      idRate: rate.idRate,
      carrier: rate.carrier || option.carrier,
      product: rate.product || option.product,
      cost: rate.cost,
    }));

    onSelect(rates);
  };

  if (loading) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>
          <Loader2 size={24} className={styles.spinner} />
          <span>Calculando opciones de envío...</span>
        </div>
      </div>
    );
  }

  if (error) {
    // Separar el mensaje principal de los detalles si hay saltos de línea
    const errorLines = error.split('\n');
    const mainError = errorLines[0];
    const details = errorLines.length > 1 ? errorLines.slice(1) : null;

    return (
      <div className={styles.container}>
        <div className={styles.error}>
          <AlertCircle size={20} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
            <span style={{ fontWeight: 500 }}>{mainError}</span>
            {details && details.length > 0 && (
              <ul style={{ 
                margin: 0, 
                paddingLeft: '20px', 
                fontSize: '0.875rem',
                color: 'var(--md-text-secondary)',
                lineHeight: '1.5'
              }}>
                {details.map((detail, index) => (
                  <li key={index}>{detail}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (options.length === 0) {
    return null;
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <Truck size={20} />
        <h3>Opciones de Envío</h3>
        {totalShipments > 1 && (
          <span className={styles.badge}>
            {totalShipments} guías
          </span>
        )}
      </div>

      <div className={styles.optionsList}>
        {options.map((option, index) => {
          const isSelected = selectedRates.length > 0 &&
            selectedRates[0]?.carrier === option.carrier &&
            selectedRates[0]?.product === option.product;

          return (
            <div
              key={`${option.carrier}-${option.product}-${index}`}
              className={`${styles.option} ${isSelected ? styles.selected : ''}`}
              onClick={() => handleOptionSelect(option)}
              style={{
                borderColor: isSelected ? primaryColor : undefined,
                backgroundColor: isSelected ? `${primaryColor}10` : undefined,
              }}
            >
              <div className={styles.optionHeader}>
                <div className={styles.optionInfo}>
                  <h4>{option.carrier}</h4>
                  <span className={styles.productName}>{option.product}</span>
                </div>
                <div className={styles.optionPrice}>
                  <span>{formatPrice(option.totalCost)}</span>
                  {isSelected && (
                    <div className={styles.selectedIndicator}>
                      ✓ Seleccionado
                    </div>
                  )}
                </div>
              </div>

              <div className={styles.optionDetails}>
                <div className={styles.detailItem}>
                  <Clock size={14} />
                  <span>
                    {option.deliveryDays === 0
                      ? 'Mismo día'
                      : option.deliveryDays === 1
                      ? '1 día'
                      : `${option.deliveryDays} días`}
                  </span>
                </div>
                {option.shipmentCount > 1 && (
                  <div className={styles.detailItem}>
                    <Package size={14} />
                    <span>{option.shipmentCount} paquetes</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {selectedRates.length > 0 && (
        <div className={styles.selectedSummary}>
          <strong>Total envío:</strong> {formatPrice(selectedRates.reduce((sum, r) => sum + r.cost, 0))}
        </div>
      )}
    </div>
  );
}

