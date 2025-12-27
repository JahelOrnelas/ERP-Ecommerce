'use client';

import React from 'react';
import styles from './KPIsSlide.module.css';
import { SkeletonCard } from '../Skeleton/Skeleton';

/**
 * KPIsSlide - Componente reutilizable para mostrar KPIs en formato de cards
 * 
 * @param {Array} kpis - Array de objetos con: { label, value, icon, color, subtitle }
 * @param {String} size - Tamaño: 'sm', 'md', 'lg' (default: 'md')
 * @param {String} className - Clases CSS adicionales
 * @param {Boolean} loading - Si está cargando, mostrar skeleton
 */
const KPIsSlide = ({
  kpis = [],
  size = 'md',
  className = '',
  loading = false
}) => {
  // Mostrar skeleton cuando está cargando
  if (loading) {
    const skeletonCount = kpis.length > 0 ? kpis.length : 4;
    return (
      <div className={`${styles.container} ${styles[`size-${size}`]} ${className}`}>
        <div className={styles.grid}>
          {Array.from({ length: skeletonCount }).map((_, index) => (
            <SkeletonCard 
              key={index} 
              showIcon={true}
              showSubtitle={index % 2 === 0}
            />
          ))}
        </div>
      </div>
    );
  }

  if (!kpis || kpis.length === 0) {
    return (
      <div className={`${styles.container} ${styles[`size-${size}`]} ${className}`}>
        <div className={styles.emptyState}>
          <p>No hay KPIs para mostrar</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`${styles.container} ${styles[`size-${size}`]} ${className}`}>
      <div className={styles.grid}>
        {kpis.map((kpi, index) => (
          <div
            key={index}
            className={`${styles.kpiCard} ${kpi.color ? styles[`color-${kpi.color}`] : ''}`}
            style={{ animationDelay: `${index * 0.1}s` }}
          >
            {kpi.icon && (
              <div className={styles.kpiIcon}>
                {kpi.icon}
              </div>
            )}
            <div className={styles.kpiContent}>
              <div className={styles.kpiValue}>{kpi.value}</div>
              <div className={styles.kpiLabel}>{kpi.label}</div>
              {kpi.subtitle && (
                <div className={styles.kpiSubtitle}>{kpi.subtitle}</div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default KPIsSlide;

