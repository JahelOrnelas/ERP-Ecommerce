'use client';

import React, { useState, useEffect } from 'react';
import { Users, Store, Package, FolderOpen, DollarSign, HardDrive } from 'lucide-react';
import { useSubscription } from '@/hooks/useSubscription';
import styles from './PlanUsage.module.css';

export default function PlanUsage() {
  const { planLimits, trialStatus, isLoading } = useSubscription();
  const [usage, setUsage] = useState(null);
  const [loadingUsage, setLoadingUsage] = useState(true);

  useEffect(() => {
    fetchUsage();

    // Escuchar eventos de actualización de recursos
    const handleResourceUpdate = () => {
      fetchUsage();
    };

    // Eventos personalizados para cada tipo de recurso
    window.addEventListener('usersUpdated', handleResourceUpdate);
    window.addEventListener('branchesUpdated', handleResourceUpdate);
    window.addEventListener('productsUpdated', handleResourceUpdate);
    window.addEventListener('categoriesUpdated', handleResourceUpdate);
    window.addEventListener('salesUpdated', handleResourceUpdate);
    window.addEventListener('storageUpdated', handleResourceUpdate);

    // Evento genérico para actualizar uso del plan
    window.addEventListener('planUsageUpdate', handleResourceUpdate);

    return () => {
      window.removeEventListener('usersUpdated', handleResourceUpdate);
      window.removeEventListener('branchesUpdated', handleResourceUpdate);
      window.removeEventListener('productsUpdated', handleResourceUpdate);
      window.removeEventListener('categoriesUpdated', handleResourceUpdate);
      window.removeEventListener('salesUpdated', handleResourceUpdate);
      window.removeEventListener('storageUpdated', handleResourceUpdate);
      window.removeEventListener('planUsageUpdate', handleResourceUpdate);
    };
  }, []);

  const fetchUsage = async () => {
    try {
      setLoadingUsage(true);
      const response = await fetch('/api/subscriptions/usage');
      if (response.ok) {
        const data = await response.json();
        setUsage(data);
      }
    } catch (error) {
      console.error('Error al obtener uso:', error);
    } finally {
      setLoadingUsage(false);
    }
  };

  const getLimitValue = (limitCode) => {
    if (!planLimits) return null;

    for (const category of Object.values(planLimits)) {
      const limit = category.find((l) => l.code === limitCode);
      if (limit) {
        return limit.type === 'NUMERIC' ? parseFloat(limit.value) : limit.value;
      }
    }
    return null;
  };

  const calculatePercentage = (current, max) => {
    if (!max || max === 0) return 0;
    return Math.min((current / max) * 100, 100);
  };

  const getStatusColor = (percentage) => {
    if (percentage >= 90) return 'danger';
    if (percentage >= 80) return 'warning';
    return 'success';
  };

  if (isLoading || loadingUsage) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>
          <div className={styles.spinner}></div>
          <p>Cargando uso del plan...</p>
        </div>
      </div>
    );
  }

  if (!usage) {
    return (
      <div className={styles.container}>
        <p className={styles.error}>No se pudo cargar la información de uso</p>
      </div>
    );
  }

  const usageItems = [
    {
      label: 'Usuarios',
      current: usage.users || 0,
      max: getLimitValue('MAX_USERS'),
      icon: Users,
      iconColor: '#8b5cf6',
    },
    {
      label: 'Sucursales',
      current: usage.branches || 0,
      max: getLimitValue('MAX_BRANCHES'),
      icon: Store,
      iconColor: '#6366f1',
    },
    {
      label: 'Productos',
      current: usage.products || 0,
      max: getLimitValue('MAX_PRODUCTS'),
      icon: Package,
      iconColor: '#d97706',
    },
    {
      label: 'Categorías',
      current: usage.categories || 0,
      max: getLimitValue('MAX_CATEGORIES'),
      icon: FolderOpen,
      iconColor: '#eab308',
    },
    {
      label: 'Ventas este mes',
      current: usage.monthlySales || 0,
      max: getLimitValue('MAX_MONTHLY_SALES'),
      icon: DollarSign,
      iconColor: '#f59e0b',
    },
    {
      label: 'Almacenamiento',
      current: usage.storageMB || 0,
      max: getLimitValue('MAX_STORAGE_MB'),
      icon: HardDrive,
      iconColor: '#8b5cf6',
      unit: 'MB',
    },
  ];

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h3 className={styles.title}>Uso del Plan</h3>
        {trialStatus?.isActive && (
          <span className={styles.trialBadge}>
            Período de prueba ({trialStatus.daysRemaining} días restantes)
          </span>
        )}
      </div>

      <div className={styles.usageGrid}>
        {usageItems.map((item, index) => {
          const percentage = calculatePercentage(item.current, item.max);
          const status = getStatusColor(percentage);
          const IconComponent = item.icon;

          return (
            <div key={index} className={styles.usageCard}>
              <div className={styles.cardHeader}>
                <div className={styles.iconWrapper} style={{ color: item.iconColor }}>
                  <IconComponent size={18} />
                </div>
                <span className={styles.label}>{item.label}</span>
              </div>

              <div className={styles.cardBody}>
                <div className={styles.values}>
                  <span className={styles.current}>
                    {item.current}
                    {item.unit && ` ${item.unit}`}
                  </span>
                  <span className={styles.separator}>/</span>
                  <span className={styles.max}>
                    {item.max || '∞'}
                    {item.unit && item.max && ` ${item.unit}`}
                  </span>
                </div>

                <div className={styles.progressBarContainer}>
                  <div
                    className={`${styles.progressBar} ${styles[status]}`}
                    style={{ width: `${percentage}%` }}
                  />
                </div>

                {percentage >= 80 && (
                  <div className={`${styles.alert} ${styles[status]}`}>
                    {percentage >= 90
                      ? '⚠️ Cerca del límite'
                      : '⚡ Acercándose al límite'}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className={styles.footer}>
        <p className={styles.footerText}>
          Los límites se actualizan automáticamente. Los límites mensuales se
          reinician el primer día de cada mes.
        </p>
      </div>
    </div>
  );
}

