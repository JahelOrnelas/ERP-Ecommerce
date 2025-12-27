'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { DollarSign, Receipt, FileText, Eye, ChevronRight } from 'lucide-react';
import { usePlanPermissions } from '../../hooks/usePlanPermissions';
import { usePermissions } from '../../hooks/usePermissions';
import ModuleAccessDenied from '../UI/ModuleAccessDenied/ModuleAccessDenied';
import PermissionGate from '../UI/PermissionGate/PermissionGate';
import KPIsSlide from '../UI/KPIsSlide/KPIsSlide';
import DataTable from '../Tabla/DataTable';
import PeriodDetail from './PeriodDetail';
import styles from './GlobalInvoices.module.css';

const GlobalInvoices = () => {
  const { hasModuleAccess, isLoading: isLoadingPermissions, permissions } = usePlanPermissions();
  const { hasPermission } = usePermissions();
  const [periods, setPeriods] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedPeriod, setSelectedPeriod] = useState(null);

  // Obtener el valor booleano del acceso al módulo (estable)
  const hasBillingAccess = useMemo(() => {
    return permissions.billing ?? false;
  }, [permissions.billing]);

  useEffect(() => {
    // Solo cargar si tiene acceso al módulo y no está cargando
    if (!isLoadingPermissions && hasBillingAccess && periods.length === 0) {
      fetchPeriods();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoadingPermissions, hasBillingAccess]);

  // Función para obtener periodos mensuales con datos de facturación
  const fetchPeriods = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/billing/invoices/periods');
      if (!response.ok) {
        throw new Error('Error al cargar periodos');
      }

      const data = await response.json();
      if (data.ok && data.data) {
        setPeriods(data.data.periods || []);
      } else {
        throw new Error(data.error || 'Error al cargar periodos');
      }
    } catch (err) {
      setError(err.message);
      console.error('Error fetching periods:', err);
    } finally {
      setLoading(false);
    }
  };

  // Verificar acceso al módulo de facturación
  if (!isLoadingPermissions && !hasBillingAccess) {
    return (
      <ModuleAccessDenied
        moduleName="Facturación Electrónica"
        message="El módulo de facturación electrónica no está disponible en tu plan actual."
        moduleCode="BILLING_ENABLED"
      />
    );
  }

  // Calcular KPIs globales
  const kpis = useMemo(() => {
    const totalAvailable = periods.reduce((sum, period) => {
      return sum + parseFloat(period.availableToInvoice?.toString() || 0);
    }, 0);

    const totalInvoiced = periods.reduce((sum, period) => {
      return sum + parseFloat(period.invoiced?.toString() || 0);
    }, 0);

    const totalInvoices = periods.reduce((sum, period) => {
      return sum + (period.invoiceCount || 0);
    }, 0);

    return [
      {
        label: 'Disponible a Facturar',
        value: `$${totalAvailable.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        icon: <DollarSign size={28} />,
        color: 'info',
        subtitle: 'Total acumulado'
      },
      {
        label: 'Total Facturado',
        value: `$${totalInvoiced.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        icon: <Receipt size={28} />,
        color: 'success',
        subtitle: 'Total acumulado'
      },
      {
        label: 'Total de Facturas',
        value: totalInvoices,
        icon: <FileText size={28} />,
        color: 'primary',
        subtitle: 'Facturas emitidas'
      }
    ];
  }, [periods]);

  // Configuración de columnas
  const columns = [
    {
      key: 'period',
      label: 'Periodo',
      accessor: 'period',
      sortable: true,
      width: '25%',
      render: (value) => (
        <span className={styles.periodValue}>{value}</span>
      )
    },
    {
      key: 'availableToInvoice',
      label: 'Disponible a Facturar',
      accessor: 'availableToInvoice',
      sortable: true,
      align: 'right',
      width: '25%',
      render: (value) => {
        const total = parseFloat(value?.toString() || 0);
        return (
          <span className={styles.availableAmount}>
            ${total.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        );
      }
    },
    {
      key: 'invoiced',
      label: 'Facturado',
      accessor: 'invoiced',
      sortable: true,
      align: 'right',
      width: '25%',
      render: (value) => {
        const total = parseFloat(value?.toString() || 0);
        return (
          <span className={styles.invoicedAmount}>
            ${total.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        );
      }
    },
    {
      key: 'invoiceCount',
      label: 'Facturas',
      accessor: 'invoiceCount',
      sortable: true,
      align: 'center',
      width: '15%',
      render: (value) => (
        <span className={styles.invoiceCount}>{value || 0}</span>
      )
    },
    {
      key: 'actions',
      label: '',
      accessor: 'actions',
      sortable: false,
      align: 'center',
      width: '10%',
      render: (value, item) => (
        <button
          onClick={() => setSelectedPeriod(item)}
          className={styles.viewButton}
          title="Ver Detalle"
        >
          <ChevronRight size={18} />
        </button>
      )
    }
  ];

  // Manejar cierre del detalle de periodo
  const handleClosePeriodDetail = () => {
    setSelectedPeriod(null);
    // Recargar periodos después de posibles cambios
    fetchPeriods();
  };

  if (selectedPeriod) {
    return (
      <PeriodDetail
        period={selectedPeriod}
        onClose={handleClosePeriodDetail}
      />
    );
  }

  return (
    <div className={styles.container}>
      {/* Mostrar error si existe */}
      {error && (
        <div className={styles.errorBanner}>
          Error al cargar periodos: {error}
        </div>
      )}

      {/* KPIs Section */}
      <div className={styles.kpisSection}>
        <h2 className={styles.sectionTitle}>Resumen de Facturación Global</h2>
        <KPIsSlide kpis={kpis} size="md" loading={loading} />
      </div>

      {/* Periods Table */}
      <DataTable
        data={periods}
        columns={columns}
        title="Facturas Globales por Periodo"
        subtitle="Consulta la facturación agrupada por mes"
        enableSearch={false}
        emptyMessage="No hay periodos con datos de facturación"
        loading={loading}
        infiniteScroll={false}
        itemKey="period"
        enableSelection={false}
      />
    </div>
  );
};

export default GlobalInvoices;
