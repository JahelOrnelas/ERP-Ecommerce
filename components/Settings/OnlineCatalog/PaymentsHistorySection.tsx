'use client';

import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  ArrowDownCircle,
  ArrowUpCircle,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  Loader2,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  DollarSign,
  Calendar,
  Package,
  RotateCcw,
} from 'lucide-react';
import styles from './PaymentsHistorySection.module.css';

interface OnlinePayment {
  id: string;
  orderId: string;
  stripePaymentIntentId: string;
  subtotal: string;
  tax: string;
  shippingCost: string;
  productTotal: string;
  stripeFee: string;
  platformFee: string;
  totalFees: string;
  amountCharged: string;
  amountToTransfer: string;
  paymentStatus: 'PENDING' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED' | 'CANCELED';
  transferStatus: 'PENDING' | 'SCHEDULED' | 'COMPLETED' | 'FAILED';
  refundStatus?: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | null;
  refundAmount?: string | null;
  paidAt: string | null;
  transferredAt: string | null;
  createdAt: string;
  order: {
    orderNumber: string;
    customerName: string;
    customerEmail: string;
    status: string;
  };
}

interface PaymentSummary {
  totalCharged: number;
  totalToTransfer: number;
  totalPlatformFees: number;
  totalStripeFees: number;
  pendingTransfer: number;
}

interface PaymentsHistorySectionProps {
  compact?: boolean;
}

const PaymentsHistorySection: React.FC<PaymentsHistorySectionProps> = ({ compact = false }) => {
  const [payments, setPayments] = useState<OnlinePayment[]>([]);
  const [summary, setSummary] = useState<PaymentSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    fetchPayments();
  }, [page]);

  const fetchPayments = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch(`/api/online-payments?page=${page}&limit=10`);
      
      if (!response.ok) {
        throw new Error('Error al cargar los pagos');
      }
      
      const data = await response.json();
      setPayments(data.payments);
      setSummary(data.summary);
      setTotalPages(data.pagination.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
    } finally {
      setLoading(false);
    }
  };

  const formatPrice = (amount: string | number) => {
    const num = typeof amount === 'string' ? parseFloat(amount) : amount;
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
    }).format(num);
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return '-';
    return new Intl.DateTimeFormat('es-MX', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(dateStr));
  };

  const getPaymentStatusBadge = (status: string, refundStatus?: string | null) => {
    // Si está reembolsado, mostrar estado de reembolso
    if (refundStatus === 'COMPLETED') {
      return (
        <span className={`${styles.statusBadge} ${styles.statusRefunded}`}>
          <RotateCcw size={14} />
          Reembolsado
        </span>
      );
    }

    const config: Record<string, { icon: React.ElementType; label: string; className: string }> = {
      SUCCEEDED: { icon: CheckCircle, label: 'Pagado', className: styles.statusSuccess },
      PENDING: { icon: Clock, label: 'Pendiente', className: styles.statusPending },
      PROCESSING: { icon: Loader2, label: 'Procesando', className: styles.statusProcessing },
      FAILED: { icon: XCircle, label: 'Fallido', className: styles.statusFailed },
      CANCELED: { icon: XCircle, label: 'Cancelado', className: styles.statusFailed },
    };

    const c = config[status] || config.PENDING;
    const Icon = c.icon;

    return (
      <span className={`${styles.statusBadge} ${c.className}`}>
        <Icon size={14} className={status === 'PROCESSING' ? styles.spinning : undefined} />
        {c.label}
      </span>
    );
  };

  const getRefundStatusBadge = (refundStatus: string) => {
    const config: Record<string, { icon: React.ElementType; label: string; className: string }> = {
      COMPLETED: { icon: RotateCcw, label: 'Reembolsado', className: styles.statusRefunded },
      PROCESSING: { icon: Loader2, label: 'Procesando reembolso', className: styles.statusProcessing },
      PENDING: { icon: Clock, label: 'Pendiente de reembolso', className: styles.statusPending },
      FAILED: { icon: XCircle, label: 'Reembolso fallido', className: styles.statusFailed },
    };

    const c = config[refundStatus] || config.PENDING;
    const Icon = c.icon;

    return (
      <span className={`${styles.statusBadge} ${c.className}`}>
        <Icon size={14} className={refundStatus === 'PROCESSING' ? styles.spinning : undefined} />
        {c.label}
      </span>
    );
  };

  const getTransferStatusBadge = (status: string) => {
    const config: Record<string, { icon: React.ElementType; label: string; className: string }> = {
      COMPLETED: { icon: CheckCircle, label: 'Dispersado', className: styles.statusSuccess },
      PENDING: { icon: Clock, label: 'Pendiente', className: styles.statusPending },
      SCHEDULED: { icon: Calendar, label: 'Programado', className: styles.statusScheduled },
      FAILED: { icon: XCircle, label: 'Fallido', className: styles.statusFailed },
    };

    const c = config[status] || config.PENDING;
    const Icon = c.icon;

    return (
      <span className={`${styles.statusBadge} ${c.className}`}>
        <Icon size={14} />
        {c.label}
      </span>
    );
  };

  if (loading && payments.length === 0) {
    return (
      <div className={styles.section}>
        <div className={styles.loadingState}>
          <Loader2 className={styles.spinning} size={24} />
          <span>Cargando pagos...</span>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.section}>
      <div className={styles.header}>
        <div className={styles.titleRow}>
          <CreditCard size={24} className={styles.icon} />
          <div>
            <h3 className={styles.title}>Historial de Pagos</h3>
            <p className={styles.subtitle}>
              Pagos recibidos a través del catálogo online
            </p>
          </div>
        </div>
        <button onClick={fetchPayments} className={styles.refreshButton} disabled={loading}>
          <RefreshCw size={16} className={loading ? styles.spinning : undefined} />
        </button>
      </div>

      {error && (
        <div className={styles.errorBanner}>
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* Resumen */}
      {summary && !compact && (
        <div className={styles.summaryGrid}>
          <div className={styles.summaryCard}>
            <ArrowDownCircle size={20} className={styles.summaryIconSuccess} />
            <div>
              <span className={styles.summaryLabel}>Total cobrado</span>
              <span className={styles.summaryValue}>{formatPrice(summary.totalCharged)}</span>
            </div>
          </div>
          <div className={styles.summaryCard}>
            <ArrowUpCircle size={20} className={styles.summaryIconPrimary} />
            <div>
              <span className={styles.summaryLabel}>Por recibir</span>
              <span className={styles.summaryValue}>{formatPrice(summary.pendingTransfer)}</span>
            </div>
          </div>
          <div className={styles.summaryCard}>
            <DollarSign size={20} className={styles.summaryIconMuted} />
            <div>
              <span className={styles.summaryLabel}>Comisiones</span>
              <span className={styles.summaryValue}>
                {formatPrice(summary.totalStripeFees + summary.totalPlatformFees)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Lista de pagos */}
      {payments.length === 0 ? (
        <div className={styles.emptyState}>
          <Package size={48} />
          <h4>Sin pagos registrados</h4>
          <p>Los pagos de tu catálogo online aparecerán aquí</p>
        </div>
      ) : (
        <div className={styles.paymentsList}>
          {payments.map((payment) => (
            <div key={payment.id} className={styles.paymentItem}>
              <div
                className={styles.paymentHeader}
                onClick={() => setExpandedId(expandedId === payment.id ? null : payment.id)}
              >
                <div className={styles.paymentMain}>
                  <span className={styles.orderNumber}>#{payment.order.orderNumber}</span>
                  <span className={styles.customerName}>{payment.order.customerName}</span>
                </div>
                <div className={styles.paymentMeta}>
                  {getPaymentStatusBadge(payment.paymentStatus, payment.refundStatus)}
                  <span className={styles.paymentAmount}>{formatPrice(payment.amountCharged)}</span>
                  {expandedId === payment.id ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </div>
              </div>

              {expandedId === payment.id && (
                <div className={styles.paymentDetails}>
                  <div className={styles.detailRow}>
                    <span>Fecha de pago</span>
                    <span>{formatDate(payment.paidAt)}</span>
                  </div>
                  <div className={styles.detailRow}>
                    <span>Subtotal</span>
                    <span>{formatPrice(payment.subtotal)}</span>
                  </div>
                  <div className={styles.detailRow}>
                    <span>IVA</span>
                    <span>{formatPrice(payment.tax)}</span>
                  </div>
                  {parseFloat(payment.shippingCost) > 0 && (
                    <div className={styles.detailRow}>
                      <span>Envío</span>
                      <span>{formatPrice(payment.shippingCost)}</span>
                    </div>
                  )}
                  <div className={styles.detailDivider} />
                  <div className={styles.detailRow}>
                    <span>Comisión Stripe</span>
                    <span className={styles.feeAmount}>-{formatPrice(payment.stripeFee)}</span>
                  </div>
                  <div className={styles.detailRow}>
                    <span>Comisión plataforma</span>
                    <span className={styles.feeAmount}>-{formatPrice(payment.platformFee)}</span>
                  </div>
                  <div className={styles.detailDivider} />
                  <div className={`${styles.detailRow} ${styles.detailHighlight}`}>
                    <span>A recibir</span>
                    <span>{formatPrice(payment.amountToTransfer)}</span>
                  </div>
                  {payment.refundStatus !== 'COMPLETED' && (
                    <div className={styles.detailRow}>
                      <span>Estado de dispersión</span>
                      {getTransferStatusBadge(payment.transferStatus)}
                    </div>
                  )}
                  {payment.transferredAt && (
                    <div className={styles.detailRow}>
                      <span>Fecha de dispersión</span>
                      <span>{formatDate(payment.transferredAt)}</span>
                    </div>
                  )}
                  {payment.refundStatus && (
                    <>
                      <div className={styles.detailDivider} />
                      <div className={styles.detailRow}>
                        <span>Estado de reembolso</span>
                        {getRefundStatusBadge(payment.refundStatus)}
                      </div>
                      {payment.refundAmount && (
                        <div className={styles.detailRow}>
                          <span>Monto reembolsado</span>
                          <span className={styles.refundAmount}>{formatPrice(payment.refundAmount)}</span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Paginación */}
      {totalPages > 1 && (
        <div className={styles.pagination}>
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1 || loading}
            className={styles.paginationButton}
          >
            Anterior
          </button>
          <span className={styles.paginationInfo}>
            Página {page} de {totalPages}
          </span>
          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages || loading}
            className={styles.paginationButton}
          >
            Siguiente
          </button>
        </div>
      )}
    </div>
  );
};

export default PaymentsHistorySection;

