'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { ShoppingCart, CheckCircle, Clock, XCircle, Truck, Package, AlertCircle, ExternalLink } from 'lucide-react';
import OrderStatusStepLine from '@/components/OnlineCatalog/OrderStatusStepLine/OrderStatusStepLine';
import ShipmentStepLine from '@/components/OnlineCatalog/ShipmentStepLine/ShipmentStepLine';
import styles from './orders.module.css';

interface OrderItem {
  id: string;
  product: {
    id: string;
    name: string;
    sku: string;
    imageUrl: string | null;
  };
  qty: number;
  price: number;
  total: number;
}

interface Shipment {
  id: string;
  trackingCode: string | null;
  carrier: string | null;
  status: string;
  guideUrl: string | null;
  events?: any[] | null;
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

interface Order {
  id: string;
  orderNumber: string;
  source: string;
  status: 'PENDING' | 'CONFIRMED' | 'PREPARING' | 'READY' | 'DELIVERED' | 'CANCELLED';
  customerName: string;
  subtotal: number;
  tax: number;
  total: number;
  notes?: string;
  branch?: {
    id: string;
    name: string;
    code: string;
  };
  createdAt: string;
  updatedAt: string;
  paymentInfo?: {
    stripeFee: number;
    platformFee: number;
    totalFees: number;
    amountCharged: number; // Total real pagado
  } | null;
  orderItems: OrderItem[];
  shipments?: Shipment[];
}

interface OrdersResponse {
  ok: boolean;
  orders: Order[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  error?: string;
}

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendiente',
  CONFIRMED: 'Confirmado',
  PREPARING: 'En Preparación',
  READY: 'Listo',
  DELIVERED: 'Entregado',
  CANCELLED: 'Cancelado',
};

const STATUS_ICONS: Record<string, React.ReactNode> = {
  PENDING: <Clock size={18} />,
  CONFIRMED: <Package size={18} />,
  PREPARING: <Package size={18} />,
  READY: <Truck size={18} />,
  DELIVERED: <CheckCircle size={18} />,
  CANCELLED: <XCircle size={18} />,
};

const STATUS_COLORS: Record<string, string> = {
  PENDING: '#ed8936',
  CONFIRMED: '#4299e1',
  PREPARING: '#9f7aea',
  READY: '#48bb78',
  DELIVERED: '#38a169',
  CANCELLED: '#e53e3e',
};

export default function OrdersPage() {
  const params = useParams();
  const subdomain = params.subdomain as string;

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'PENDING' | 'ALL' | 'DELIVERED'>('PENDING');
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);
  const [showCancelConfirm, setShowCancelConfirm] = useState<string | null>(null);
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    loadOrders();
  }, [filter]);

  const loadOrders = async (page = 1) => {
    setLoading(true);
    setError(null);

    try {
      const statusParam = filter === 'ALL' ? 'ALL' : filter;
      const response = await fetch(
        `/api/catalog/customer/orders?status=${statusParam}&page=${page}&limit=10`
      );
      const data: OrdersResponse = await response.json();

      if (data.ok) {
        setOrders(data.orders);
        setPagination(data.pagination);
      } else {
        setError(data.error || 'Error al cargar los pedidos');
      }
    } catch (err) {
      console.error('Error loading orders:', err);
      setError('Error de conexión');
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (newFilter: 'PENDING' | 'ALL' | 'DELIVERED') => {
    setFilter(newFilter);
    setPagination({ ...pagination, page: 1 });
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('es-MX', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
    }).format(amount);
  };

  // Verificar si un pedido puede ser cancelado
  const canCancelOrder = (order: Order) => {
    // Solo PENDING o CONFIRMED
    if (order.status !== 'PENDING' && order.status !== 'CONFIRMED') {
      return false;
    }

    // Verificar que no hayan pasado más de 5 días
    const createdAt = new Date(order.createdAt);
    const now = new Date();
    const daysDiff = Math.floor((now.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24));
    
    if (daysDiff > 5) {
      return false;
    }

    // Verificar si hay algún shipment que ya fue recolectado o está en tránsito
    if (order.shipments && order.shipments.length > 0) {
      const hasActiveShipment = order.shipments.some((shipment) => {
        const status = shipment.status;
        // Estados que indican que el shipment ya fue recolectado o está en tránsito
        return (
          status === 'IN_TRANSIT' ||
          status === 'OUT_FOR_DELIVERY' ||
          status === 'DELIVERED'
        );
      });

      if (hasActiveShipment) {
        return false;
      }
    }
    
    return true;
  };

  // Manejar cancelación de pedido
  const handleCancelOrder = async (orderId: string) => {
    setCancellingOrderId(orderId);
    setShowCancelConfirm(null);

    try {
      const response = await fetch(`/api/catalog/customer/orders/${orderId}/cancel`, {
        method: 'POST',
      });

      const data = await response.json();

      if (data.success) {
        // Recargar pedidos
        await loadOrders(pagination.page);
        setNotification({
          message: 'Pedido cancelado exitosamente. Se procesará el reembolso si aplica.',
          type: 'success',
        });
        // Ocultar notificación después de 5 segundos
        setTimeout(() => setNotification(null), 5000);
      } else {
        setNotification({
          message: data.error || 'Error al cancelar el pedido',
          type: 'error',
        });
        // Ocultar notificación después de 5 segundos
        setTimeout(() => setNotification(null), 5000);
      }
    } catch (err) {
      console.error('Error canceling order:', err);
      setNotification({
        message: 'Error de conexión al cancelar el pedido',
        type: 'error',
      });
      // Ocultar notificación después de 5 segundos
      setTimeout(() => setNotification(null), 5000);
    } finally {
      setCancellingOrderId(null);
    }
  };

  if (loading && orders.length === 0) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>Cargando pedidos...</div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1>Mis Compras</h1>
        <p>Revisa el estado de tus compras</p>
      </div>

      <div className={styles.filters}>
        <button
          className={`${styles.filterButton} ${filter === 'PENDING' ? styles.active : ''}`}
          onClick={() => handleFilterChange('PENDING')}
        >
          Pendientes
        </button>
        <button
          className={`${styles.filterButton} ${filter === 'ALL' ? styles.active : ''}`}
          onClick={() => handleFilterChange('ALL')}
        >
          Todos
        </button>
        <button
          className={`${styles.filterButton} ${filter === 'DELIVERED' ? styles.active : ''}`}
          onClick={() => handleFilterChange('DELIVERED')}
        >
          Finalizados
        </button>
      </div>

      {error && (
        <div className={styles.error}>
          <span>{error}</span>
        </div>
      )}

      {notification && (
        <div className={`${styles.notification} ${styles[notification.type]}`}>
          <span>{notification.message}</span>
          <button
            className={styles.notificationClose}
            onClick={() => setNotification(null)}
            aria-label="Cerrar"
          >
            <XCircle size={16} />
          </button>
        </div>
      )}

      {orders.length === 0 && !loading ? (
        <div className={styles.empty}>
          <ShoppingCart size={48} />
          <p>No hay compras para mostrar</p>
        </div>
      ) : (
        <>
          <div className={styles.ordersList}>
            {orders.map((order) => (
              <div key={order.id} className={styles.orderCard}>
                <div className={styles.orderHeader}>
                  <div className={styles.orderInfo}>
                    <h3>Pedido #{order.orderNumber}</h3>
                    <span className={styles.orderDate}>{formatDate(order.createdAt)}</span>
                  </div>
                  <div
                    className={styles.orderStatus}
                    style={{ color: STATUS_COLORS[order.status] }}
                  >
                    {STATUS_ICONS[order.status]}
                    <span>{STATUS_LABELS[order.status]}</span>
                  </div>
                </div>

                {/* Step line del estado del pedido o shipment */}
                <div className={styles.orderStatusStepLine}>
                  {order.shipments && order.shipments.length > 0 ? (
                    // Si hay shipments, mostrar el step line del primer shipment (o de todos si hay múltiples)
                    <div className={styles.shipmentStepLines}>
                      {order.shipments.map((shipment) => (
                        <div key={shipment.id} className={styles.shipmentStepLineItem}>
                          <ShipmentStepLine shipment={shipment} />
                        </div>
                      ))}
                    </div>
                  ) : (
                    // Si no hay shipments, mostrar el step line del pedido
                    <OrderStatusStepLine status={order.status} />
                  )}
                </div>

                {/* Información de envío */}
                {order.shipments && order.shipments.length > 0 && (
                  <div className={styles.shipmentInfo}>
                    {order.shipments.map((shipment, index) => (
                      <div key={shipment.id} className={styles.shipmentItem}>
                        {shipment.carrier && (
                          <span className={styles.carrierName}>
                            <Truck size={16} />
                            {shipment.carrier}
                          </span>
                        )}
                        {shipment.trackingCode && (
                          <span className={styles.trackingCode}>
                            Guía: <strong>{shipment.trackingCode}</strong>
                          </span>
                        )}
                        {shipment.guideUrl && (
                          <a
                            href={shipment.guideUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={styles.guideLink}
                          >
                            <ExternalLink size={14} />
                            Ver guía
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <div className={styles.orderItems}>
                  {order.orderItems.map((item) => (
                    <div key={item.id} className={styles.orderItem}>
                      {item.product.imageUrl && (
                        <img
                          src={item.product.imageUrl}
                          alt={item.product.name}
                          className={styles.itemImage}
                        />
                      )}
                      <div className={styles.itemInfo}>
                        <span className={styles.itemName}>{item.product.name}</span>
                        <span className={styles.itemSku}>SKU: {item.product.sku}</span>
                      </div>
                      <div className={styles.itemQuantity}>
                        <span>Cantidad: {item.qty}</span>
                      </div>
                      <div className={styles.itemPrice}>
                        {formatCurrency(item.total)}
                      </div>
                    </div>
                  ))}
                </div>

                {order.notes && (
                  <div className={styles.orderNotes}>
                    <strong>Notas:</strong> {order.notes}
                  </div>
                )}

                <div className={styles.orderFooter}>
                  <div className={styles.orderTotals}>
                    <div className={styles.totalRow}>
                      <span>Subtotal:</span>
                      <span>{formatCurrency(order.subtotal)}</span>
                    </div>
                    <div className={styles.totalRow}>
                      <span>Impuestos:</span>
                      <span>{formatCurrency(order.tax)}</span>
                    </div>
                    {order.paymentInfo && order.paymentInfo.totalFees > 0 && (
                      <div className={styles.totalRow}>
                        <span>Comisión de servicio:</span>
                        <span>{formatCurrency(order.paymentInfo.totalFees)}</span>
                      </div>
                    )}
                    <div className={styles.totalRowTotal}>
                      <span>Total {order.paymentInfo ? 'pagado' : ''}:</span>
                      <span>
                        {formatCurrency(
                          order.paymentInfo?.amountCharged || order.total
                        )}
                      </span>
                    </div>
                  </div>
                  {canCancelOrder(order) && (
                    <div className={styles.orderActions}>
                      {showCancelConfirm === order.id ? (
                        <div className={styles.cancelConfirm}>
                          <AlertCircle size={16} />
                          <span>¿Cancelar este pedido?</span>
                          <div className={styles.cancelButtons}>
                            <button
                              className={styles.cancelConfirmButton}
                              onClick={() => handleCancelOrder(order.id)}
                              disabled={cancellingOrderId === order.id}
                            >
                              {cancellingOrderId === order.id ? 'Cancelando...' : 'Sí, cancelar'}
                            </button>
                            <button
                              className={styles.cancelCancelButton}
                              onClick={() => setShowCancelConfirm(null)}
                              disabled={cancellingOrderId === order.id}
                            >
                              No
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          className={styles.cancelButton}
                          onClick={() => setShowCancelConfirm(order.id)}
                          disabled={cancellingOrderId === order.id}
                        >
                          <XCircle size={16} />
                          Cancelar Pedido
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <div className={styles.pagination}>
              <button
                className={styles.pageButton}
                onClick={() => loadOrders(pagination.page - 1)}
                disabled={pagination.page === 1}
              >
                Anterior
              </button>
              <span className={styles.pageInfo}>
                Página {pagination.page} de {pagination.totalPages}
              </span>
              <button
                className={styles.pageButton}
                onClick={() => loadOrders(pagination.page + 1)}
                disabled={pagination.page === pagination.totalPages}
              >
                Siguiente
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

