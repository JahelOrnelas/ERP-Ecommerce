'use client';

import React from 'react';
import { Check, Infinity, X } from 'lucide-react';
import styles from './PlanLimitsDisplay.module.css';

const PlanLimitsDisplay = ({ planLimits }) => {
  if (!planLimits || Object.keys(planLimits).length === 0) {
    return null;
  }

  const formatLimitValue = (limit) => {
    if (limit.type === 'BOOLEAN') {
      return limit.value === 'true' ? 'Incluido' : 'No incluido';
    }

    if (limit.type === 'NUMERIC') {
      const numValue = parseInt(limit.value);
      if (numValue > 999999) {
        return 'Ilimitado';
      }
      return numValue.toLocaleString('es-MX');
    }

    return limit.value;
  };

  const getLimitIcon = (limit) => {
    if (limit.type === 'BOOLEAN') {
      return limit.value === 'true' ? (
        <Check size={18} className={styles.iconCheck} />
      ) : (
        <X size={18} className={styles.iconX} />
      );
    }

    if (limit.type === 'NUMERIC') {
      const numValue = parseInt(limit.value);
      if (numValue > 999999) {
        return <Infinity size={18} className={styles.iconInfinity} />;
      }
    }

    return <Check size={18} className={styles.iconCheck} />;
  };

  const formatCategoryName = (category) => {
    const categoryMap = {
      'BRANCHES': 'Sucursales',
      'USERS': 'Usuarios',
      'PRODUCTS': 'Productos',
      'SALES': 'Ventas',
      'PURCHASES': 'Compras',
      'BILLING': 'Facturación',
      'INVENTORY': 'Inventario',
      'REPORTS': 'Reportes',
      'INTEGRATIONS': 'Integraciones',
      'SUPPORT': 'Soporte',
    };

    return categoryMap[category] || category;
  };

  const getLimitDisplayText = (limit) => {
    // Límites importantes con formato especial
    if (limit.code === 'MAX_BRANCHES') {
      const numValue = parseInt(limit.value);
      return numValue > 999999 ? 'Sucursales ilimitadas' : `${numValue.toLocaleString('es-MX')} sucursal${numValue !== 1 ? 'es' : ''}`;
    }

    if (limit.code === 'MAX_USERS') {
      const numValue = parseInt(limit.value);
      return numValue > 999999 ? 'Usuarios ilimitados' : `${numValue.toLocaleString('es-MX')} usuario${numValue !== 1 ? 's' : ''}`;
    }

    if (limit.code === 'MAX_PRODUCTS') {
      const numValue = parseInt(limit.value);
      return numValue > 999999 ? 'Productos ilimitados' : `${numValue.toLocaleString('es-MX')} producto${numValue !== 1 ? 's' : ''}`;
    }

    if (limit.code === 'MAX_MONTHLY_SALES') {
      const numValue = parseInt(limit.value);
      return numValue > 999999 ? 'Ventas mensuales ilimitadas' : `${numValue.toLocaleString('es-MX')} ventas/mes`;
    }

    if (limit.code === 'BILLING_ENABLED') {
      return limit.value === 'true' ? 'Facturación incluida' : 'Facturación no incluida';
    }

    if (limit.code === 'PURCHASES_ENABLED') {
      return limit.value === 'true' ? 'Compras habilitadas' : 'Compras no habilitadas';
    }

    if (limit.code === 'INVENTORY_ENABLED') {
      return limit.value === 'true' ? 'Control de inventario' : 'Sin control de inventario';
    }

    if (limit.code === 'REPORTS_ENABLED') {
      return limit.value === 'true' ? 'Reportes avanzados' : 'Reportes básicos';
    }

    // Para otros límites, usar el nombre y el valor formateado
    const value = formatLimitValue(limit);
    return `${limit.name}: ${value}`;
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h3>Límites y Características del Plan</h3>
        <p>Detalles de lo que incluye tu suscripción actual</p>
      </div>

      <div className={styles.limitsGrid}>
        {Object.entries(planLimits).map(([category, limits]) => (
          <div key={category} className={styles.categoryCard}>
            <div className={styles.categoryHeader}>
              <h4>{formatCategoryName(category)}</h4>
            </div>
            <ul className={styles.limitsList}>
              {limits.map((limit) => (
                <li key={limit.code} className={styles.limitItem}>
                  <div className={styles.limitIcon}>
                    {getLimitIcon(limit)}
                  </div>
                  <div className={styles.limitContent}>
                    <span className={styles.limitName}>{limit.name}</span>
                    <span className={styles.limitValue}>
                      {getLimitDisplayText(limit)}
                    </span>
                    {limit.description && (
                      <span className={styles.limitDescription}>
                        {limit.description}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
};

export default PlanLimitsDisplay;

