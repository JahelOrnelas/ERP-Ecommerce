'use client';

import React, { useState, useMemo } from 'react';
import { CreditCard, TrendingUp, AlertCircle, CheckCircle, XCircle, Eye, DollarSign } from 'lucide-react';
import KPIsSlide from '../../UI/KPIsSlide/KPIsSlide';
import DataTable from '../../Tabla/DataTable';
import Avatar from '../../UI/Avatar/Avatar';
import { useSubscriptions } from '../../../hooks/useSubscriptions';
import styles from './SubscriptionsList.module.css';

const SubscriptionsList = () => {
  const [selectedSubscription, setSelectedSubscription] = useState(null);
  const [showSubscriptionDetails, setShowSubscriptionDetails] = useState(false);

  // Usar el hook de suscripciones
  const {
    subscriptions,
    loading,
    error,
    refetch
  } = useSubscriptions({ autoFetch: true });

  // Usar todas las suscripciones
  const displaySubscriptions = subscriptions;

  // Calcular KPIs
  const kpis = useMemo(() => {
    const totalSubscriptions = displaySubscriptions.length;
    const activeSubscriptions = displaySubscriptions.filter(s => s.status === 'ACTIVE').length;
    const pastDueSubscriptions = displaySubscriptions.filter(s => s.status === 'PAST_DUE').length;
    const canceledSubscriptions = displaySubscriptions.filter(s => s.status === 'CANCELED').length;

    // Calcular MRR (Monthly Recurring Revenue)
    const mrr = displaySubscriptions
      .filter(s => s.status === 'ACTIVE')
      .reduce((total, sub) => {
        const planPrice = parseFloat(sub.plan?.price || 0);
        // Si es mensual, sumar el precio completo. Si es anual, dividir entre 12
        const monthlyPrice = sub.plan?.billingCycle === 'MONTHLY'
          ? planPrice
          : planPrice / 12;
        return total + monthlyPrice;
      }, 0);

    // Calcular suscripciones nuevas del mes actual
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const newSubscriptionsThisMonth = displaySubscriptions.filter(s => {
      const startDate = new Date(s.startDate);
      return startDate >= startOfMonth;
    }).length;

    return [
      {
        label: 'Total de Membresías',
        value: totalSubscriptions,
        icon: <CreditCard size={28} />,
        color: 'primary',
        subtitle: `${activeSubscriptions} activas`
      },
      {
        label: 'Membresías Activas',
        value: activeSubscriptions,
        icon: <CheckCircle size={28} />,
        color: 'success',
        subtitle: 'En funcionamiento'
      },
      {
        label: 'Ingresos Recurrentes',
        value: `$${mrr.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        icon: <DollarSign size={28} />,
        color: 'success',
        subtitle: 'MRR mensual'
      },
      {
        label: 'Pagos Vencidos',
        value: pastDueSubscriptions,
        icon: <AlertCircle size={28} />,
        color: 'warning',
        subtitle: 'Requieren atención'
      },
      {
        label: 'Canceladas',
        value: canceledSubscriptions,
        icon: <XCircle size={28} />,
        color: 'error',
        subtitle: 'Suspendidas'
      },
      {
        label: 'Nuevas Este Mes',
        value: newSubscriptionsThisMonth,
        icon: <TrendingUp size={28} />,
        color: 'info',
        subtitle: 'Recientes'
      }
    ];
  }, [displaySubscriptions]);

  // Configuración de columnas
  const columns = [
    {
      key: 'tenant',
      label: 'Tenant',
      accessor: 'tenant',
      sortable: true,
      width: '25%',
      render: (value) => (
        <div className={styles.tenantCell}>
          <Avatar
            src={null}
            name={value?.name || 'Sin nombre'}
            size="md"
            variant="rounded"
          />
          <div className={styles.tenantInfo}>
            <span className={styles.tenantName}>{value?.name || 'Sin tenant'}</span>
            <span className={styles.ownerEmail}>{value?.owner?.email || ''}</span>
          </div>
        </div>
      )
    },
    {
      key: 'plan',
      label: 'Plan',
      accessor: 'plan',
      sortable: true,
      width: '18%',
      render: (value) => (
        <div className={styles.planCell}>
          <span className={styles.planName}>{value?.name || 'Sin plan'}</span>
          <span className={styles.planCode}>{value?.code || ''}</span>
        </div>
      )
    },
    {
      key: 'status',
      label: 'Estado',
      accessor: 'status',
      sortable: true,
      align: 'center',
      width: '12%',
      render: (value) => {
        const statusConfig = {
          ACTIVE: { label: 'Activa', class: styles.active },
          PAST_DUE: { label: 'Vencida', class: styles.pastDue },
          CANCELED: { label: 'Cancelada', class: styles.canceled }
        };
        const config = statusConfig[value] || { label: value, class: styles.unknown };

        return (
          <span className={`${styles.statusBadge} ${config.class}`}>
            {config.label}
          </span>
        );
      }
    },
    {
      key: 'price',
      label: 'Precio',
      accessor: 'plan',
      sortable: true,
      align: 'right',
      width: '12%',
      render: (value) => {
        const price = parseFloat(value?.price || 0);
        const cycle = value?.billingCycle === 'MONTHLY' ? '/mes' : '/año';
        return (
          <span className={styles.price}>
            ${price.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            <span className={styles.billingCycle}>{cycle}</span>
          </span>
        );
      }
    },
    {
      key: 'currentPeriodEnd',
      label: 'Próximo Pago',
      accessor: 'currentPeriodEnd',
      sortable: true,
      align: 'left',
      width: '15%',
      render: (value) => {
        if (!value) return <span className={styles.noDate}>-</span>;
        const date = new Date(value);
        const now = new Date();
        const daysUntil = Math.ceil((date - now) / (1000 * 60 * 60 * 24));

        return (
          <div className={styles.dateCell}>
            <span className={styles.date}>
              {date.toLocaleDateString('es-MX', {
                year: 'numeric',
                month: 'short',
                day: 'numeric'
              })}
            </span>
            {daysUntil >= 0 && daysUntil <= 7 && (
              <span className={`${styles.daysBadge} ${daysUntil <= 3 ? styles.urgent : styles.warning}`}>
                {daysUntil} días
              </span>
            )}
          </div>
        );
      }
    },
    {
      key: 'startDate',
      label: 'Fecha Inicio',
      accessor: 'startDate',
      sortable: true,
      align: 'left',
      width: '15%',
      render: (value) => {
        const date = new Date(value);
        return (
          <span className={styles.date}>
            {date.toLocaleDateString('es-MX', {
              year: 'numeric',
              month: 'short',
              day: 'numeric'
            })}
          </span>
        );
      }
    }
  ];

  // Configuración de filtros
  const filters = [
    {
      key: 'status',
      label: 'Estado',
      type: 'select',
      options: [
        { value: 'ACTIVE', label: 'Activa' },
        { value: 'PAST_DUE', label: 'Vencida' },
        { value: 'CANCELED', label: 'Cancelada' }
      ],
      filterFunction: (item, value) => {
        if (!value) return true;
        return item.status === value;
      }
    },
    {
      key: 'plan',
      label: 'Plan',
      type: 'select',
      options: useMemo(() => {
        const uniquePlans = [...new Set(displaySubscriptions.map(s => s.plan?.name).filter(Boolean))];
        return uniquePlans.map(name => ({ value: name, label: name }));
      }, [displaySubscriptions]),
      filterFunction: (item, value) => {
        if (!value) return true;
        return item.plan?.name === value;
      }
    }
  ];

  const handleViewSubscription = (subscription) => {
    setSelectedSubscription(subscription);
    setShowSubscriptionDetails(true);
  };

  const handleDetailsBack = () => {
    setShowSubscriptionDetails(false);
    setSelectedSubscription(null);
  };

  // Render custom actions
  const renderActions = (item) => (
    <div className={styles.rowActions}>
      <button
        onClick={() => handleViewSubscription(item)}
        className={`${styles.actionButton} ${styles.viewButton}`}
        title="Ver Detalles"
      >
        <Eye size={16} />
      </button>
    </div>
  );

  // Si está mostrando los detalles de la suscripción, renderizarlos
  if (showSubscriptionDetails && selectedSubscription) {
    return (
      <div className={styles.container}>
        <div className={styles.detailsHeader}>
          <button onClick={handleDetailsBack} className={styles.backButton}>
            ← Volver
          </button>
          <h2>Detalles de la Membresía</h2>
        </div>
        <div className={styles.detailsContent}>
          <div className={styles.detailsSection}>
            <h3>Información del Tenant</h3>
            <p><strong>Nombre:</strong> {selectedSubscription.tenant?.name || 'N/A'}</p>
            <p><strong>Propietario:</strong> {selectedSubscription.tenant?.owner?.displayName || 'N/A'}</p>
            <p><strong>Email:</strong> {selectedSubscription.tenant?.owner?.email || 'N/A'}</p>
          </div>
          <div className={styles.detailsSection}>
            <h3>Plan</h3>
            <p><strong>Nombre:</strong> {selectedSubscription.plan?.name || 'N/A'}</p>
            <p><strong>Código:</strong> {selectedSubscription.plan?.code || 'N/A'}</p>
            <p><strong>Precio:</strong> ${parseFloat(selectedSubscription.plan?.price || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
            <p><strong>Ciclo de facturación:</strong> {selectedSubscription.plan?.billingCycle === 'MONTHLY' ? 'Mensual' : 'Anual'}</p>
          </div>
          <div className={styles.detailsSection}>
            <h3>Estado de la Suscripción</h3>
            <p><strong>Estado:</strong> {selectedSubscription.status}</p>
            <p><strong>Fecha de inicio:</strong> {new Date(selectedSubscription.startDate).toLocaleDateString('es-MX')}</p>
            <p><strong>Fecha de fin:</strong> {new Date(selectedSubscription.endDate).toLocaleDateString('es-MX')}</p>
            {selectedSubscription.currentPeriodStart && (
              <p><strong>Periodo actual inicio:</strong> {new Date(selectedSubscription.currentPeriodStart).toLocaleDateString('es-MX')}</p>
            )}
            {selectedSubscription.currentPeriodEnd && (
              <p><strong>Periodo actual fin:</strong> {new Date(selectedSubscription.currentPeriodEnd).toLocaleDateString('es-MX')}</p>
            )}
            {selectedSubscription.cancelAtPeriodEnd && (
              <p className={styles.warning}><strong>⚠ Se cancelará al final del periodo</strong></p>
            )}
          </div>
          {selectedSubscription.stripeSubscriptionId && (
            <div className={styles.detailsSection}>
              <h3>Stripe</h3>
              <p><strong>ID de Suscripción:</strong> {selectedSubscription.stripeSubscriptionId}</p>
              {selectedSubscription.stripeCustomerId && (
                <p><strong>ID de Cliente:</strong> {selectedSubscription.stripeCustomerId}</p>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* Mostrar error si existe */}
      {error && (
        <div className={styles.errorBanner}>
          Error al cargar suscripciones: {error}
        </div>
      )}

      {/* KPIs Section */}
      <div className={styles.kpisSection}>
        <h2 className={styles.sectionTitle}>Resumen de Membresías</h2>
        <KPIsSlide kpis={kpis} size="md" loading={loading} />
      </div>

      {/* Subscriptions Table */}
      <DataTable
        data={displaySubscriptions}
        columns={columns}
        title="Gestión de Membresías"
        subtitle="Administra todas las suscripciones activas del sistema"
        filters={filters}
        renderActions={renderActions}
        enableSearch={true}
        searchPlaceholder="Buscar membresías por tenant, plan o propietario..."
        emptyMessage="No hay suscripciones registradas en el sistema"
        loading={loading}
        infiniteScroll={true}
        itemKey="id"
        enableSelection={false}
      />
    </div>
  );
};

export default SubscriptionsList;

