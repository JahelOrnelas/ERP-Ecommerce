'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  User,
  Mail,
  Phone,
  Calendar,
  Clock,
  Package,
  DollarSign,
  AlertCircle,
  ShoppingCart,
  FileText,
  Receipt,
  Activity,
  CheckCircle,
  XCircle,
  CreditCard as CreditCardIcon,
  Building,
  ExternalLink,
  Printer,
  Download,
  Truck,
  Edit
} from 'lucide-react';
import Avatar from '../UI/Avatar/Avatar';
import Card from '../UI/Card/Card';
import Button from '../UI/Button/Button';
import { useSale, useSaleHistory } from '@/hooks/useSales';
import { useGlobalToast } from '@/contexts/ToastContext';
import { useNavigationContext } from '../MenuLayout/context/NavigationContext';
import SaleActionsBar from './SaleActionsBar';
import styles from './SaleDetails.module.css';

const SaleDetails = ({ saleId }) => {
  const navigation = useNavigationContext();
  const { showError, showSuccess } = useGlobalToast();
  
  // Hooks para cargar datos
  const { sale, loading, fetchSale } = useSale();
  const { history, loading: historyLoading, fetchHistory } = useSaleHistory();

  // Cargar datos de la venta
  useEffect(() => {
    if (saleId) {
      fetchSale(saleId);
      fetchHistory(saleId);
    }
  }, [saleId, fetchSale, fetchHistory]);

  // Función para volver a la lista usando navegación del contexto
  const handleBackToList = () => {
    const pilaActual = navigation.obtenerPilaActual();
    if (pilaActual.length > 1) {
      // Navegar a la pantalla anterior en la pila
      navigation.navegarAPantalla(pilaActual.length - 2);
    } else {
      // Si solo hay una pantalla, navegar a la pantalla principal de ventas
      navigation.navegarAPantallaPorId('sales');
    }
  };

  // Función para obtener etiqueta de estado
  const getStatusLabel = (status) => {
    const statusLabels = {
      'DRAFT': 'Borrador',
      'OPEN': 'Abierta',
      'CLOSED': 'Cerrada',
      'CANCELED': 'Cancelada',
      'RETURNED': 'Devuelta'
    };
    return statusLabels[status] || status;
  };

  // Función para obtener color de estado
  const getStatusColor = (status) => {
    const statusColors = {
      'DRAFT': 'info',
      'OPEN': 'blue',
      'CLOSED': 'success',
      'CANCELED': 'error',
      'RETURNED': 'warning'
    };
    return statusColors[status] || 'gray';
  };

  // Función para obtener icono de acción del historial
  const getActionIcon = (action) => {
    const icons = {
      'CREAR_VENTA': CheckCircle,
      'ACTUALIZAR_VENTA': Edit,
      'CANCELAR_VENTA': XCircle,
      'AGREGAR_PAGO': CreditCardIcon,
      'ELIMINAR_PAGO': XCircle,
      default: Activity
    };
    return icons[action] || icons.default;
  };

  // Función para obtener clase del marcador
  const getActionMarkerClass = (action) => {
    if (action === 'CREAR_VENTA') return 'success';
    if (action === 'CANCELAR_VENTA') return 'error';
    if (action.includes('PAGO')) return 'info';
    return 'blue';
  };

  // Función para obtener etiqueta de acción
  const getActionLabel = (action, meta) => {
    if (meta?.notes) {
      return meta.notes;
    }
    const labels = {
      'CREAR_VENTA': 'Venta creada',
      'ACTUALIZAR_VENTA': 'Venta actualizada',
      'CANCELAR_VENTA': 'Venta cancelada',
      'AGREGAR_PAGO': 'Pago agregado',
      'ELIMINAR_PAGO': 'Pago eliminado',
    };
    return labels[action] || action;
  };

  // Función para formatear fecha
  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('es-MX', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Función para formatear moneda
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format(amount);
  };

  // Función para obtener etiqueta de método de pago
  const getPaymentMethodLabel = (method) => {
    const labels = {
      'CASH': 'Efectivo',
      'CARD': 'Tarjeta',
      'TRANSFER': 'Transferencia',
      'OTHER': 'Otro'
    };
    return labels[method] || method;
  };

  // Calcular métricas
  const metrics = useMemo(() => {
    if (!sale) return null;

    const totalItems = sale.saleItems?.reduce((sum, item) => sum + Number(item.qty), 0) || 0;
    const uniqueProducts = new Set(sale.saleItems?.map(item => item.productId).filter(Boolean)).size;
    const totalPayments = sale.payments?.reduce((sum, payment) => sum + Number(payment.amount), 0) || 0;

    return {
      totalItems,
      uniqueProducts,
      totalPayments,
    };
  }, [sale]);

  // Manejar imprimir
  const handlePrint = () => {
    window.print();
  };

  // Manejar exportar
  const handleExport = () => {
    // TODO: Implementar exportación
    showSuccess('Exportación', 'Funcionalidad de exportación próximamente');
  };

  // Loading state
  if (loading) {
    return (
      <div className={styles.container}>
        <div className={styles.skeletonHeader}>
          <div className={styles.skeletonBackButton}></div>
          <div className={styles.skeletonTitle}></div>
        </div>
        <div className={styles.skeletonContent}>
          <div className={styles.skeletonCard}></div>
          <div className={styles.skeletonCard}></div>
          <div className={styles.skeletonCard}></div>
        </div>
      </div>
    );
  }

  // Error state
  if (!sale) {
    return (
      <div className={styles.container}>
        <div className={styles.errorContainer}>
          <AlertCircle size={48} className={styles.errorIcon} />
          <h2>Error</h2>
          <p>No se pudo cargar la venta</p>
          <Button onClick={handleBackToList}>
            <ArrowLeft size={18} />
            Volver a Ventas
          </Button>
        </div>
      </div>
    );
  }

  // Formatear número de venta (folio o ID)
  const saleNumber = sale.folio ? `${sale.serie || ''}${sale.folio}` : `V-${sale.id.substring(0, 8).toUpperCase()}`;

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <button onClick={handleBackToList} className={styles.backButton}>
          <ArrowLeft size={20} />
          Volver
        </button>
        <div className={styles.headerInfo}>
          <h1 className={styles.title}>Venta {saleNumber}</h1>
          <div className={`${styles.statusBadge} ${styles[getStatusColor(sale.status)]}`}>
            {getStatusLabel(sale.status)}
          </div>
        </div>
      </div>

      {/* Barra de Acciones */}
      <SaleActionsBar
        sale={sale}
        onPrint={handlePrint}
        onExport={handleExport}
        loading={loading}
      />

      {/* Tarjeta de Resumen Principal */}
      <Card className={styles.saleHeaderCard}>
        <div className={styles.saleHeaderContent}>
          <Avatar
            src={null}
            name={sale.customer?.name || 'Cliente Anónimo'}
            size="xl"
            variant="circle"
          />
          <div className={styles.saleHeaderInfo}>
            <div className={styles.customerNameRow}>
              <h1 className={styles.customerName}>{sale.customer?.name || 'Cliente Anónimo'}</h1>
            </div>
            <div className={styles.customerMeta}>
              {sale.customer?.email && (
                <div className={styles.metaItem}>
                  <Mail size={16} />
                  <span>{sale.customer.email}</span>
                </div>
              )}
              {sale.customer?.phone && (
                <div className={styles.metaItem}>
                  <Phone size={16} />
                  <span>{sale.customer.phone}</span>
                </div>
              )}
              <div className={styles.metaItem}>
                <Calendar size={16} />
                <span>Venta del {formatDate(sale.createdAt)}</span>
              </div>
              {sale.branch && (
                <div className={styles.metaItem}>
                  <Building size={16} />
                  <span>{sale.branch.name}</span>
                </div>
              )}
              {sale.user && (
                <div className={styles.metaItem}>
                  <User size={16} />
                  <span>Vendedor: {sale.user.displayName}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Grid de KPIs */}
      {metrics && (
        <div className={styles.metricsGrid}>
          <Card className={styles.metricCard}>
            <div className={styles.metricIcon} style={{ background: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6' }}>
              <DollarSign size={24} />
            </div>
            <div className={styles.metricContent}>
              <div className={styles.metricLabel}>Total de la Venta</div>
              <div className={styles.metricValue}>
                {formatCurrency(Number(sale.total))}
              </div>
            </div>
          </Card>

          <Card className={styles.metricCard}>
            <div className={styles.metricIcon} style={{ background: 'rgba(168, 85, 247, 0.1)', color: '#a855f7' }}>
              <Package size={24} />
            </div>
            <div className={styles.metricContent}>
              <div className={styles.metricLabel}>Total de Items</div>
              <div className={styles.metricValue}>{metrics.totalItems}</div>
              <div className={styles.metricSubtext}>
                {metrics.uniqueProducts} producto{metrics.uniqueProducts !== 1 ? 's' : ''} único{metrics.uniqueProducts !== 1 ? 's' : ''}
              </div>
            </div>
          </Card>

          {sale.payments && sale.payments.length > 0 && (
            <Card className={styles.metricCard}>
              <div className={styles.metricIcon} style={{ background: 'rgba(34, 197, 94, 0.1)', color: '#22c55e' }}>
                <CreditCardIcon size={24} />
              </div>
              <div className={styles.metricContent}>
                <div className={styles.metricLabel}>Total Pagado</div>
                <div className={styles.metricValue}>
                  {formatCurrency(metrics.totalPayments)}
                </div>
                <div className={styles.metricSubtext}>
                  {sale.payments.length} pago{sale.payments.length !== 1 ? 's' : ''}
                </div>
              </div>
            </Card>
          )}

          {sale.discount && Number(sale.discount) > 0 && (
            <Card className={styles.metricCard}>
              <div className={styles.metricIcon} style={{ background: 'rgba(251, 146, 60, 0.1)', color: '#fb923c' }}>
                <DollarSign size={24} />
              </div>
              <div className={styles.metricContent}>
                <div className={styles.metricLabel}>Descuento</div>
                <div className={styles.metricValue}>
                  {formatCurrency(Number(sale.discount))}
                </div>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Sección de Productos de la Venta */}
      <Card className={styles.tableCard}>
        <div className={styles.sectionTitle}>
          <Package size={20} />
          <span>Productos de la Venta</span>
        </div>
        <div className={styles.tableContainer}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Producto</th>
                <th>Cantidad</th>
                <th>Precio Unitario</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {sale.saleItems && sale.saleItems.length > 0 ? (
                sale.saleItems.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className={styles.productCell}>
                        {item.product?.imageUrl && (
                          <img 
                            src={item.product.imageUrl} 
                            alt={item.product.name || item.name}
                            className={styles.productImage}
                          />
                        )}
                        <div>
                          <div className={styles.productName}>{item.product?.name || item.name || 'Producto'}</div>
                          <div className={styles.productSku}>SKU: {item.product?.sku || item.sku || 'N/A'}</div>
                        </div>
                      </div>
                    </td>
                    <td>{Number(item.qty)}</td>
                    <td className={styles.amountCell}>{formatCurrency(Number(item.price))}</td>
                    <td className={styles.amountCell}>{formatCurrency(Number(item.total))}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className={styles.emptyState}>
                    No hay productos en esta venta
                  </td>
                </tr>
              )}
            </tbody>
            {sale.saleItems && sale.saleItems.length > 0 && (
              <tfoot>
                <tr>
                  <td colSpan={2} className={styles.totalLabel}>Subtotal</td>
                  <td className={styles.amountCell}>{formatCurrency(Number(sale.subtotal))}</td>
                </tr>
                {Number(sale.discount) > 0 && (
                  <tr>
                    <td colSpan={2} className={styles.totalLabel}>Descuento</td>
                    <td className={styles.amountCell}>-{formatCurrency(Number(sale.discount))}</td>
                  </tr>
                )}
                <tr>
                  <td colSpan={2} className={styles.totalLabel}>Impuestos</td>
                  <td className={styles.amountCell}>{formatCurrency(Number(sale.tax))}</td>
                </tr>
                <tr className={styles.totalRow}>
                  <td colSpan={2} className={styles.totalLabel}>Total</td>
                  <td className={styles.amountCell}>{formatCurrency(Number(sale.total))}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </Card>

      {/* Sección de Pagos */}
      {sale.payments && sale.payments.length > 0 && (
        <Card className={styles.tableCard}>
          <div className={styles.sectionTitle}>
            <CreditCardIcon size={20} />
            <span>Pagos</span>
          </div>
          <div className={styles.tableContainer}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Método</th>
                  <th>Monto</th>
                  <th>Fecha</th>
                </tr>
              </thead>
              <tbody>
                {sale.payments.map((payment) => (
                  <tr key={payment.id}>
                    <td>
                      <span className={`${styles.statusBadge} ${styles.info}`}>
                        {getPaymentMethodLabel(payment.method)}
                      </span>
                    </td>
                    <td className={styles.amountCell}>{formatCurrency(Number(payment.amount))}</td>
                    <td>{formatDate(payment.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className={styles.totalRow}>
                  <td className={styles.totalLabel}>Total Pagado</td>
                  <td className={styles.amountCell} colSpan={2}>
                    {formatCurrency(metrics?.totalPayments || 0)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>
      )}

      {/* Historial de Actividades */}
      <Card className={styles.tableCard}>
        <div className={styles.sectionTitle}>
          <Activity size={20} />
          <span>Historial de Actividades</span>
        </div>
        {historyLoading ? (
          <div className={styles.loading}>Cargando historial...</div>
        ) : history && history.length > 0 ? (
          <div className={styles.timelineContainer}>
            <div className={styles.timeline}>
              {history.map((historyItem, index) => {
                const ActionIcon = getActionIcon(historyItem.action);
                return (
                  <div key={historyItem.id} className={styles.timelineItem}>
                    <div className={styles.timelineMarker}>
                      <div className={`${styles.marker} ${styles[getActionMarkerClass(historyItem.action)]}`}>
                        <ActionIcon size={16} />
                      </div>
                      {index < history.length - 1 && (
                        <div className={styles.timelineLine}></div>
                      )}
                    </div>
                    <div className={styles.timelineContent}>
                      <div className={styles.timelineHeader}>
                        <span className={styles.timelineStatus}>
                          {getActionLabel(historyItem.action, historyItem.meta)}
                        </span>
                        <span className={styles.timelineDate}>
                          {formatDate(historyItem.timestamp)}
                        </span>
                      </div>
                      {historyItem.actorName && (
                        <div className={styles.timelineUser}>
                          <User size={12} />
                          <span>Por: {historyItem.actorName}</span>
                        </div>
                      )}
                      {historyItem.meta?.notes && (
                        <div className={styles.timelineNotes}>
                          {historyItem.meta.notes}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className={styles.emptyCard}>
            <Activity size={48} className={styles.emptyIcon} />
            <h3>Sin actividades</h3>
            <p>Esta venta aún no tiene actividades registradas</p>
          </div>
        )}
      </Card>

      {/* Información Adicional */}
      <div className={styles.infoSectionsGrid}>
        {/* Pedido Relacionado */}
        {sale.order && (
          <Card className={styles.infoSectionCard}>
            <div className={styles.sectionTitle}>
              <Truck size={20} />
              <span>Pedido Relacionado</span>
            </div>
            <div className={styles.infoGrid}>
              <div className={styles.infoItem}>
                <span className={styles.infoLabel}>Número:</span>
                <span className={styles.infoValue}>{sale.order.orderNumber}</span>
              </div>
              <div className={styles.infoItem}>
                <span className={styles.infoLabel}>Estado:</span>
                <span className={styles.infoValue}>
                  <span className={`${styles.statusBadge} ${styles.info}`}>
                    {sale.order.status}
                  </span>
                </span>
              </div>
              <div className={styles.infoItem}>
                <span className={styles.infoLabel}>Total:</span>
                <span className={styles.infoValue}>{formatCurrency(Number(sale.order.total))}</span>
              </div>
            </div>
          </Card>
        )}

        {/* Factura */}
        {sale.invoice && (
          <Card className={styles.infoSectionCard}>
            <div className={styles.sectionTitle}>
              <Receipt size={20} />
              <span>Factura</span>
            </div>
            <div className={styles.infoGrid}>
              <div className={styles.infoItem}>
                <span className={styles.infoLabel}>Folio:</span>
                <span className={styles.infoValue}>
                  {sale.invoice.serie || ''}{sale.invoice.folio}
                </span>
              </div>
              <div className={styles.infoItem}>
                <span className={styles.infoLabel}>Total:</span>
                <span className={styles.infoValue}>{formatCurrency(Number(sale.invoice.total))}</span>
              </div>
            </div>
          </Card>
        )}

        {/* Información de Sucursal */}
        {sale.branch && (
          <Card className={styles.infoSectionCard}>
            <div className={styles.sectionTitle}>
              <Building size={20} />
              <span>Sucursal</span>
            </div>
            <div className={styles.infoGrid}>
              <div className={styles.infoItem}>
                <span className={styles.infoLabel}>Nombre:</span>
                <span className={styles.infoValue}>{sale.branch.name}</span>
              </div>
              {sale.branch.code && (
                <div className={styles.infoItem}>
                  <span className={styles.infoLabel}>Código:</span>
                  <span className={styles.infoValue}>{sale.branch.code}</span>
                </div>
              )}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
};

export default SaleDetails;

