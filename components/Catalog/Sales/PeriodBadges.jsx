'use client';

import React, { useState, useEffect } from 'react';
import styles from './PeriodBadges.module.css';

const PeriodBadges = ({ onPeriodChange, defaultPeriod = 'today' }) => {
  const [activePeriod, setActivePeriod] = useState(defaultPeriod);

  const calculateDates = (period) => {
    const today = new Date();
    let dateFrom, dateTo;

    switch (period) {
      case 'today':
        dateFrom = new Date(today);
        dateFrom.setHours(0, 0, 0, 0);
        dateTo = new Date(today);
        dateTo.setHours(23, 59, 59, 999);
        break;
      case 'week':
        dateFrom = new Date(today);
        dateFrom.setDate(dateFrom.getDate() - 7);
        dateFrom.setHours(0, 0, 0, 0);
        dateTo = new Date(today);
        dateTo.setHours(23, 59, 59, 999);
        break;
      case 'fortnight':
        dateFrom = new Date(today);
        dateFrom.setDate(dateFrom.getDate() - 15);
        dateFrom.setHours(0, 0, 0, 0);
        dateTo = new Date(today);
        dateTo.setHours(23, 59, 59, 999);
        break;
      case 'month':
        dateFrom = new Date(today);
        dateFrom.setDate(dateFrom.getDate() - 30);
        dateFrom.setHours(0, 0, 0, 0);
        dateTo = new Date(today);
        dateTo.setHours(23, 59, 59, 999);
        break;
      default:
        dateFrom = new Date(today);
        dateFrom.setHours(0, 0, 0, 0);
        dateTo = new Date(today);
        dateTo.setHours(23, 59, 59, 999);
    }

    return {
      dateFrom: dateFrom.toISOString().split('T')[0],
      dateTo: dateTo.toISOString().split('T')[0],
    };
  };

  const handlePeriodClick = (period) => {
    setActivePeriod(period);
    const dates = calculateDates(period);
    if (onPeriodChange) {
      onPeriodChange(dates.dateFrom, dates.dateTo, period);
    }
  };

  // Ejecutar el período por defecto al montar
  useEffect(() => {
    const dates = calculateDates(defaultPeriod);
    if (onPeriodChange) {
      onPeriodChange(dates.dateFrom, dates.dateTo, defaultPeriod);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Solo al montar

  return (
    <div className={styles.container}>
      <button
        className={`${styles.badge} ${activePeriod === 'today' ? styles.active : ''}`}
        onClick={() => handlePeriodClick('today')}
        type="button"
      >
        Hoy
      </button>
      <button
        className={`${styles.badge} ${activePeriod === 'week' ? styles.active : ''}`}
        onClick={() => handlePeriodClick('week')}
        type="button"
      >
        Última semana
      </button>
      <button
        className={`${styles.badge} ${activePeriod === 'fortnight' ? styles.active : ''}`}
        onClick={() => handlePeriodClick('fortnight')}
        type="button"
      >
        Última quincena
      </button>
      <button
        className={`${styles.badge} ${activePeriod === 'month' ? styles.active : ''}`}
        onClick={() => handlePeriodClick('month')}
        type="button"
      >
        Último mes
      </button>
    </div>
  );
};

export default PeriodBadges;
