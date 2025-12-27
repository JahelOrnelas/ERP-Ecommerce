'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { DollarSign, Receipt, FileText, Plus, Eye, ShoppingCart, FilePlus, Download, XCircle } from 'lucide-react';
import { usePlanPermissions } from '../../hooks/usePlanPermissions';
import { usePermissions } from '../../hooks/usePermissions';
import ModuleAccessDenied from '../UI/ModuleAccessDenied/ModuleAccessDenied';
import PermissionGate from '../UI/PermissionGate/PermissionGate';
import KPIsSlide from '../UI/KPIsSlide/KPIsSlide';
import DataTable from '../Tabla/DataTable';
import Avatar from '../UI/Avatar/Avatar';
import PeriodBadges from '../Catalog/Sales/PeriodBadges';
import InvoiceSaleModal from './InvoiceSaleModal';
import InvoiceCancelModal from './InvoiceCancelModal';
import StampAlertBanner from './StampAlertBanner';
import ConfirmDialog from '../UI/ConfirmDialog/ConfirmDialog';
import { useGlobalToast } from '../../contexts/ToastContext';
import { useNavigationContext } from '../MenuLayout/context/NavigationContext';
import styles from './InvoicesBySales.module.css';

const InvoicesBySales = () => {
  const { showSuccess, showError } = useGlobalToast();
  const navigation = useNavigationContext();
  const { hasModuleAccess, isLoading: isLoadingPermissions, permissions } = usePlanPermissions();
  const { hasPermission } = usePermissions();
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showInvoiceSaleModal, setShowInvoiceSaleModal] = useState(false);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [cancelData, setCancelData] = useState(null);
  const [invoiceToCancel, setInvoiceToCancel] = useState(null);
  const [cancelLoading, setCancelLoading] = useState(false);
  const addMenuRef = useRef(null);

  // Obtener el valor booleano del acceso al módulo (estable)
  const hasBillingAccess = useMemo(() => {
    return permissions.billing ?? false;
  }, [permissions.billing]);

  // Cargar facturas al montar con período por defecto "hoy"
  useEffect(() => {
    // Solo cargar si tiene acceso al módulo y no está cargando
    if (!isLoadingPermissions && hasBillingAccess && !dateFrom && !dateTo) {
      const today = new Date();
      const from = new Date(today);
      from.setHours(0, 0, 0, 0);
      const to = new Date(today);
      to.setHours(23, 59, 59, 999);

      const fromStr = from.toISOString().split('T')[0];
      const toStr = to.toISOString().split('T')[0];

      setDateFrom(fromStr);
      setDateTo(toStr);

      fetchInvoices(fromStr, toStr);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoadingPermissions, hasBillingAccess]);

  // Función para obtener facturas
  const fetchInvoices = async (from, to) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        from: from ? new Date(from).toISOString() : '',
        to: to ? new Date(to + 'T23:59:59.999Z').toISOString() : '',
      });

      const response = await fetch(`/api/billing/invoices?${params}`);
      if (!response.ok) {
        throw new Error('Error al cargar facturas');
      }

      const data = await response.json();
      if (data.ok && data.data) {
        setInvoices(data.data.invoices || []);
      } else {
        throw new Error(data.error || 'Error al cargar facturas');
      }
    } catch (err) {
      setError(err.message);
      console.error('Error fetching invoices:', err);
    } finally {
      setLoading(false);
    }
  };

  // Escuchar eventos de actualización de facturas
  useEffect(() => {
    const handleInvoicesUpdated = () => {
      if (dateFrom && dateTo) {
        fetchInvoices(dateFrom, dateTo);
      }
    };

    window.addEventListener('invoicesUpdated', handleInvoicesUpdated);
    return () => {
      window.removeEventListener('invoicesUpdated', handleInvoicesUpdated);
    };
  }, [dateFrom, dateTo]);

  // Manejar cambio de período desde PeriodBadges
  const handlePeriodChange = (from, to) => {
    setDateFrom(from);
    setDateTo(to);
    fetchInvoices(from, to);
  };

  // Calcular KPIs
  const kpis = useMemo(() => {
    const totalInvoiced = invoices.reduce((sum, invoice) => {
      return sum + parseFloat(invoice.total?.toString() || 0);
    }, 0);

    const numberOfInvoices = invoices.length;

    // Contar ventas facturadas (cada factura tiene una venta relacionada)
    const numberOfInvoicedSales = invoices.filter(inv => inv.saleId).length;

    return [
      {
        label: 'Total Facturado',
        value: `$${totalInvoiced.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        icon: <DollarSign size={28} />,
        color: 'success',
        subtitle: 'Período seleccionado'
      },
      {
        label: 'Número de Facturas',
        value: numberOfInvoices,
        icon: <Receipt size={28} />,
        color: 'primary',
        subtitle: 'Facturas emitidas'
      },
      {
        label: 'Ventas Facturadas',
        value: numberOfInvoicedSales,
        icon: <FileText size={28} />,
        color: 'info',
        subtitle: 'Ventas con factura'
      }
    ];
  }, [invoices]);

  // Función para obtener el texto del estatus
  const getStatusLabel = (status) => {
    const statusLabels = {
      ACTIVE: 'Activa',
      CANCELLED: 'Cancelada',
      PENDING_CANCEL: 'Pendiente Cancelación'
    };
    return statusLabels[status] || status;
  };

  // Función para obtener el className del estatus
  const getStatusClassName = (status) => {
    const statusClasses = {
      ACTIVE: styles.statusActive,
      CANCELLED: styles.statusCancelled,
      PENDING_CANCEL: styles.statusPendingCancel
    };
    return statusClasses[status] || styles.statusActive;
  };

  // Configuración de columnas
  const columns = [
    {
      key: 'folio',
      label: 'Serie-Folio Factura',
      accessor: 'folio',
      sortable: true,
      width: '15%',
      render: (value, item) => (
        <div className={styles.folioCell}>
          {item.serie && item.folio ? (
            <span className={styles.folioValue}>
              {item.serie}-{item.folio}
            </span>
          ) : (
            <span className={styles.folioValue} style={{ color: 'var(--md-text-secondary)', fontStyle: 'italic' }}>
              Sin folio
            </span>
          )}
          {item.uuid && (
            <span className={styles.uuidValue} title={`UUID: ${item.uuid}`}>
              {item.uuid.substring(0, 8)}...
            </span>
          )}
        </div>
      )
    },
    {
      key: 'saleId',
      label: 'Serie-Folio Venta',
      accessor: 'saleId',
      sortable: true,
      width: '12%',
      render: (value, item) => {
        // Si tiene una venta individual asociada
        if (item.sale?.serie && item.sale?.folio) {
          return (
            <span className={styles.saleId}>
              {item.sale.serie}-{item.sale.folio}
            </span>
          );
        }

        // Si es una factura global, mostrar información del período
        if (item.globalData) {
          const { periodicidad, meses, anio } = item.globalData;
          let periodoText = '';

          if (periodicidad && meses && anio) {
            periodoText = `${periodicidad} ${meses} ${anio}`;
          } else if (anio) {
            periodoText = `Año ${anio}`;
          } else {
            periodoText = 'Factura Global';
          }

          return (
            <span
              className={styles.saleId}
              style={{
                color: 'var(--md-primary)',
                fontWeight: 500,
                fontSize: '0.875rem'
              }}
              title={`Factura Global - ${periodoText}`}
            >
              Global ({periodoText})
            </span>
          );
        }

        // Si no tiene venta ni es global, mostrar mensaje apropiado
        return (
          <span className={styles.saleId} style={{ color: 'var(--md-text-secondary)', fontStyle: 'italic' }}>
            {value ? 'Sin folio' : 'N/A'}
          </span>
        );
      }
    },
    {
      key: 'customer',
      label: 'Cliente',
      accessor: 'nombreReceptor',
      sortable: true,
      width: '20%',
      render: (value) => (
        <div className={styles.customerCell}>
          <Avatar
            name={value || 'Sin cliente'}
            size="sm"
            variant="circle"
          />
          <span className={styles.customerName}>{value || 'Sin cliente'}</span>
        </div>
      )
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
      key: 'createdAt',
      label: 'Fecha',
      accessor: 'createdAt',
      sortable: true,
      width: '15%',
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
      key: 'status',
      label: 'Estatus',
      accessor: 'status',
      sortable: true,
      align: 'center',
      width: '15%',
      render: (value) => (
        <span className={`${styles.statusBadge} ${getStatusClassName(value)}`}>
          {getStatusLabel(value)}
        </span>
      )
    }
  ];

  // Función para descargar PDF
  const handleDownloadPdf = async (invoice) => {
    try {
      const response = await fetch(`/api/billing/invoices/${invoice.id}/pdf?regenerate=false`);

      if (!response.ok) {
        throw new Error('Error al descargar el PDF');
      }

      // Obtener el blob del PDF
      const blob = await response.blob();

      // Crear URL temporal y descargar
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `CFDI_${invoice.uuid || invoice.id}.pdf`;
      document.body.appendChild(a);
      a.click();

      // Limpiar
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Error descargando PDF:', error);
      alert('Error al descargar el PDF. Por favor, intente nuevamente.');
    }
  };

  // Manejar cancelación de factura
  const handleCancelClick = (invoice) => {
    setInvoiceToCancel(invoice);
    setShowCancelModal(true);
  };

  // Manejar confirmación del modal de cancelación
  const handleCancelModalConfirm = (data) => {
    setCancelData(data);
    setShowCancelModal(false);
    setShowConfirmDialog(true);
  };

  // Manejar cancelación final
  const handleFinalCancel = async () => {
    if (!invoiceToCancel || !cancelData) return;

    setCancelLoading(true);
    try {
      const response = await fetch(`/api/billing/invoices/${invoiceToCancel.id}/cancel`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(cancelData),
      });

      const result = await response.json();

      if (result.ok) {
        // Recargar facturas
        if (dateFrom && dateTo) {
          fetchInvoices(dateFrom, dateTo);
        }
        setShowConfirmDialog(false);
        setInvoiceToCancel(null);
        setCancelData(null);
        showSuccess('Factura cancelada correctamente', 'La factura ha sido cancelada y el acuse de cancelación ha sido guardado');
      } else {
        // Mostrar el mensaje específico del PAC que viene en result.error
        const errorMessage = result.error || 'Error al cancelar la factura';
        const errorTitle = result.message
          ? `Error al cancelar la factura (${result.message})`
          : 'Error al cancelar la factura';
        showError(errorTitle, errorMessage);
      }
    } catch (err) {
      console.error('Error cancelando factura:', err);
      showError('Error al cancelar la factura', 'Ocurrió un error inesperado. Por favor, intenta nuevamente.');
    } finally {
      setCancelLoading(false);
    }
  };

  // Render custom actions
  const renderActions = (item) => (
    <div className={styles.rowActions}>
      <PermissionGate permission="BILLING_VIEW_PDF">
        <button
          onClick={() => handleDownloadPdf(item)}
          className={`${styles.actionButton} ${styles.viewButton}`}
          title="Descargar PDF"
        >
          <Download size={16} />
        </button>
      </PermissionGate>
      <button
        onClick={() => {
          // TODO: Implementar vista de detalles de factura
          console.log('Ver detalles de factura:', item.id);
        }}
        className={`${styles.actionButton} ${styles.viewButton}`}
        title="Ver Detalles"
      >
        <Eye size={16} />
      </button>
      <PermissionGate permission="BILLING_CANCEL">
        {item.status === 'ACTIVE' && (
          <button
            onClick={() => handleCancelClick(item)}
            className={`${styles.actionButton} ${styles.cancelButton}`}
            title="Cancelar Factura"
          >
            <XCircle size={16} />
          </button>
        )}
      </PermissionGate>
    </div>
  );

  // Cerrar menú al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (addMenuRef.current && !addMenuRef.current.contains(event.target)) {
        setShowAddMenu(false);
      }
    };

    if (showAddMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showAddMenu]);

  // Manejar agregar factura - mostrar menú de opciones
  const handleAddInvoice = () => {
    setShowAddMenu(!showAddMenu);
  };

  // Manejar selección de opción del menú
  const handleSelectOption = (option) => {
    setShowAddMenu(false);
    if (option === 'invoice-sale') {
      setShowInvoiceSaleModal(true);
    } else if (option === 'create-new') {
      navigation.navegarAPantallaPorId('create-invoice-form');
    }
  };

  // Manejar cierre de modales
  const handleModalClose = () => {
    setShowInvoiceSaleModal(false);
    // Recargar facturas después de crear una nueva
    if (dateFrom && dateTo) {
      fetchInvoices(dateFrom, dateTo);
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


  return (
    <div className={styles.container}>
      {/* Banner de alertas de timbres */}
      <StampAlertBanner />

      {/* Mostrar error si existe */}
      {error && (
        <div className={styles.errorBanner}>
          Error al cargar facturas: {error}
        </div>
      )}

      {/* KPIs Section */}
      <div className={styles.kpisSection}>
        <h2 className={styles.sectionTitle}>Resumen de Facturas</h2>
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
                    fetchInvoices(e.target.value, dateTo);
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
                    fetchInvoices(dateFrom, e.target.value);
                  }
                }}
                className={styles.dateInput}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Invoices Table */}
      <div className={styles.tableWrapper}>
        <DataTable
          data={invoices}
          columns={columns}
          title="Facturas por Ventas"
          subtitle="Administra y consulta todas las facturas emitidas por ventas"
          renderActions={renderActions}
          enableSearch={true}
          searchPlaceholder="Buscar facturas por folio, UUID, cliente o RFC..."
          emptyMessage="No hay facturas registradas para el período seleccionado"
          loading={loading}
          infiniteScroll={true}
          itemKey="id"
          enableSelection={false}
          headerActions={
            <PermissionGate permission="BILLING_CREATE">
              <div className={styles.addButtonWrapper} ref={addMenuRef}>
                <button onClick={handleAddInvoice} className={styles.addButton}>
                  <Plus size={18} />
                  Agregar Factura
                </button>

                {/* Menú desplegable de opciones */}
                {showAddMenu && (
                  <div className={styles.addMenu}>
                    <button
                      className={styles.menuOption}
                      onClick={() => handleSelectOption('invoice-sale')}
                    >
                      <ShoppingCart size={18} />
                      <div className={styles.menuOptionContent}>
                        <span className={styles.menuOptionTitle}>Facturar una venta existente</span>
                        <span className={styles.menuOptionDescription}>
                          Selecciona una venta ya registrada y crea su factura
                        </span>
                      </div>
                    </button>
                    <button
                      className={styles.menuOption}
                      onClick={() => handleSelectOption('create-new')}
                    >
                      <FilePlus size={18} />
                      <div className={styles.menuOptionContent}>
                        <span className={styles.menuOptionTitle}>Crear nueva factura</span>
                        <span className={styles.menuOptionDescription}>
                          Crea una nueva factura que también registrará una nueva venta
                        </span>
                      </div>
                    </button>
                  </div>
                )}
              </div>
            </PermissionGate>
          }
        />
      </div>

      {/* Modales */}
      {showInvoiceSaleModal && (
        <InvoiceSaleModal
          isOpen={showInvoiceSaleModal}
          onClose={handleModalClose}
          onSuccess={handleModalClose}
        />
      )}

      {showCancelModal && invoiceToCancel && (
        <InvoiceCancelModal
          isOpen={showCancelModal}
          onClose={() => {
            setShowCancelModal(false);
            setInvoiceToCancel(null);
          }}
          onConfirm={handleCancelModalConfirm}
          invoiceId={invoiceToCancel.id}
          invoiceUuid={invoiceToCancel.uuid}
        />
      )}

      {showConfirmDialog && (
        <ConfirmDialog
          open={showConfirmDialog}
          title="Confirmar Cancelación"
          message={`¿Estás seguro de que deseas cancelar la factura ${invoiceToCancel?.serie && invoiceToCancel?.folio ? `${invoiceToCancel.serie}-${invoiceToCancel.folio}` : 'sin folio'}? Esta acción no se puede deshacer.`}
          confirmText="Sí, Cancelar Factura"
          cancelText="No, Cancelar"
          variant="danger"
          onConfirm={handleFinalCancel}
          onCancel={() => {
            setShowConfirmDialog(false);
            setInvoiceToCancel(null);
            setCancelData(null);
          }}
          loading={cancelLoading}
        />
      )}
    </div>
  );
};

export default InvoicesBySales;
