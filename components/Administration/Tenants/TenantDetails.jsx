'use client';

import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Building2,
  Users,
  Package,
  ShoppingCart,
  HardDrive,
  DollarSign,
  Calendar,
  CreditCard,
  Crown,
  Infinity,
  Globe,
  Mail,
  User,
  CheckCircle,
  XCircle,
  Clock,
  TrendingUp,
  FileText,
  Loader2,
  Ticket,
  Gift,
  Plus
} from 'lucide-react';
import Card from '../../UI/Card/Card';
import Button from '../../UI/Button/Button';
import KPIsSlide from '../../UI/KPIsSlide/KPIsSlide';
import Avatar from '../../UI/Avatar/Avatar';
import styles from './TenantDetails.module.css';

const TenantDetails = ({ tenant, onBack }) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState(null);
  const [tenantData, setTenantData] = useState(null);
  const [stampBalance, setStampBalance] = useState(null);
  const [loadingStamps, setLoadingStamps] = useState(false);
  const [showGrantModal, setShowGrantModal] = useState(false);
  const [grantQuantity, setGrantQuantity] = useState('');
  const [granting, setGranting] = useState(false);
  const [tickets, setTickets] = useState([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [ticketsError, setTicketsError] = useState(null);

  useEffect(() => {
    const loadData = async () => {
      if (!tenant) return;

      try {
        setLoading(true);
        setError(null);

        // Cargar datos del tenant y estadísticas en paralelo
        const [tenantResponse, statsResponse] = await Promise.all([
          fetch(`/api/tenants/${tenant.id}`),
          fetch(`/api/admin/tenants/${tenant.id}/stats`)
        ]);

        if (!tenantResponse.ok) {
          throw new Error('Error al cargar datos del tenant');
        }

        if (!statsResponse.ok) {
          throw new Error('Error al cargar estadísticas');
        }

        const tenantDataResult = await tenantResponse.json();
        const statsResult = await statsResponse.json();

        setTenantData(tenantDataResult.tenant);
        setStats(statsResult.stats);

        // Cargar balance de timbres y tickets
        loadStampBalance(tenant.id);
        loadTickets(tenant.id);
      } catch (err) {
        console.error('Error loading tenant details:', err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [tenant]);

  const loadStampBalance = async (tenantId) => {
    if (!tenantId) {
      console.warn('loadStampBalance called without tenantId');
      return;
    }

    try {
      setLoadingStamps(true);
      setError(null);

      const response = await fetch(`/api/admin/tenants/${tenantId}/stamps/balance`);

      if (!response.ok) {
        let errorData;
        try {
          errorData = await response.json();
        } catch {
          errorData = { error: `Error ${response.status}: ${response.statusText}` };
        }

        console.error('Error loading stamp balance:', {
          status: response.status,
          statusText: response.statusText,
          error: errorData
        });

        setStampBalance(null);
        // No establecer error global aquí, solo para timbres
        return;
      }

      const data = await response.json();
      setStampBalance(data);
    } catch (err) {
      console.error('Error loading stamp balance:', err);
      setStampBalance(null);
    } finally {
      setLoadingStamps(false);
    }
  };

  const loadTickets = async (tenantId) => {
    if (!tenantId) {
      console.warn('loadTickets called without tenantId');
      return;
    }

    try {
      setLoadingTickets(true);
      setTicketsError(null);

      const response = await fetch(`/api/admin/tenants/${tenantId}/tickets`);

      if (!response.ok) {
        let errorData;
        try {
          errorData = await response.json();
        } catch {
          errorData = { error: `Error ${response.status}: ${response.statusText}` };
        }

        console.error('Error loading tickets:', {
          status: response.status,
          statusText: response.statusText,
          error: errorData
        });

        setTicketsError(errorData.error || 'Error al cargar tickets');
        setTickets([]);
        return;
      }

      const data = await response.json();
      setTickets(data.tickets || []);
    } catch (err) {
      console.error('Error loading tickets:', err);
      setTicketsError(err.message || 'Error al cargar tickets');
      setTickets([]);
    } finally {
      setLoadingTickets(false);
    }
  };

  const handleGrantStamps = async () => {
    if (!grantQuantity || isNaN(parseInt(grantQuantity)) || parseInt(grantQuantity) <= 0) {
      alert('Por favor ingresa una cantidad válida mayor a 0');
      return;
    }

    try {
      setGranting(true);
      const response = await fetch(`/api/admin/tenants/${tenant.id}/stamps/grant`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          quantity: parseInt(grantQuantity)
        })
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Error al otorgar timbres');
      }

      const data = await response.json();
      alert(data.message || 'Timbres otorgados exitosamente');
      setShowGrantModal(false);
      setGrantQuantity('');
      // Recargar balance
      loadStampBalance(tenant.id);
    } catch (err) {
      console.error('Error granting stamps:', err);
      alert(err.message || 'Error al otorgar timbres');
    } finally {
      setGranting(false);
    }
  };

  // Funciones de formato
  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('es-MX', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatCurrency = (amount) => {
    if (amount === null || amount === undefined) return '$0.00';
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format(Number(amount));
  };

  const formatBytes = (bytes) => {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
  };

  const getStatusBadge = (status) => {
    const isActive = status === 'ACTIVE';
    return (
      <span className={`${styles.statusBadge} ${isActive ? styles.active : styles.inactive}`}>
        {isActive ? 'Activo' : 'Inactivo'}
      </span>
    );
  };

  const getSubscriptionStatusBadge = (status) => {
    const statusMap = {
      ACTIVE: { label: 'Activa', class: styles.active },
      PAST_DUE: { label: 'Vencida', class: styles.warning },
      CANCELED: { label: 'Cancelada', class: styles.inactive }
    };
    const statusInfo = statusMap[status] || { label: status, class: styles.inactive };
    return (
      <span className={`${styles.statusBadge} ${statusInfo.class}`}>
        {statusInfo.label}
      </span>
    );
  };

  const getSaleStatusBadge = (status) => {
    const statusMap = {
      DRAFT: { label: 'Borrador', class: styles.info },
      OPEN: { label: 'Abierta', class: styles.active },
      CLOSED: { label: 'Cerrada', class: styles.success },
      CANCELED: { label: 'Cancelada', class: styles.inactive },
      RETURNED: { label: 'Devuelta', class: styles.warning }
    };
    const statusInfo = statusMap[status] || { label: status, class: styles.inactive };
    return (
      <span className={`${styles.statusBadge} ${statusInfo.class}`}>
        {statusInfo.label}
      </span>
    );
  };

  const getPaymentStatusBadge = (status) => {
    const statusMap = {
      SUCCEEDED: { label: 'Exitoso', class: styles.success },
      FAILED: { label: 'Fallido', class: styles.inactive },
      PENDING: { label: 'Pendiente', class: styles.warning },
      REFUNDED: { label: 'Reembolsado', class: styles.info }
    };
    const statusInfo = statusMap[status] || { label: status, class: styles.inactive };
    return (
      <span className={`${styles.statusBadge} ${statusInfo.class}`}>
        {statusInfo.label}
      </span>
    );
  };

  if (loading) {
    return (
      <div className={styles.container}>
        <div className={styles.loadingContainer}>
          <Loader2 className={styles.loader} size={48} />
          <p>Cargando detalles del tenant...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.container}>
        <div className={styles.errorContainer}>
          <XCircle size={48} className={styles.errorIcon} />
          <h3>Error al cargar datos</h3>
          <p>{error}</p>
          <Button onClick={onBack} variant="primary">
            <ArrowLeft size={16} />
            Volver
          </Button>
        </div>
      </div>
    );
  }

  if (!tenantData || !stats) {
    return (
      <div className={styles.container}>
        <div className={styles.errorContainer}>
          <p>No se encontraron datos del tenant</p>
          <Button onClick={onBack} variant="primary">
            <ArrowLeft size={16} />
            Volver
          </Button>
        </div>
      </div>
    );
  }

  const activeSubscription = stats.activeSubscription || tenantData.subscriptions?.[0];
  const hasUnlimited = tenantData.hasUnlimitedAccess;

  // Preparar KPIs
  const kpis = [
    {
      label: 'Usuarios',
      value: stats.userCount || 0,
      icon: <Users size={28} />,
      color: 'primary',
      subtitle: 'Total de usuarios'
    },
    {
      label: 'Productos',
      value: stats.productCount || 0,
      icon: <Package size={28} />,
      color: 'info',
      subtitle: 'Productos registrados'
    },
    {
      label: 'Ventas',
      value: stats.saleCount || 0,
      icon: <ShoppingCart size={28} />,
      color: 'success',
      subtitle: 'Total de ventas'
    },
    {
      label: 'Espacio',
      value: formatBytes(stats.storageUsed || 0),
      icon: <HardDrive size={28} />,
      color: 'warning',
      subtitle: 'Almacenamiento usado'
    }
  ];

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <button onClick={onBack} className={styles.backButton}>
          <ArrowLeft size={20} />
          Volver
        </button>
        <div className={styles.headerContent}>
          <div className={styles.headerTitle}>
            {tenantData.branding?.logoUrl ? (
              <img
                src={tenantData.branding.logoUrl}
                alt={`Logo de ${tenantData.name}`}
                className={styles.headerLogo}
              />
            ) : (
              <Building2 size={32} className={styles.headerIcon} />
            )}
            <div>
              <h1 className={styles.title}>{tenantData.name}</h1>
              <div className={styles.headerMeta}>
                {getStatusBadge(tenantData.status)}
                {tenantData.onlineCatalog?.subdomain && (
                  <span className={styles.subdomain}>
                    <Globe size={14} />
                    {tenantData.onlineCatalog.subdomain}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Información Básica */}
      <Card title="Información Básica" className={styles.section}>
        <div className={styles.infoGrid}>
          <div className={styles.infoItem}>
            <div className={styles.infoLabel}>
              <User size={16} />
              Propietario
            </div>
            <div className={styles.infoValue}>
              {tenantData.owner ? (
                <>
                  <div>{tenantData.owner.displayName}</div>
                  <div className={styles.infoSubvalue}>
                    <Mail size={12} />
                    {tenantData.owner.email}
                  </div>
                </>
              ) : (
                'Sin propietario'
              )}
            </div>
          </div>
          <div className={styles.infoItem}>
            <div className={styles.infoLabel}>
              <Calendar size={16} />
              Fecha de Creación
            </div>
            <div className={styles.infoValue}>
              {formatDate(tenantData.createdAt)}
            </div>
          </div>
          <div className={styles.infoItem}>
            <div className={styles.infoLabel}>
              <Clock size={16} />
              Última Actualización
            </div>
            <div className={styles.infoValue}>
              {formatDate(tenantData.updatedAt)}
            </div>
          </div>
          <div className={styles.infoItem}>
            <div className={styles.infoLabel}>
              <Building2 size={16} />
              Sucursales
            </div>
            <div className={styles.infoValue}>
              {stats.branchesCount || 0} sucursales
            </div>
          </div>
          <div className={styles.infoItem}>
            <div className={styles.infoLabel}>
              <Users size={16} />
              Clientes
            </div>
            <div className={styles.infoValue}>
              {stats.customersCount || 0} clientes
            </div>
          </div>
        </div>
      </Card>

      {/* Timbres */}
      <Card title="Timbres" className={styles.section}>
        {loadingStamps ? (
          <div className={styles.loadingContainer}>
            <Loader2 className={styles.loader} size={24} />
            <p>Cargando balance de timbres...</p>
          </div>
        ) : stampBalance && !loadingStamps ? (
          <div className={styles.stampSection}>
            <div className={styles.stampBalance}>
              <div className={styles.stampBalanceHeader}>
                <Ticket size={20} className={styles.stampIcon} />
                <div>
                  <h3 className={styles.stampTitle}>Balance de Timbres</h3>
                  <p className={styles.stampSubtitle}>Timbres disponibles para facturación</p>
                </div>
              </div>
              <div className={styles.stampTotal}>
                <div className={styles.stampTotalNumber}>
                  {stampBalance.total?.toLocaleString() || 0}
                </div>
                <div className={styles.stampTotalLabel}>Timbres disponibles</div>
              </div>
              <div className={styles.stampBreakdown}>
                <div className={styles.stampBreakdownItem}>
                  <div className={styles.stampBreakdownLabel}>
                    <TrendingUp size={14} />
                    Del plan
                  </div>
                  <div className={styles.stampBreakdownValue}>
                    {stampBalance.fromPlan?.toLocaleString() || 0}
                  </div>
                </div>
                <div className={styles.stampBreakdownItem}>
                  <div className={styles.stampBreakdownLabel}>
                    <ShoppingCart size={14} />
                    Comprados
                  </div>
                  <div className={styles.stampBreakdownValue}>
                    {stampBalance.fromPurchased?.toLocaleString() || 0}
                  </div>
                </div>
              </div>
            </div>
            <div className={styles.stampActions}>
              <button
                className={styles.grantButton}
                onClick={() => setShowGrantModal(true)}
              >
                <Gift size={16} />
                Otorgar Timbres Manualmente
              </button>
            </div>
          </div>
        ) : !loadingStamps ? (
          <div className={styles.emptyState}>
            <Ticket size={24} />
            <p>No se pudo cargar el balance de timbres</p>
            <p className={styles.emptyStateSubtext}>
              Verifica que tengas permisos de administrador
            </p>
          </div>
        ) : null}
      </Card>

      {/* Modal para otorgar timbres */}
      {showGrantModal && (
        <div className={styles.modalOverlay} onClick={() => !granting && setShowGrantModal(false)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>
                <Gift size={24} />
                Otorgar Timbres Manualmente
              </h2>
              <button
                className={styles.modalClose}
                onClick={() => !granting && setShowGrantModal(false)}
                disabled={granting}
              >
                <XCircle size={20} />
              </button>
            </div>
            <div className={styles.modalContent}>
              <div className={styles.modalFormGroup}>
                <label htmlFor="grantQuantity">Cantidad de timbres</label>
                <input
                  id="grantQuantity"
                  type="number"
                  min="1"
                  max="100000"
                  value={grantQuantity}
                  onChange={(e) => setGrantQuantity(e.target.value)}
                  placeholder="Ej: 100"
                  disabled={granting}
                  className={styles.modalInput}
                />
                <p className={styles.modalHelp}>
                  Los timbres otorgados manualmente se comportarán como timbres comprados y estarán disponibles inmediatamente.
                </p>
              </div>
            </div>
            <div className={styles.modalFooter}>
              <button
                className={styles.modalButtonSecondary}
                onClick={() => setShowGrantModal(false)}
                disabled={granting}
              >
                Cancelar
              </button>
              <button
                className={styles.modalButtonPrimary}
                onClick={handleGrantStamps}
                disabled={granting || !grantQuantity || parseInt(grantQuantity) <= 0}
              >
                {granting ? (
                  <>
                    <Loader2 size={16} className={styles.spinner} />
                    Otorgando...
                  </>
                ) : (
                  <>
                    <Plus size={16} />
                    Otorgar Timbres
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Plan Activo */}
      <Card title="Plan Activo" className={styles.section}>
        {hasUnlimited ? (
          <div className={styles.planCard}>
            <div className={styles.planHeader}>
              <Infinity size={24} className={styles.planIcon} />
              <div>
                <h3 className={styles.planName}>Acceso Ilimitado</h3>
                <p className={styles.planDescription}>Tenant con acceso sin restricciones</p>
              </div>
            </div>
          </div>
        ) : activeSubscription ? (
          <div className={styles.planCard}>
            <div className={styles.planHeader}>
              {activeSubscription.isLifetime ? (
                <Crown size={24} className={styles.planIcon} />
              ) : (
                <Package size={24} className={styles.planIcon} />
              )}
              <div>
                <h3 className={styles.planName}>
                  {activeSubscription.plan?.name || 'Plan sin nombre'}
                  {activeSubscription.isLifetime && (
                    <span className={styles.lifetimeBadge}>
                      <Crown size={14} />
                      Vitalicio
                    </span>
                  )}
                </h3>
                <p className={styles.planDescription}>
                  {activeSubscription.plan?.code || 'N/A'} • {formatCurrency(activeSubscription.plan?.price || 0)} / {activeSubscription.plan?.billingCycle === 'MONTHLY' ? 'mes' : 'año'}
                </p>
              </div>
            </div>
            <div className={styles.planDetails}>
              <div className={styles.planDetailItem}>
                <span className={styles.planDetailLabel}>Estado:</span>
                {getSubscriptionStatusBadge(activeSubscription.status)}
              </div>
              <div className={styles.planDetailItem}>
                <span className={styles.planDetailLabel}>Inicio:</span>
                <span>{formatDate(activeSubscription.startDate)}</span>
              </div>
              <div className={styles.planDetailItem}>
                <span className={styles.planDetailLabel}>Fin:</span>
                <span>{formatDate(activeSubscription.endDate)}</span>
              </div>
              {activeSubscription.paymentMethodLast4 && (
                <div className={styles.planDetailItem}>
                  <span className={styles.planDetailLabel}>Método de pago:</span>
                  <span>
                    <CreditCard size={14} />
                    •••• {activeSubscription.paymentMethodLast4}
                  </span>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className={styles.noPlan}>
            <FileText size={24} />
            <p>No hay plan activo</p>
            <span className={styles.trialBadge}>Periodo de prueba</span>
          </div>
        )}
      </Card>

      {/* Estadísticas */}
      <Card title="Estadísticas" className={styles.section}>
        <KPIsSlide kpis={kpis} size="md" loading={loading} />
        {stats.salesTotal > 0 && (
          <div className={styles.totalSales}>
            <TrendingUp size={20} />
            <div>
              <span className={styles.totalSalesLabel}>Total de Ventas:</span>
              <span className={styles.totalSalesValue}>{formatCurrency(stats.salesTotal)}</span>
            </div>
          </div>
        )}
      </Card>

      {/* Pagos Recurrentes */}
      <Card title="Historial de Suscripciones" className={styles.section}>
        {stats.subscriptions && stats.subscriptions.length > 0 ? (
          <div className={styles.tableContainer}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Plan</th>
                  <th>Estado</th>
                  <th>Inicio</th>
                  <th>Fin</th>
                  <th>Precio</th>
                  <th>Método de Pago</th>
                </tr>
              </thead>
              <tbody>
                {stats.subscriptions.map((subscription) => (
                  <tr key={subscription.id}>
                    <td>
                      <div className={styles.planCell}>
                        {subscription.isLifetime ? (
                          <Crown size={16} />
                        ) : (
                          <Package size={16} />
                        )}
                        <span>{subscription.plan?.name || 'N/A'}</span>
                      </div>
                    </td>
                    <td>{getSubscriptionStatusBadge(subscription.status)}</td>
                    <td>{formatDate(subscription.startDate)}</td>
                    <td>{formatDate(subscription.endDate)}</td>
                    <td>{formatCurrency(subscription.plan?.price || 0)}</td>
                    <td>
                      {subscription.paymentMethodLast4 ? (
                        <span>
                          <CreditCard size={12} />
                          •••• {subscription.paymentMethodLast4}
                        </span>
                      ) : (
                        <span className={styles.noPaymentMethod}>N/A</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className={styles.emptyState}>
            <FileText size={24} />
            <p>No hay historial de suscripciones</p>
          </div>
        )}
      </Card>

      {/* Pagos Recurrentes */}
      <Card title="Pagos Recurrentes" className={styles.section}>
        {stats.subscriptionPayments && stats.subscriptionPayments.length > 0 ? (
          <>
            {stats.paymentsTotal > 0 && (
              <div className={styles.totalSales} style={{ marginBottom: 'var(--md-spacing-md)' }}>
                <DollarSign size={20} />
                <div>
                  <span className={styles.totalSalesLabel}>Total Pagado:</span>
                  <span className={styles.totalSalesValue}>{formatCurrency(stats.paymentsTotal)}</span>
                </div>
              </div>
            )}
            <div className={styles.tableContainer}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Fecha de Pago</th>
                    <th>Plan</th>
                    <th>Monto</th>
                    <th>Periodo</th>
                    <th>Estado</th>
                    <th>Método de Pago</th>
                    <th>Factura</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.subscriptionPayments.map((payment) => (
                    <tr key={payment.id}>
                      <td>{formatDate(payment.paidAt || payment.createdAt)}</td>
                      <td>
                        <div className={styles.planCell}>
                          <Package size={16} />
                          <span>{payment.subscription?.plan?.name || 'N/A'}</span>
                        </div>
                      </td>
                      <td className={styles.amountCell}>{formatCurrency(payment.amount)}</td>
                      <td>
                        <div className={styles.periodCell}>
                          <div>{formatDate(payment.periodStart)}</div>
                          <div className={styles.periodSeparator}>→</div>
                          <div>{formatDate(payment.periodEnd)}</div>
                        </div>
                      </td>
                      <td>{getPaymentStatusBadge(payment.status)}</td>
                      <td>
                        {payment.paymentMethodLast4 ? (
                          <span>
                            <CreditCard size={12} />
                            •••• {payment.paymentMethodLast4}
                          </span>
                        ) : (
                          <span className={styles.noPaymentMethod}>N/A</span>
                        )}
                      </td>
                      <td>
                        {payment.stripeInvoiceId ? (
                          <a
                            href={`https://dashboard.stripe.com/invoices/${payment.stripeInvoiceId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={styles.invoiceLink}
                          >
                            Ver factura
                          </a>
                        ) : (
                          <span className={styles.noPaymentMethod}>N/A</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className={styles.emptyState}>
            <CreditCard size={24} />
            <p>No hay pagos recurrentes registrados</p>
            <span className={styles.emptyStateSubtext}>
              Los pagos se registrarán automáticamente cuando se procesen las renovaciones
            </span>
          </div>
        )}
      </Card>

      {/* Productos Recientes */}
      <Card title="Productos Recientes" className={styles.section}>
        {stats.recentProducts && stats.recentProducts.length > 0 ? (
          <div className={styles.tableContainer}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Nombre</th>
                  <th>Estado</th>
                  <th>Fecha de Creación</th>
                </tr>
              </thead>
              <tbody>
                {stats.recentProducts.map((product) => (
                  <tr key={product.id}>
                    <td>
                      <code className={styles.skuCode}>{product.sku}</code>
                    </td>
                    <td>
                      <div className={styles.productCell}>
                        {product.imageUrl && (
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            className={styles.productImage}
                          />
                        )}
                        <span>{product.name}</span>
                      </div>
                    </td>
                    <td>
                      {product.isActive ? (
                        <span className={`${styles.statusBadge} ${styles.active}`}>
                          Activo
                        </span>
                      ) : (
                        <span className={`${styles.statusBadge} ${styles.inactive}`}>
                          Inactivo
                        </span>
                      )}
                    </td>
                    <td>{formatDate(product.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className={styles.emptyState}>
            <Package size={24} />
            <p>No hay productos registrados</p>
          </div>
        )}
      </Card>

      {/* Ventas Recientes */}
      <Card title="Ventas Recientes" className={styles.section}>
        {stats.recentSales && stats.recentSales.length > 0 ? (
          <div className={styles.tableContainer}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Cliente</th>
                  <th>Sucursal</th>
                  <th>Total</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {stats.recentSales.map((sale) => (
                  <tr key={sale.id}>
                    <td>{formatDate(sale.createdAt)}</td>
                    <td>{sale.customer?.name || 'Cliente general'}</td>
                    <td>{sale.branch?.name || 'N/A'}</td>
                    <td className={styles.amountCell}>{formatCurrency(sale.total)}</td>
                    <td>{getSaleStatusBadge(sale.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className={styles.emptyState}>
            <ShoppingCart size={24} />
            <p>No hay ventas registradas</p>
          </div>
        )}
      </Card>

      {/* Tickets de Soporte */}
      <Card title="Tickets de Soporte" className={styles.section}>
        {loadingTickets ? (
          <div className={styles.loadingContainer}>
            <Loader2 className={styles.loader} size={24} />
            <p>Cargando tickets de soporte...</p>
          </div>
        ) : ticketsError ? (
          <div className={styles.errorContainer}>
            <XCircle size={24} className={styles.errorIcon} />
            <p>{ticketsError}</p>
          </div>
        ) : tickets && tickets.length > 0 ? (
          <div className={styles.tableContainer}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Usuario</th>
                  <th>Módulo</th>
                  <th>Asunto</th>
                  <th>Prioridad</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((ticket) => (
                  <tr key={ticket.id}>
                    <td>{formatDate(ticket.createdAt)}</td>
                    <td>
                      {ticket.user ? (
                        <div className={styles.userCell}>
                          <div>{ticket.user.displayName || ticket.user.email}</div>
                          <div className={styles.userEmail}>{ticket.user.email}</div>
                        </div>
                      ) : (
                        'Usuario anónimo'
                      )}
                    </td>
                    <td>
                      <div className={styles.moduleCell}>
                        <span>{ticket.module}</span>
                        {ticket.screen && (
                          <span className={styles.moduleSubtext}>{ticket.screen}</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className={styles.subjectCell}>
                        <span className={styles.subjectText}>{ticket.subject}</span>
                        {ticket.imageUrl && (
                          <span className={styles.hasImageBadge} title="Tiene imagen adjunta">
                            📷
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      {ticket.priority === 'URGENT' && (
                        <span className={`${styles.statusBadge} ${styles.urgent}`}>
                          Urgente
                        </span>
                      )}
                      {ticket.priority === 'HIGH' && (
                        <span className={`${styles.statusBadge} ${styles.high}`}>
                          Alta
                        </span>
                      )}
                      {ticket.priority === 'MEDIUM' && (
                        <span className={`${styles.statusBadge} ${styles.medium}`}>
                          Media
                        </span>
                      )}
                      {ticket.priority === 'LOW' && (
                        <span className={`${styles.statusBadge} ${styles.low}`}>
                          Baja
                        </span>
                      )}
                    </td>
                    <td>
                      {ticket.status === 'OPEN' && (
                        <span className={`${styles.statusBadge} ${styles.warning}`}>
                          Abierto
                        </span>
                      )}
                      {ticket.status === 'IN_PROGRESS' && (
                        <span className={`${styles.statusBadge} ${styles.info}`}>
                          En Progreso
                        </span>
                      )}
                      {ticket.status === 'RESOLVED' && (
                        <span className={`${styles.statusBadge} ${styles.success}`}>
                          Resuelto
                        </span>
                      )}
                      {ticket.status === 'CLOSED' && (
                        <span className={`${styles.statusBadge} ${styles.inactive}`}>
                          Cerrado
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className={styles.emptyState}>
            <Ticket size={24} />
            <p>No hay tickets de soporte registrados</p>
          </div>
        )}
      </Card>
    </div>
  );
};

export default TenantDetails;

