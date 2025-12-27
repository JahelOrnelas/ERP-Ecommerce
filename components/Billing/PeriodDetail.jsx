'use client';

import React, { useState, useEffect } from 'react';
import { ArrowLeft, FileText, DollarSign, CheckCircle, X } from 'lucide-react';
import DataTable from '../Tabla/DataTable';
import InvoiceConfigModal from './InvoiceConfigModal';
import styles from './PeriodDetail.module.css';

const PeriodDetail = ({ period, onClose }) => {
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedSales, setSelectedSales] = useState([]);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [invoiceModalSale, setInvoiceModalSale] = useState(null);
  const [invoiceModalMode, setInvoiceModalMode] = useState('single');
  const [invoiceModalSales, setInvoiceModalSales] = useState(null);

  useEffect(() => {
    if (period) {
      fetchAvailableSales();
      // Limpiar selección al cambiar de periodo
      setSelectedSales([]);
    }
  }, [period]);

  // Limpiar selección cuando cambian las ventas
  useEffect(() => {
    // Si una venta seleccionada ya no está en la lista, removerla de la selección
    setSelectedSales(prev => 
      prev.filter(selected => sales.some(sale => sale.id === selected.id))
    );
  }, [sales]);

  // Función para obtener ventas disponibles a facturar del periodo
  const fetchAvailableSales = async () => {
    if (!period.year || !period.month) return;

    setLoading(true);
    setError(null);
    try {
      // Calcular fechas del periodo
      const startDate = new Date(parseInt(period.year), parseInt(period.month) - 1, 1);
      const endDate = new Date(parseInt(period.year), parseInt(period.month), 0, 23, 59, 59, 999);

      const params = new URLSearchParams({
        dateFrom: startDate.toISOString().split('T')[0],
        dateTo: endDate.toISOString().split('T')[0],
        status: 'CLOSED',
        limit: '1000'
      });

      const response = await fetch(`/api/sales?${params}`);
      if (!response.ok) {
        throw new Error('Error al cargar ventas');
      }

      const data = await response.json();
      // Filtrar solo ventas no facturadas, no canceladas y no devueltas
      const availableSales = (data.sales || []).filter(sale =>
        !sale.isInvoiced &&
        sale.status !== 'CANCELED' &&
        sale.status !== 'RETURNED'
      );
      setSales(availableSales);
    } catch (err) {
      setError(err.message);
      console.error('Error fetching sales:', err);
    } finally {
      setLoading(false);
    }
  };

  // Configuración de columnas para ventas disponibles
  const columns = [
    {
      key: 'id',
      label: 'Serie-Folio Venta',
      accessor: 'id',
      sortable: true,
      width: '15%',
      render: (value, item) => {
        if (item.serie && item.folio) {
          return (
            <span className={styles.saleId}>
              {item.serie}-{item.folio}
            </span>
          );
        }
        return (
          <span className={styles.saleId} style={{ color: 'var(--md-text-secondary)', fontStyle: 'italic' }}>
            Sin folio
          </span>
        );
      }
    },
    {
      key: 'customer',
      label: 'Cliente',
      accessor: 'customer',
      sortable: true,
      width: '25%',
      render: (value, item) => (
        <span className={styles.customerName}>
          Público General
        </span>
      )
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
          <span className={styles.dateValue}>
            {date.toLocaleDateString('es-MX', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric'
            })}
          </span>
        );
      }
    },
    {
      key: 'total',
      label: 'Total',
      accessor: 'total',
      sortable: true,
      align: 'right',
      width: '15%',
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
      key: 'actions',
      label: 'Acciones',
      accessor: 'actions',
      sortable: false,
      align: 'center',
      width: '15%',
      render: (value, item) => (
        <button
          onClick={(e) => {
            e.stopPropagation();
            handleInvoiceSingle(item);
          }}
          className={styles.invoiceButton}
          title="Facturar"
          disabled={item.isInvoiced}
        >
          <FileText size={16} />
          Facturar
        </button>
      )
    }
  ];

  // Manejar cambio de selección
  const handleSelectionChange = (selectedItems) => {
    setSelectedSales(selectedItems);
  };

  // Facturar una sola venta (individual)
  const handleInvoiceSingle = (sale) => {
    setInvoiceModalSale(sale);
    setInvoiceModalMode('single');
    setInvoiceModalSales(null);
    setShowInvoiceModal(true);
  };

  // Facturar todas las ventas disponibles
  const handleInvoiceAll = () => {
    if (sales.length === 0) {
      return;
    }
    if (sales.length === 1) {
      // Si solo hay una venta, usar flujo individual
      handleInvoiceSingle(sales[0]);
      return;
    }
    // Múltiples ventas: modo global
    setInvoiceModalSale(null);
    setInvoiceModalMode('global');
    setInvoiceModalSales(sales);
    setShowInvoiceModal(true);
  };

  // Facturar solo las ventas seleccionadas
  const handleInvoiceSelected = () => {
    if (selectedSales.length === 0) {
      alert('Por favor selecciona al menos una venta para facturar');
      return;
    }
    if (selectedSales.length === 1) {
      // Si solo hay una venta seleccionada, usar flujo individual
      handleInvoiceSingle(selectedSales[0]);
      return;
    }
    // Múltiples ventas: modo global
    setInvoiceModalSale(null);
    setInvoiceModalMode('global');
    setInvoiceModalSales(selectedSales);
    setShowInvoiceModal(true);
  };

  // Manejar éxito de facturación
  const handleInvoiceSuccess = () => {
    // Cerrar modal
    setShowInvoiceModal(false);
    setInvoiceModalSale(null);
    setInvoiceModalSales(null);
    // Recargar ventas disponibles
    fetchAvailableSales();
    // Limpiar selección
    setSelectedSales([]);
  };

  // Manejar cierre del modal
  const handleInvoiceModalClose = () => {
    setShowInvoiceModal(false);
    setInvoiceModalSale(null);
    setInvoiceModalSales(null);
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <button className={styles.backButton} onClick={onClose}>
          <ArrowLeft size={20} />
          Volver
        </button>
        <div className={styles.headerInfo}>
          <h2 className={styles.title}>Detalle del Periodo: {period.period}</h2>
          <div className={styles.periodStats}>
            <div className={styles.statItem}>
              <DollarSign size={18} />
              <span className={styles.statLabel}>Disponible:</span>
              <span className={styles.statValue}>
                ${parseFloat(period.availableToInvoice?.toString() || 0).toLocaleString('es-MX', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2
                })}
              </span>
            </div>
            <div className={styles.statItem}>
              <FileText size={18} />
              <span className={styles.statLabel}>Ventas:</span>
              <span className={styles.statValue}>{sales.length}</span>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className={styles.errorBanner}>
          Error: {error}
        </div>
      )}

      <DataTable
        data={sales}
        columns={columns}
        title="Ventas Disponibles a Facturar"
        subtitle={`Ventas del periodo ${period.period} que aún no han sido facturadas`}
        enableSearch={true}
        searchPlaceholder="Buscar ventas por ID, cliente o total..."
        emptyMessage="No hay ventas disponibles para facturar en este periodo"
        loading={loading}
        infiniteScroll={false}
        itemKey="id"
        enableSelection={true}
        onSelectionChange={handleSelectionChange}
        headerActions={
          <div style={{ display: 'flex', gap: 'var(--md-spacing-sm)', alignItems: 'center' }}>
            {selectedSales.length > 0 && (
              <button
                onClick={handleInvoiceSelected}
                className={styles.invoiceSelectedButton}
                disabled={loading}
              >
                <FileText size={16} />
                Facturar Seleccionadas ({selectedSales.length})
              </button>
            )}
            <button
              onClick={handleInvoiceAll}
              className={styles.invoiceAllButton}
              disabled={sales.length === 0 || loading}
            >
              <CheckCircle size={18} />
              Facturar Todas ({sales.length})
            </button>
          </div>
        }
      />

      {/* Modal de configuración de factura */}
      {showInvoiceModal && (
        invoiceModalMode === 'single' && invoiceModalSale ? (
          <InvoiceConfigModal
            isOpen={showInvoiceModal}
            onClose={handleInvoiceModalClose}
            onSuccess={handleInvoiceSuccess}
            sale={invoiceModalSale}
            mode="single"
          />
        ) : (
          <InvoiceConfigModal
            isOpen={showInvoiceModal}
            onClose={handleInvoiceModalClose}
            onSuccess={handleInvoiceSuccess}
            sale={null}
            mode="global"
            sales={invoiceModalSales}
            period={period}
          />
        )
      )}
    </div>
  );
};

export default PeriodDetail;
