import React, { useState } from 'react';
import PriceSelector from './PriceSelector';
import styles from './PriceSelector.module.css';

// Datos de ejemplo para demostrar la funcionalidad
const demoProducts = [
  {
    id: 1,
    name: 'Paracetamol 500mg',
    sku: 'PAR500',
    prices: [
      { id: 'retail', type: 'Público', amount: 25.50, currency: 'MXN' },
      { id: 'wholesale', type: 'Mayoreo', amount: 20.00, currency: 'MXN' },
      { id: 'pharmacy', type: 'Farmacia', amount: 22.75, currency: 'MXN' }
    ]
  },
  {
    id: 2,
    name: 'Ibuprofeno 400mg',
    sku: 'IBU400',
    prices: [
      { id: 'retail', type: 'Público', amount: 35.00, currency: 'MXN' },
      { id: 'wholesale', type: 'Mayoreo', amount: 28.00, currency: 'MXN' }
    ]
  },
  {
    id: 3,
    name: 'Aspirina 100mg',
    sku: 'ASP100',
    prices: [
      { id: 'retail', type: 'Público', amount: 15.25, currency: 'MXN' }
    ]
  }
];

const PriceSelectorDemo = () => {
  const [selectedPrices, setSelectedPrices] = useState({});

  const handlePriceSelect = (productId, priceId) => {
    setSelectedPrices(prev => ({
      ...prev,
      [productId]: priceId
    }));
  };

  return (
    <div className={styles.demoContainer}>
      <h3>Selector de Precios - Demostración</h3>
      <p>Este componente permite seleccionar entre diferentes precios disponibles para un producto.</p>

      <div className={styles.demoGrid}>
        {demoProducts.map(product => (
          <div key={product.id} className={styles.demoItem}>
            <h4>{product.name}</h4>
            <p>SKU: {product.sku}</p>
            <p>Precios disponibles: {product.prices.length}</p>

            <div className={styles.demoSelector}>
              <PriceSelector
                product={product}
                selectedPriceId={selectedPrices[product.id] || product.prices[0].id}
                onPriceSelect={(priceId) => handlePriceSelect(product.id, priceId)}
                canSelectPrice={true}
                disabled={false}
              />
            </div>

            <div className={styles.demoInfo}>
              <small>
                Precio seleccionado: {selectedPrices[product.id] || product.prices[0].id}
              </small>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default PriceSelectorDemo;
