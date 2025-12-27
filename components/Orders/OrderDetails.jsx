'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  User,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Clock,
  Package,
  DollarSign,
  AlertCircle,
  Truck,
  ShoppingCart,
  FileText,
  Receipt,
  Globe,
  Activity,
  RotateCcw,
  CheckCircle,
  XCircle,
  TrendingUp,
  ShoppingBag,
  CreditCard as CreditCardIcon,
  Building,
  Home,
  Briefcase,
  ExternalLink,
  Eye,
  Edit
} from 'lucide-react';
import Avatar from '../UI/Avatar/Avatar';
import Card from '../UI/Card/Card';
import Button from '../UI/Button/Button';
import { useOrder, useOrderHistory, useUpdateOrder, useDeleteOrder, useReservedStock } from '@/hooks/useOrders';
import { useOrderStatus } from '@/hooks/useOrderStatus';
import { useGlobalToast } from '@/contexts/ToastContext';
import { useNavigationContext } from '../MenuLayout/context/NavigationContext';
import OrderStatusProgress from './OrderStatusProgress';
import ShipmentStatusProgress from './ShipmentStatusProgress';
import OrderActionsBar from './OrderActionsBar';
import OrderShipmentInfo from './OrderShipmentInfo';
import styles from './OrderDetails.module.css';

const OrderDetails = ({ orderId }) => {
  const navigation = useNavigationContext();
  const { showError, showSuccess } = useGlobalToast();
  
  // Hooks para cargar datos
  const { order, loading, fetchOrder } = useOrder();
  const { history, loading: historyLoading, fetchHistory } = useOrderHistory();
  const { updateOrder } = useUpdateOrder();
  const { deleteOrder } = useDeleteOrder();
  const { changeStatus } = useOrderStatus();
  const { reservedStock, loading: reservedStockLoading, fetchReservedStock } = useReservedStock();

  // Cargar datos del pedido
  useEffect(() => {
    if (orderId) {
      fetchOrder(orderId);
      fetchHistory(orderId);
      fetchReservedStock(orderId);
    }
  }, [orderId, fetchOrder, fetchHistory, fetchReservedStock]);

  // Función para volver a la lista usando navegación del contexto
  const handleBackToList = () => {
    const pilaActual = navigation.obtenerPilaActual();
    if (pilaActual.length > 1) {
      // Navegar a la pantalla anterior en la pila
      navigation.navegarAPantalla(pilaActual.length - 2);
    } else {
      // Si solo hay una pantalla, navegar a la pantalla principal de pedidos
      navigation.navegarAPantallaPorId('orders');
    }
  };

  // Función para obtener etiqueta de estado
  const getStatusLabel = (status) => {
    const statusLabels = {
      'PENDING': 'Pendiente',
      'CONFIRMED': 'Confirmado',
      'PREPARING': 'Preparando',
      'READY': 'Listo',
      'DELIVERED': 'Entregado',
      'CANCELLED': 'Cancelado'
    };
    return statusLabels[status] || status;
  };

  // Función para obtener color de estado
  const getStatusColor = (status) => {
    const statusColors = {
      'PENDING': 'warning',
      'CONFIRMED': 'info',
      'PREPARING': 'blue',
      'READY': 'success',
      'DELIVERED': 'success',
      'CANCELLED': 'error'
    };
    return statusColors[status] || 'gray';
  };

  // Función para obtener icono de acción del historial
  const getActionIcon = (action) => {
    const icons = {
      'CREAR_PEDIDO': Package,
      'CAMBIAR_ESTADO': RotateCcw,
      'ACTUALIZAR_NOTAS': FileText,
      'CANCELAR_PEDIDO': XCircle,
      'ACTUALIZAR_PEDIDO': Edit,
      'CAMBIAR_SUCURSAL': Building,
    };
    return icons[action] || Activity;
  };

  // Función para obtener clase de marcador según acción
  const getActionMarkerClass = (action) => {
    const classes = {
      'CREAR_PEDIDO': 'marker-success',
      'CAMBIAR_ESTADO': 'marker-info',
      'ACTUALIZAR_NOTAS': 'marker-info',
      'CANCELAR_PEDIDO': 'marker-error',
      'ACTUALIZAR_PEDIDO': 'marker-info',
      'CAMBIAR_SUCURSAL': 'marker-warning',
    };
    return classes[action] || 'marker-info';
  };

  // Función para obtener etiqueta de acción del historial
  const getActionLabel = (action, meta) => {
    const actionLabels = {
      'CREAR_PEDIDO': 'Pedido creado',
      'ACTUALIZAR_PEDIDO': 'Pedido actualizado',
      'CAMBIAR_ESTADO': meta?.changes?.status 
        ? `Estado: ${getStatusLabel(meta.changes.status.old)} → ${getStatusLabel(meta.changes.status.new)}`
        : 'Estado modificado',
      'CANCELAR_PEDIDO': 'Pedido cancelado',
      'ACTUALIZAR_NOTAS': 'Notas actualizadas',
      'CAMBIAR_SUCURSAL': 'Sucursal cambiada',
    };
    return actionLabels[action] || action;
  };

  // Función para formatear fecha
  const formatDate = (date) => {
    if (!date) return 'N/A';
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
    if (amount === null || amount === undefined) return '$0.00';
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format(amount);
  };

  // Calcular métricas/KPIs
  const metrics = useMemo(() => {
    if (!order) return null;

    const totalItems = order.orderItems.reduce((sum, item) => sum + Number(item.qty), 0);
    const uniqueProducts = order.orderItems.length;
    const reservedProductsCount = reservedStock.length;

    // Calcular tiempo en estado actual
    let timeInCurrentStatus = null;
    let timeInCurrentStatusLabel = null;
    if (history && history.length > 0) {
      const lastStatusChange = history.find(h => 
        h.action === 'CAMBIAR_ESTADO' || h.action === 'CREAR_PEDIDO'
      );
      if (lastStatusChange) {
        const lastChangeDate = new Date(lastStatusChange.timestamp);
        const now = new Date();
        const diffMs = now - lastChangeDate;
        const diffHours = diffMs / (1000 * 60 * 60);
        const diffDays = Math.floor(diffHours / 24);
        
        if (diffDays > 0) {
          timeInCurrentStatus = diffDays;
          timeInCurrentStatusLabel = `${diffDays} día${diffDays !== 1 ? 's' : ''}`;
        } else {
          timeInCurrentStatus = diffHours;
          timeInCurrentStatusLabel = `${Math.floor(diffHours)} hora${Math.floor(diffHours) !== 1 ? 's' : ''}`;
        }
      }
    }

    return {
      totalItems,
      uniqueProducts,
      reservedProductsCount,
      paymentStatus: order.orderPayment?.status,
      paymentAmount: order.orderPayment?.amount,
      timeInCurrentStatus,
      timeInCurrentStatusLabel,
    };
  }, [order, reservedStock, history]);

  // Manejar cambio de estado
  const handleStatusChange = async (newStatus) => {
    if (!order) return;
    
    try {
      const result = await changeStatus(order.id, newStatus, order.status);
      if (result.success && result.order) {
        // Refrescar todos los datos
        await Promise.all([
          fetchOrder(order.id),
          fetchHistory(order.id),
          fetchReservedStock(order.id)
        ]);
      }
    } catch (error) {
      console.error('Error changing status:', error);
      showError('Error', 'No se pudo cambiar el estado del pedido');
    }
  };

  // Manejar edición de notas
  const handleNotesEdit = async (notes) => {
    if (!order) return;
    
    try {
      const result = await updateOrder(order.id, { notes });
      if (result.success) {
        showSuccess('Notas actualizadas', 'Las notas del pedido han sido actualizadas correctamente');
        await Promise.all([
          fetchOrder(order.id),
          fetchHistory(order.id)
        ]);
      } else {
        showError('Error', result.error || 'No se pudieron actualizar las notas');
      }
    } catch (error) {
      console.error('Error updating notes:', error);
      showError('Error', 'No se pudieron actualizar las notas del pedido');
    }
  };

  // Manejar cancelación
  const handleCancel = async () => {
    if (!order) return;
    
    // Validar que no esté ya entregado
    if (order.status === 'DELIVERED') {
      showError('Error', 'No se puede cancelar un pedido ya entregado');
      return;
    }
    
    // Validar que no esté ya cancelado
    if (order.status === 'CANCELLED') {
      showError('Error', 'Este pedido ya está cancelado');
      return;
    }
    
    try {
      const result = await deleteOrder(order.id);
      if (result.success) {
        showSuccess('Pedido cancelado', 'El pedido ha sido cancelado correctamente');
        // Refrescar todos los datos
        await Promise.all([
          fetchOrder(order.id),
          fetchHistory(order.id),
          fetchReservedStock(order.id)
        ]);
      } else {
        showError('Error', result.error || 'No se pudo cancelar el pedido');
      }
    } catch (error) {
      console.error('Error cancelling order:', error);
      showError('Error', 'No se pudo cancelar el pedido');
    }
  };

  // Manejar crear venta
  const handleCreateSale = () => {
    if (!order) return;
    
    const event = new CustomEvent('navigateToOption', {
      detail: {
        optionId: 'pos',
        screenId: 'pos-main',
        props: { orderId: order.id }
      }
    });
    window.dispatchEvent(event);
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
  if (!order) {
    return (
      <div className={styles.container}>
        <div className={styles.errorContainer}>
          <AlertCircle size={48} className={styles.errorIcon} />
          <h2>Error</h2>
          <p>No se pudo cargar el pedido</p>
          <Button onClick={handleBackToList}>
            <ArrowLeft size={18} />
            Volver a Pedidos
          </Button>
        </div>
      </div>
    );
  }

  const isOnlineOrder = order.source === 'ONLINE';
  const showReservedStock = isOnlineOrder && order.status !== 'DELIVERED' && order.status !== 'CANCELLED';

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <button onClick={handleBackToList} className={styles.backButton}>
          <ArrowLeft size={20} />
          Volver
        </button>
        <div className={styles.headerInfo}>
          <h1 className={styles.title}>Pedido {order.orderNumber}</h1>
          <div className={`${styles.statusBadge} ${styles[getStatusColor(order.status)]}`}>
            {getStatusLabel(order.status)}
          </div>
        </div>
      </div>

      {/* Barra de Acciones */}
      <OrderActionsBar
        order={order}
        onStatusChange={handleStatusChange}
        onNotesEdit={handleNotesEdit}
        onCancel={handleCancel}
        onCreateSale={handleCreateSale}
        loading={loading}
      />

      {/* Step Progress Bar - Mostrar step lines de shipments si existen, sino mostrar step line del pedido */}
      {order.shipments && order.shipments.length > 0 ? (
        <div>
          {order.shipments.map((shipment, index) => (
            <ShipmentStatusProgress
              key={shipment.id}
              shipment={shipment}
              shipmentIndex={index}
              totalShipments={order.shipments.length}
              orderId={order.id}
              onReload={async () => {
                await Promise.all([
                  fetchOrder(order.id),
                  fetchHistory(order.id)
                ]);
              }}
            />
          ))}
        </div>
      ) : (
        <OrderStatusProgress
          currentStatus={order.status}
          onStatusChange={handleStatusChange}
          history={history}
          canChangeStatus={true}
        />
      )}

      {/* Tarjeta de Resumen Principal */}
      <Card className={styles.orderHeaderCard}>
        <div className={styles.orderHeaderContent}>
          <Avatar
            src={null}
            name={order.customerName}
            size="xl"
            variant="circle"
          />
          <div className={styles.orderHeaderInfo}>
            <div className={styles.customerNameRow}>
              <h1 className={styles.customerName}>{order.customerName}</h1>
              {isOnlineOrder && (
                <span className={styles.sourceBadge}>
                  <Globe size={12} />
                  Online
                </span>
              )}
              {order.source === 'POS' && (
                <span className={styles.sourceBadge}>
                  <ShoppingCart size={12} />
                  POS
                </span>
              )}
            </div>
            <div className={styles.customerMeta}>
              {order.customerEmail && (
                <div className={styles.metaItem}>
                  <Mail size={16} />
                  <span>{order.customerEmail}</span>
                </div>
              )}
              {order.customerPhone && (
                <div className={styles.metaItem}>
                  <Phone size={16} />
                  <span>{order.customerPhone}</span>
                </div>
              )}
              <div className={styles.metaItem}>
                <Calendar size={16} />
                <span>Pedido del {formatDate(order.createdAt)}</span>
              </div>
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
              <div className={styles.metricLabel}>Total del Pedido</div>
              <div className={styles.metricValue}>
                {formatCurrency(order.total)}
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

          {showReservedStock && metrics.reservedProductsCount > 0 && (
            <Card className={styles.metricCard}>
              <div className={styles.metricIcon} style={{ background: 'rgba(251, 146, 60, 0.1)', color: '#fb923c' }}>
                <ShoppingBag size={24} />
              </div>
              <div className={styles.metricContent}>
                <div className={styles.metricLabel}>Productos en Apartado</div>
                <div className={styles.metricValue}>{metrics.reservedProductsCount}</div>
                <div className={styles.metricSubtext}>
                  Productos reservados
                </div>
              </div>
            </Card>
          )}

          {order.orderPayment && (
            <Card className={styles.metricCard}>
              <div className={styles.metricIcon} style={{ background: 'rgba(34, 197, 94, 0.1)', color: '#22c55e' }}>
                <CreditCardIcon size={24} />
              </div>
              <div className={styles.metricContent}>
                <div className={styles.metricLabel}>Estado de Pago</div>
                <div className={styles.metricValue}>
                  {formatCurrency(Number(order.orderPayment.amount))}
                </div>
                <div className={styles.metricSubtext}>
                  {order.orderPayment.status === 'SUCCEEDED' ? 'Pagado' : 
                   order.orderPayment.status === 'PENDING' ? 'Pendiente' :
                   order.orderPayment.status}
                </div>
              </div>
            </Card>
          )}

          {metrics.timeInCurrentStatusLabel && (
            <Card className={styles.metricCard}>
              <div className={styles.metricIcon} style={{ background: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6' }}>
                <Clock size={24} />
              </div>
              <div className={styles.metricContent}>
                <div className={styles.metricLabel}>Tiempo en Estado Actual</div>
                <div className={styles.metricValue}>{metrics.timeInCurrentStatusLabel}</div>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Sección de Productos del Pedido */}
      <Card className={styles.tableCard}>
        <div className={styles.sectionTitle}>
          <Package size={20} />
          <span>Productos del Pedido</span>
        </div>
        <div className={styles.tableContainer}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Producto</th>
                <th>Cantidad</th>
                <th>Precio Unitario</th>
                <th>Total</th>
                {showReservedStock && <th>Estado</th>}
              </tr>
            </thead>
            <tbody>
              {order.orderItems && order.orderItems.length > 0 ? (
                order.orderItems.map((item) => {
                  const reservedItem = reservedStock.find(rs => rs.productId === item.productId);
                  return (
                    <tr key={item.id}>
                      <td>
                        <div className={styles.productCell}>
                          {item.product?.imageUrl && (
                            <img 
                              src={item.product.imageUrl} 
                              alt={item.product.name}
                              className={styles.productImage}
                            />
                          )}
                          <div>
                            <div className={styles.productName}>{item.product?.name || 'Producto'}</div>
                            <div className={styles.productSku}>SKU: {item.product?.sku || 'N/A'}</div>
                          </div>
                        </div>
                      </td>
                      <td>{Number(item.qty)}</td>
                      <td className={styles.amountCell}>{formatCurrency(item.price)}</td>
                      <td className={styles.amountCell}>{formatCurrency(item.total)}</td>
                      {showReservedStock && (
                        <td>
                          {reservedItem ? (
                            <span className={`${styles.statusBadge} ${styles.warning}`}>
                              Apartado
                            </span>
                          ) : (
                            <span className={`${styles.statusBadge} ${styles.success}`}>
                              Disponible
                            </span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={showReservedStock ? 5 : 4} className={styles.emptyState}>
                    No hay productos en este pedido
                  </td>
                </tr>
              )}
            </tbody>
            {order.orderItems && order.orderItems.length > 0 && (
              <tfoot>
                <tr>
                  <td colSpan={showReservedStock ? 3 : 2} className={styles.totalLabel}>Subtotal</td>
                  <td className={styles.amountCell}>{formatCurrency(order.subtotal)}</td>
                  {showReservedStock && <td></td>}
                </tr>
                <tr>
                  <td colSpan={showReservedStock ? 3 : 2} className={styles.totalLabel}>Impuestos</td>
                  <td className={styles.amountCell}>{formatCurrency(order.tax)}</td>
                  {showReservedStock && <td></td>}
                </tr>
                <tr className={styles.totalRow}>
                  <td colSpan={showReservedStock ? 3 : 2} className={styles.totalLabel}>Total</td>
                  <td className={styles.amountCell}>{formatCurrency(order.total)}</td>
                  {showReservedStock && <td></td>}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </Card>

      {/* Sección de Productos en Apartado */}
      {showReservedStock && reservedStock.length > 0 && (
        <Card className={styles.tableCard}>
          <div className={styles.sectionTitle}>
            <ShoppingBag size={20} />
            <span>Productos en Apartado</span>
          </div>
          <div className={styles.tableContainer}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Cantidad Apartada</th>
                  <th>Stock Disponible</th>
                  <th>Sucursal</th>
                </tr>
              </thead>
              <tbody>
                {reservedStock.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div>
                        <div className={styles.productName}>{item.productName}</div>
                        <div className={styles.productSku}>SKU: {item.productSku}</div>
                      </div>
                    </td>
                    <td>{item.reservedQty}</td>
                    <td>{item.availableStock}</td>
                    <td>{item.branchName}</td>
                  </tr>
                ))}
              </tbody>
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
                      <div className={styles.timelineUser}>
                        <User size={12} />
                        <span>Por: {historyItem.userName}</span>
                      </div>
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
            <p>Este pedido aún no tiene actividades registradas</p>
          </div>
        )}
      </Card>

      {/* Información Adicional */}
      <div className={styles.infoSectionsGrid}>
        {/* Información de Envíos EnvioClick - Solo mostrar si NO hay shipments (porque ya se muestra en ShipmentStatusProgress) */}
        {(!order.shipments || order.shipments.length === 0) && (
          <OrderShipmentInfo orderId={order.id} />
        )}

        {/* Dirección de Envío */}
        {order.shippingStreet && (
          <Card className={styles.infoSectionCard}>
            <div className={styles.sectionTitle}>
              <MapPin size={20} />
              <span>Dirección de Envío</span>
            </div>
            <div className={styles.addressBlock}>
              {(order.shippingFirstName || order.shippingLastName) && (
                <div className={styles.addressRecipient}>
                  {[order.shippingFirstName, order.shippingLastName].filter(Boolean).join(' ')}
                </div>
              )}
              {order.shippingPhone && (
                <div className={styles.addressPhone}>
                  <Phone size={14} />
                  {order.shippingPhone}
                </div>
              )}
              <div className={styles.addressLine}>
                {order.shippingStreet}
                {order.shippingNumberExterior && ` ${order.shippingNumberExterior}`}
                {order.shippingNumberInterior && ` Int. ${order.shippingNumberInterior}`}
              </div>
              {order.shippingColony && (
                <div className={styles.addressLine}>{order.shippingColony}</div>
              )}
              <div className={styles.addressLine}>
                {order.shippingCity && `${order.shippingCity}, `}
                {order.shippingState && order.shippingState}
                {order.shippingPostalCode && ` ${order.shippingPostalCode}`}
              </div>
              {order.shippingReferences && (
                <div className={styles.addressNote}>
                  Referencias: {order.shippingReferences}
                </div>
              )}
            </div>
          </Card>
        )}

        {/* Información de Pago */}
        {order.orderPayment && (
          <Card className={styles.infoSectionCard}>
            <div className={styles.sectionTitle}>
              <CreditCardIcon size={20} />
              <span>Información de Pago</span>
            </div>
            <div className={styles.infoGrid}>
              <div className={styles.infoItem}>
                <span className={styles.infoLabel}>Estado:</span>
                <span className={styles.infoValue}>
                  <span className={`${styles.statusBadge} ${styles[order.orderPayment.status === 'SUCCEEDED' ? 'success' : 'warning']}`}>
                    {order.orderPayment.status === 'SUCCEEDED' ? 'Pagado' : 
                     order.orderPayment.status === 'PENDING' ? 'Pendiente' :
                     order.orderPayment.status}
                  </span>
                </span>
              </div>
              {order.orderPayment.paymentMethod && (
                <div className={styles.infoItem}>
                  <span className={styles.infoLabel}>Método:</span>
                  <span className={styles.infoValue}>{order.orderPayment.paymentMethod}</span>
                </div>
              )}
              <div className={styles.infoItem}>
                <span className={styles.infoLabel}>Monto:</span>
                <span className={styles.infoValue}>{formatCurrency(Number(order.orderPayment.amount))}</span>
              </div>
              {order.orderPayment.paidAt && (
                <div className={styles.infoItem}>
                  <span className={styles.infoLabel}>Fecha de Pago:</span>
                  <span className={styles.infoValue}>{formatDate(order.orderPayment.paidAt)}</span>
                </div>
              )}
            </div>
          </Card>
        )}

        {/* Venta Relacionada */}
        {order.saleId && order.sale && (
          <Card className={styles.infoSectionCard}>
            <div className={styles.sectionTitle}>
              <Receipt size={20} />
              <span>Venta Relacionada</span>
            </div>
            <div className={styles.infoGrid}>
              <div className={styles.infoItem}>
                <span className={styles.infoLabel}>Total:</span>
                <span className={styles.infoValue}>{formatCurrency(Number(order.sale.total))}</span>
              </div>
              <div className={styles.infoItem}>
                <span className={styles.infoLabel}>Estado:</span>
                <span className={styles.infoValue}>{order.sale.status}</span>
              </div>
              <div className={styles.infoItem}>
                <Button
                  variant="ghost"
                  size="small"
                  onClick={() => {
                    const event = new CustomEvent('navigateToOption', {
                      detail: {
                        optionId: 'movements',
                        screenId: 'sale-details',
                        props: { saleId: order.saleId }
                      }
                    });
                    window.dispatchEvent(event);
                  }}
                  icon={<ExternalLink size={16} />}
                >
                  Ver Venta
                </Button>
              </div>
            </div>
          </Card>
        )}

        {/* Información del Pedido */}
        <Card className={styles.infoSectionCard}>
          <div className={styles.sectionTitle}>
            <FileText size={20} />
            <span>Información del Pedido</span>
          </div>
          <div className={styles.infoGrid}>
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Número:</span>
              <span className={styles.infoValue}>{order.orderNumber}</span>
            </div>
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Origen:</span>
              <span className={styles.infoValue}>
                <span className={styles.sourceBadge}>
                  {order.source === 'ONLINE' ? 'Online' : 'POS'}
                </span>
              </span>
            </div>
            {order.branch && (
              <div className={styles.infoItem}>
                <span className={styles.infoLabel}>Sucursal:</span>
                <span className={styles.infoValue}>{order.branch.name}</span>
              </div>
            )}
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Fecha de Creación:</span>
              <span className={styles.infoValue}>{formatDate(order.createdAt)}</span>
            </div>
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Última Actualización:</span>
              <span className={styles.infoValue}>{formatDate(order.updatedAt)}</span>
            </div>
          </div>
          {order.notes && (
            <div className={styles.notesSection}>
              <div className={styles.notesLabel}>Notas</div>
              <div className={styles.notesContent}>{order.notes}</div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};

export default OrderDetails;
