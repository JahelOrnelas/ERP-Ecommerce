'use client';

import React, { useState, useEffect } from 'react';
import { X, Search, AlertCircle } from 'lucide-react';
import styles from './InvoiceSaleModal.module.css';
import InvoiceConfigModal from './InvoiceConfigModal';

const InvoiceSaleModal = ({ isOpen, onClose, onSuccess }) => {
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedSale, setSelectedSale] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());
  const [error, setError] = useState(null);
  const [showConfigModal, setShowConfigModal] = useState(false);

  // Generar opciones de años (año actual hasta 10 años atrás)
  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from({ length: 11 }, (_, i) => currentYear - i);

  useEffect(() => {
    if (isOpen) {
      fetchUninvoicedSales();
    }
  }, [isOpen, selectedYear]);

  const fetchUninvoicedSales = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        status: 'CLOSED',
        limit: '500',
        year: selectedYear
      });

      const response = await fetch(`/api/sales?${params}`);
      if (!response.ok) {
        throw new Error('Error al cargar ventas');
      }

      const data = await response.json();
      // Filtrar solo ventas no facturadas
      const uninvoicedSales = (data.sales || []).filter(sale => !sale.isInvoiced);
      setSales(uninvoicedSales);
    } catch (err) {
      setError(err.message);
      console.error('Error fetching sales:', err);
    } finally {
      setLoading(false);
    }
  };

  const filteredSales = sales.filter(sale => {
    const search = searchTerm.toLowerCase();
    return (
      sale.id?.toLowerCase().includes(search) ||
      sale.customer?.name?.toLowerCase().includes(search) ||
      sale.total?.toString().includes(search)
    );
  });

  const handleSelectSale = (sale) => {
    setSelectedSale(sale);
    setShowConfigModal(true);
  };

  const handleConfigModalClose = () => {
    setShowConfigModal(false);
    setSelectedSale(null);
  };

  const handleConfigModalSuccess = () => {
    setShowConfigModal(false);
    setSelectedSale(null);
    fetchUninvoicedSales(); // Recargar lista
    onSuccess(); // Notificar éxito al padre
  };

  if (!isOpen) return null;

  // No permitir cerrar este modal si el modal hijo (InvoiceConfigModal) está abierto
  const handleOverlayClick = (e) => {
    // Si hay un modal hijo abierto, NO cerrar este modal
    if (!showConfigModal) {
      onClose();
    } else {
      // Detener propagación para evitar que eventos lleguen a modales hijos
      e.stopPropagation();
    }
  };

  const handleClose = (e) => {
    e?.stopPropagation();
    // Solo cerrar si no hay modal hijo abierto
    if (!showConfigModal) {
      onClose();
    }
  };

  return (
    <div className={styles.modalOverlay} onClick={handleOverlayClick}>
      <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <h2 className={styles.modalTitle}>Facturar una Venta Existente</h2>
          <button
            className={styles.closeButton}
            onClick={handleClose}
            disabled={showConfigModal}
          >
            <X size={20} />
          </button>
        </div>

        <div className={styles.modalBody}>
          {error && (
            <div className={styles.errorMessage}>
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <div className={styles.filtersSection}>
            <div className={styles.yearSelectWrapper}>
              <label className={styles.yearLabel}>Año</label>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className={styles.yearSelect}
              >
                {yearOptions.map(year => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.searchInputWrapper}>
              <Search size={18} className={styles.searchIcon} />
              <input
                type="text"
                placeholder="Buscar venta por cliente o total..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className={styles.searchInput}
              />
            </div>
          </div>

          <div className={styles.salesList}>
            {loading ? (
              <div className={styles.loadingMessage}>Cargando ventas...</div>
            ) : filteredSales.length === 0 ? (
              <div className={styles.emptyMessage}>
                {searchTerm ? 'No se encontraron ventas con ese criterio' : 'No hay ventas disponibles para facturar'}
              </div>
            ) : (
              filteredSales.map((sale) => (
                <div
                  key={sale.id}
                  className={`${styles.saleItem} ${selectedSale?.id === sale.id ? styles.selected : ''}`}
                  onClick={() => handleSelectSale(sale)}
                >
                  <div className={styles.saleInfo}>
                    <div className={styles.saleCustomer}>
                      {sale.customer?.name || 'Público General'}
                    </div>
                    <div className={styles.saleDate}>
                      Fecha: {new Date(sale.createdAt).toLocaleDateString('es-MX')}
                    </div>
                    <div className={styles.saleTotal}>
                      Total: ${parseFloat(sale.total?.toString() || 0).toLocaleString('es-MX', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2
                      })}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className={styles.modalFooter}>
          <button
            className={styles.cancelButton}
            onClick={handleClose}
            disabled={showConfigModal}
          >
            Cancelar
          </button>
        </div>
      </div>

      {showConfigModal && selectedSale && (
        <InvoiceConfigModal
          isOpen={showConfigModal}
          onClose={handleConfigModalClose}
          onSuccess={handleConfigModalSuccess}
          sale={selectedSale}
        />
      )}
    </div>
  );
};

export default InvoiceSaleModal;
