'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { DollarSign, TrendingUp, Receipt, Eye, Calendar } from 'lucide-react';
import KPIsSlide from '../../UI/KPIsSlide/KPIsSlide';
import DataTable from '../../Tabla/DataTable';
import Avatar from '../../UI/Avatar/Avatar';
import PermissionGate from '../../UI/PermissionGate/PermissionGate';
import PeriodBadges from '../../Catalog/Sales/PeriodBadges';
import CashboxClosureDetails from './CashboxClosureDetails';
import { useCashboxClosures } from '../../../hooks/useCashboxClosures';
import styles from './CashboxClosuresHistory.module.css';

const CashboxClosuresHistory = () => {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  // Hook de cortes de caja
  const {
    closures,
    loading,
    error,
    fetchClosures,
    refetch
  } = useCashboxClosures({ autoFetch: false });

  // Cargar cortes al montar con período por defecto "hoy"
  useEffect(() => {
    const today = new Date();
    const from = new Date(today);
    from.setHours(0, 0, 0, 0);
    const to = new Date(today);
    to.setHours(23, 59, 59, 999);
    
    const fromStr = from.toISOString().split('T')[0];
    const toStr = to.toISOString().split('T')[0];
    
    setDateFrom(fromStr);
    setDateTo(toStr);
    
    fetchClosures({
      dateFrom: fromStr,
      dateTo: toStr,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Solo ejecutar al montar

  // Manejar cambio de período desde PeriodBadges
  const handlePeriodChange = (from: string, to: string) => {
    setDateFrom(from);
    setDateTo(to);
    fetchClosures({
      dateFrom: from,
      dateTo: to,
    });
  };

  // Calcular KPIs
  const kpis = useMemo(() => {
    const totalClosures = closures.length;
    
    const totalClosed = closures.reduce((sum, closure) => {
      return sum + parseFloat(closure.closingAmount?.toString() || 0);
    }, 0);

    const totalDifference = closures.reduce((sum, closure) => {
      return sum + parseFloat(closure.difference?.toString() || 0);
    }, 0);

    const averageClosure = totalClosures > 0 ? totalClosed / totalClosures : 0;

    return [
      {
        label: 'Total de Cortes',
        value: totalClosures,
        icon: <Receipt size={28} />,
        color: 'primary',
        subtitle: 'Cortes cerrados'
      },
      {
        label: 'Monto Total Cerrado',
        value: `$${totalClosed.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        icon: <DollarSign size={28} />,
        color: 'success',
        subtitle: 'Período seleccionado'
      },
      {
        label: 'Diferencia Total',
        value: `$${totalDifference.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        icon: <TrendingUp size={28} />,
        color: totalDifference >= 0 ? 'success' : 'error',
        subtitle: totalDifference >= 0 ? 'Sobrante' : 'Faltante'
      },
      {
        label: 'Promedio por Corte',
        value: `$${averageClosure.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        icon: <Calendar size={28} />,
        color: 'info',
        subtitle: 'Monto promedio'
      }
    ];
  }, [closures]);

  // Configuración de columnas
  const columns = [
    {
      key: 'openedAt',
      label: 'Fecha Apertura',
      accessor: 'openedAt',
      sortable: true,
      width: '12%',
      render: (value: string) => {
        const date = new Date(value);
        return (
          <div className={styles.dateCell}>
            <div className={styles.dateValue}>
              {date.toLocaleDateString('es-MX', { 
                day: '2-digit', 
                month: '2-digit', 
                year: 'numeric' 
              })}
            </div>
            <div className={styles.timeValue}>
              {date.toLocaleTimeString('es-MX', { 
                hour: '2-digit', 
                minute: '2-digit' 
              })}
            </div>
          </div>
        );
      }
    },
    {
      key: 'closedAt',
      label: 'Fecha Cierre',
      accessor: 'closedAt',
      sortable: true,
      width: '12%',
      render: (value: string | null) => {
        if (!value) return <span className={styles.noData}>-</span>;
        const date = new Date(value);
        return (
          <div className={styles.dateCell}>
            <div className={styles.dateValue}>
              {date.toLocaleDateString('es-MX', { 
                day: '2-digit', 
                month: '2-digit', 
                year: 'numeric' 
              })}
            </div>
            <div className={styles.timeValue}>
              {date.toLocaleTimeString('es-MX', { 
                hour: '2-digit', 
                minute: '2-digit' 
              })}
            </div>
          </div>
        );
      }
    },
    {
      key: 'user',
      label: 'Usuario',
      accessor: 'user',
      sortable: true,
      width: '15%',
      render: (value: any, item: any) => (
        <div className={styles.userCell}>
          <Avatar
            name={item.user?.displayName || 'Sin usuario'}
            size="sm"
            variant="circle"
          />
          <div className={styles.userInfo}>
            <span className={styles.userName}>{item.user?.displayName || 'Sin usuario'}</span>
            {item.user?.email && (
              <span className={styles.userEmail}>{item.user.email}</span>
            )}
          </div>
        </div>
      )
    },
    {
      key: 'cashbox',
      label: 'Caja',
      accessor: 'cashbox',
      sortable: true,
      width: '12%',
      render: (value: any, item: any) => (
        <span className={styles.cashbox}>
          {item.cashbox?.name || 'Sin caja'}
        </span>
      )
    },
    {
      key: 'branch',
      label: 'Sucursal',
      accessor: 'cashbox.branch',
      sortable: false,
      width: '12%',
      render: (value: any, item: any) => (
        <span className={styles.branch}>
          {item.cashbox?.branch?.name || 'Sin sucursal'}
        </span>
      )
    },
    {
      key: 'openingAmount',
      label: 'Monto Inicial',
      accessor: 'openingAmount',
      sortable: true,
      align: 'right',
      width: '10%',
      render: (value: any) => {
        const amount = parseFloat(value?.toString() || 0);
        return (
          <span className={styles.amount}>
            ${amount.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        );
      }
    },
    {
      key: 'closingAmount',
      label: 'Monto Final',
      accessor: 'closingAmount',
      sortable: true,
      align: 'right',
      width: '10%',
      render: (value: any) => {
        const amount = parseFloat(value?.toString() || 0);
        return (
          <span className={styles.amount}>
            ${amount.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        );
      }
    },
    {
      key: 'difference',
      label: 'Diferencia',
      accessor: 'difference',
      sortable: true,
      align: 'right',
      width: '10%',
      render: (value: any) => {
        const diff = parseFloat(value?.toString() || 0);
        const isPositive = diff >= 0;
        return (
          <span className={`${styles.difference} ${isPositive ? styles.positive : styles.negative}`}>
            {isPositive ? '+' : ''}${diff.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        );
      }
    },
    {
      key: 'observations',
      label: 'Observaciones',
      accessor: 'observations',
      sortable: false,
      width: '15%',
      render: (value: string | null) => {
        if (!value) return <span className={styles.noData}>-</span>;
        return (
          <span className={styles.observations} title={value}>
            {value.length > 50 ? `${value.substring(0, 50)}...` : value}
          </span>
        );
      }
    }
  ];

  // Configuración de filtros (vacío porque el filtro de fecha se maneja desde el backend)
  const filters: any[] = [];

  // Render custom actions (solo ver detalles por ahora)
  const renderActions = (item: any) => (
    <div className={styles.rowActions}>
      <PermissionGate permission="CASHBOXES_VIEW_HISTORY">
        <button
          onClick={() => {
            setSelectedSessionId(item.id);
          }}
          className={`${styles.actionButton} ${styles.viewButton}`}
          title="Ver Detalles"
        >
          <Eye size={16} />
        </button>
      </PermissionGate>
    </div>
  );

  // Si hay una sesión seleccionada, mostrar detalles
  if (selectedSessionId) {
    return (
      <CashboxClosureDetails
        sessionId={selectedSessionId}
        onBack={() => setSelectedSessionId(null)}
      />
    );
  }

  return (
    <PermissionGate permission="CASHBOXES_VIEW_HISTORY">
      <div className={styles.container}>
        {/* Mostrar error si existe */}
        {error && (
          <div className={styles.errorBanner}>
            Error al cargar cortes de caja: {error}
          </div>
        )}

        {/* KPIs Section */}
        <div className={styles.kpisSection}>
          <h2 className={styles.sectionTitle}>Resumen de Cortes de Caja</h2>
          <KPIsSlide kpis={kpis} size="md" loading={loading} />
        </div>

        {/* Filtros de fecha */}
        <div className={styles.filtersSection}>
          <div className={styles.filtersRow}>
            <div className={styles.periodBadgesWrapper}>
              <h3 className={styles.filtersTitle}>Período de consulta</h3>
              <PeriodBadges 
                onPeriodChange={handlePeriodChange}
                defaultPeriod="today"
              />
            </div>

            <div className={styles.dateRangeContainer}>
              <div className={styles.dateInputGroup}>
                <label className={styles.dateLabel}>Desde:</label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => {
                    setDateFrom(e.target.value);
                    if (e.target.value && dateTo) {
                      fetchClosures({
                        dateFrom: e.target.value,
                        dateTo: dateTo,
                      });
                    }
                  }}
                  className={styles.dateInput}
                />
              </div>
              <div className={styles.dateInputGroup}>
                <label className={styles.dateLabel}>Hasta:</label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    if (dateFrom && e.target.value) {
                      fetchClosures({
                        dateFrom: dateFrom,
                        dateTo: e.target.value,
                      });
                    }
                  }}
                  className={styles.dateInput}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Closures Table */}
        <DataTable
          data={closures}
          columns={columns}
          title="Historial de Cortes de Caja"
          subtitle="Consulta todos los cortes de caja realizados"
          filters={filters}
          renderActions={renderActions}
          enableSearch={true}
          searchPlaceholder="Buscar cortes por usuario, caja o sucursal..."
          emptyMessage="No hay cortes de caja registrados para el período seleccionado"
          loading={loading}
          infiniteScroll={true}
          itemKey="id"
          enableSelection={false}
        />
      </div>
    </PermissionGate>
  );
};

export default CashboxClosuresHistory;

