'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { DollarSign, TrendingUp, ShoppingCart, Receipt, Eye } from 'lucide-react';
import KPIsSlide from '../../UI/KPIsSlide/KPIsSlide';
import DataTable from '../../Tabla/DataTable';
import Avatar from '../../UI/Avatar/Avatar';
import PermissionGate from '../../UI/PermissionGate/PermissionGate';
import ModuleAccessDenied from '../../UI/ModuleAccessDenied/ModuleAccessDenied';
import PeriodBadges from './PeriodBadges';
import { useSales } from '../../../hooks/useSales';
import styles from './SalesList.module.css';

const SalesList = () => {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [accessDenied, setAccessDenied] = useState(false);

  // Hook de ventas
  const {
    sales,
    loading,
    error,
    fetchSales,
    refetch
  } = useSales({ autoFetch: false });

  // Detectar 403 en el error
  useEffect(() => {
    if (error) {
      // Verificar si el error tiene status 403 o contiene mensaje de módulo bloqueado
      if ((error.status === 403) || (typeof error === 'string' && error.includes('no está disponible en tu plan'))) {
        setAccessDenied(true);
      }
    }
  }, [error]);

  // Cargar ventas al montar con período por defecto "hoy"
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
    
    fetchSales({
      dateFrom: fromStr,
      dateTo: toStr,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Solo ejecutar al montar

  // Manejar cambio de período desde PeriodBadges
  const handlePeriodChange = (from, to) => {
    setDateFrom(from);
    setDateTo(to);
    fetchSales({
      dateFrom: from,
      dateTo: to,
      status: statusFilter || undefined,
    });
  };

  // Calcular KPIs
  const kpis = useMemo(() => {
    const totalSales = sales.reduce((sum, sale) => {
      return sum + parseFloat(sale.total?.toString() || 0);
    }, 0);

    const numberOfSales = sales.length;
    const averageTicket = numberOfSales > 0 ? totalSales / numberOfSales : 0;

    const totalTax = sales.reduce((sum, sale) => {
      return sum + parseFloat(sale.tax?.toString() || 0);
    }, 0);

    return [
      {
        label: 'Total de Ventas',
        value: `$${totalSales.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        icon: <DollarSign size={28} />,
        color: 'success',
        subtitle: 'Período seleccionado'
      },
      {
        label: 'Número de Ventas',
        value: numberOfSales,
        icon: <ShoppingCart size={28} />,
        color: 'primary',
        subtitle: 'Transacciones'
      },
      {
        label: 'Ticket Promedio',
        value: `$${averageTicket.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        icon: <TrendingUp size={28} />,
        color: 'info',
        subtitle: 'Por venta'
      },
      {
        label: 'Total de Impuestos',
        value: `$${totalTax.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        icon: <Receipt size={28} />,
        color: 'warning',
        subtitle: 'IVA e IEPS'
      }
    ];
  }, [sales]);

  // Función para obtener el texto del estatus
  const getStatusLabel = (status) => {
    const statusLabels = {
      DRAFT: 'Borrador',
      OPEN: 'Abierta',
      CLOSED: 'Cerrada',
      CANCELED: 'Cancelada',
      RETURNED: 'Devuelta'
    };
    return statusLabels[status] || status;
  };

  // Función para obtener el className del estatus
  const getStatusClassName = (status) => {
    const statusClasses = {
      DRAFT: styles.statusDraft,
      OPEN: styles.statusOpen,
      CLOSED: styles.statusClosed,
      CANCELED: styles.statusCanceled,
      RETURNED: styles.statusReturned
    };
    return statusClasses[status] || styles.statusDraft;
  };



  // Configuración de columnas
  const columns = [
    {
      key: 'seller',
      label: 'Usuario Vendedor',
      accessor: 'user',
      sortable: true,
      width: '18%',
      render: (value, item) => (
        <div className={styles.sellerCell}>
          <Avatar
            name={item.user?.displayName || 'Sin vendedor'}
            size="sm"
            variant="circle"
          />
          <div className={styles.sellerInfo}>
            <span className={styles.sellerName}>{item.user?.displayName || 'Sin vendedor'}</span>
            {item.user?.email && (
              <span className={styles.sellerEmail}>{item.user.email}</span>
            )}
          </div>
        </div>
      )
    },
    {
      key: 'customer',
      label: 'Cliente',
      accessor: 'customer',
      sortable: true,
      width: '18%',
      render: (value, item) => (
        <div className={styles.customerCell}>
          <Avatar
            name={item.customer?.name || 'Público General'}
            size="sm"
            variant="circle"
          />
          <div className={styles.customerInfo}>
            <span className={styles.customerName}>{item.customer?.name || 'Público General'}</span>
            {item.customer?.email && (
              <span className={styles.customerEmail}>{item.customer.email}</span>
            )}
          </div>
        </div>
      )
    },
    {
      key: 'createdAt',
      label: 'Fecha',
      accessor: 'createdAt',
      sortable: true,
      width: '12%',
      render: (value) => {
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
      key: 'total',
      label: 'Total',
      accessor: 'total',
      sortable: true,
      align: 'right',
      width: '12%',
      render: (value) => {
        const total = parseFloat(value?.toString() || 0);
        return (
          <span className={styles.total}>
            ${total.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        );
      }
    },
    {
      key: 'cashbox',
      label: 'Caja',
      accessor: 'cashboxSession',
      sortable: false,
      width: '12%',
      render: (value, item) => {
        const cashboxName = item.cashboxSession?.cashbox?.name;
        return (
          <span className={styles.cashbox}>
            {cashboxName || 'Sin caja'}
          </span>
        );
      }
    },
    {
      key: 'invoiced',
      label: 'Facturada',
      accessor: 'isInvoiced',
      sortable: true,
      align: 'center',
      width: '10%',
      render: (value, item) => {
        if (!item.isInvoiced) return null;
        return (
          <span className={styles.invoicedBadge}>
            Facturada
          </span>
        );
      }
    },
    {
      key: 'status',
      label: 'Estatus',
      accessor: 'status',
      sortable: true,
      align: 'center',
      width: '12%',
      render: (value) => (
        <span className={`${styles.statusBadge} ${getStatusClassName(value)}`}>
          {getStatusLabel(value)}
        </span>
      )
    }
  ];

  // Configuración de filtros (vacío porque el filtro de estado se maneja desde el backend)
  const filters = [];

  // Render custom actions (solo ver detalles por ahora)
  const renderActions = (item) => (
    <div className={styles.rowActions}>
      <PermissionGate permission="SALES_VIEW">
        <button
          onClick={() => {
            // Navegar a la pantalla de detalles de venta
            const event = new CustomEvent('navigateToOption', {
              detail: {
                optionId: 'movements',
                screenId: 'sale-details',
                props: { saleId: item.id }
              }
            });
            window.dispatchEvent(event);
          }}
          className={`${styles.actionButton} ${styles.viewButton}`}
          title="Ver Detalles"
        >
          <Eye size={16} />
        </button>
      </PermissionGate>
    </div>
  );

  // Mostrar mensaje de acceso denegado si el módulo está bloqueado
  // IMPORTANTE: Este return debe ir DESPUÉS de todos los hooks
  if (accessDenied) {
    return (
      <ModuleAccessDenied
        moduleName="Punto de Venta"
        message={error || 'El módulo de punto de venta no está disponible en tu plan actual.'}
        moduleCode="POS_ENABLED"
      />
    );
  }

  return (
    <PermissionGate permission="SALES_VIEW">
      <div className={styles.container}>
        {/* Mostrar error si existe (pero no si es 403, ya que se muestra ModuleAccessDenied) */}
        {error && !accessDenied && (
          <div className={styles.errorBanner}>
            Error al cargar ventas: {error}
          </div>
        )}

        {/* KPIs Section */}
        <div className={styles.kpisSection}>
          <h2 className={styles.sectionTitle}>Resumen de Ventas</h2>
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
                      fetchSales({
                        dateFrom: e.target.value,
                        dateTo: dateTo,
                        status: statusFilter || undefined,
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
                      fetchSales({
                        dateFrom: dateFrom,
                        dateTo: e.target.value,
                        status: statusFilter || undefined,
                      });
                    }
                  }}
                  className={styles.dateInput}
                />
              </div>
              <div className={styles.dateInputGroup}>
                <label className={styles.dateLabel}>Estado:</label>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    const newStatus = e.target.value;
                    setStatusFilter(newStatus);
                    fetchSales({
                      dateFrom: dateFrom || undefined,
                      dateTo: dateTo || undefined,
                      status: newStatus || undefined,
                    });
                  }}
                  className={styles.dateInput}
                >
                  <option value="">Todos</option>
                  <option value="DRAFT">Borrador</option>
                  <option value="OPEN">Abierta</option>
                  <option value="CLOSED">Cerrada</option>
                  <option value="CANCELED">Cancelada</option>
                  <option value="RETURNED">Devuelta</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Sales Table */}
        <DataTable
          data={sales}
          columns={columns}
          title="Gestión de Ventas"
          subtitle="Administra y consulta todas las ventas realizadas"
          filters={filters}
          renderActions={renderActions}
          enableSearch={true}
          searchPlaceholder="Buscar ventas por cliente, vendedor o ID..."
          emptyMessage="No hay ventas registradas para el período seleccionado"
          loading={loading}
          infiniteScroll={true}
          itemKey="id"
          enableSelection={false}
        />
      </div>
    </PermissionGate>
  );
};

export default SalesList;
