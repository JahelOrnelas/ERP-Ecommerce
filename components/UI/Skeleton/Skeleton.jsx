'use client';

import React from 'react';
import styles from './Skeleton.module.css';

/**
 * SkeletonLine - Línea de skeleton para texto
 */
export const SkeletonLine = ({ 
  width = '100%', 
  height = '12px', 
  className = '' 
}) => {
  return (
    <div 
      className={`${styles.skeletonLine} ${className}`}
      style={{ width, height }}
      aria-label="Cargando..."
    />
  );
};

/**
 * SkeletonCircle - Círculo de skeleton para avatares/iconos
 */
export const SkeletonCircle = ({ 
  size = '40px', 
  className = '' 
}) => {
  return (
    <div 
      className={`${styles.skeletonCircle} ${className}`}
      style={{ width: size, height: size }}
      aria-label="Cargando..."
    />
  );
};

/**
 * SkeletonCard - Tarjeta de skeleton para KPIs y cards
 */
export const SkeletonCard = ({ 
  showIcon = true, 
  showSubtitle = false,
  className = '' 
}) => {
  return (
    <div className={`${styles.skeletonCard} ${className}`} aria-label="Cargando...">
      {showIcon && <SkeletonCircle size="56px" />}
      <div className={styles.skeletonCardContent}>
        <SkeletonLine width="60%" height="28px" />
        <div style={{ marginTop: '8px' }}>
          <SkeletonLine width="80%" height="16px" />
        </div>
        {showSubtitle && (
          <div style={{ marginTop: '8px' }}>
            <SkeletonLine width="50%" height="14px" />
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * SkeletonTable - Tabla de skeleton
 */
export const SkeletonTable = ({ 
  columns = 4, 
  rows = 5,
  showHeader = true,
  className = '' 
}) => {
  return (
    <div className={`${styles.skeletonTable} ${className}`} aria-label="Cargando tabla...">
      {showHeader && (
        <div className={styles.skeletonTableHeader}>
          {Array.from({ length: columns }).map((_, index) => (
            <div key={index} className={styles.skeletonTableHeaderCell}>
              <SkeletonLine width="80%" height="16px" />
            </div>
          ))}
        </div>
      )}
      <div className={styles.skeletonTableBody}>
        {Array.from({ length: rows }).map((_, rowIndex) => (
          <div key={rowIndex} className={styles.skeletonTableRow}>
            {Array.from({ length: columns }).map((_, colIndex) => (
              <div key={colIndex} className={styles.skeletonTableCell}>
                <SkeletonLine width={colIndex === 0 ? '90%' : '70%'} height="14px" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};

/**
 * SkeletonGrid - Grid de skeleton para listas
 */
export const SkeletonGrid = ({ 
  items = 6, 
  columns = 3,
  className = '' 
}) => {
  return (
    <div className={`${styles.skeletonGrid} ${className}`} style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}>
      {Array.from({ length: items }).map((_, index) => (
        <div key={index} className={styles.skeletonGridItem} aria-label="Cargando...">
          <SkeletonCircle size="48px" />
          <SkeletonLine width="80%" height="16px" style={{ marginTop: '12px' }} />
          <SkeletonLine width="60%" height="14px" style={{ marginTop: '8px' }} />
        </div>
      ))}
    </div>
  );
};

/**
 * SkeletonBox - Caja genérica de skeleton
 */
export const SkeletonBox = ({ 
  width = '100%', 
  height = '100px', 
  className = '' 
}) => {
  return (
    <div 
      className={`${styles.skeletonBox} ${className}`}
      style={{ width, height }}
      aria-label="Cargando..."
    />
  );
};

export default {
  SkeletonLine,
  SkeletonCircle,
  SkeletonCard,
  SkeletonTable,
  SkeletonGrid,
  SkeletonBox
};

