'use client';

import React, { useState, useEffect } from 'react';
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
  Edit,
  Trash2,
  ShoppingCart,
  FileText,
  TrendingUp,
  ShoppingBag,
  Globe,
  AlertCircle,
  CheckCircle,
  XCircle,
  Activity,
  Home,
  Building,
  CreditCard,
  Ban,
  Receipt,
  Briefcase,
  Hash,
  CreditCard as CreditCardIcon,
  AlertTriangle,
  ExternalLink,
  RotateCcw,
  Search,
  Eye
} from 'lucide-react';
import Avatar from '../../UI/Avatar/Avatar';
import Card from '../../UI/Card/Card';
import Button from '../../UI/Button/Button';
import PermissionGate from '../../UI/PermissionGate/PermissionGate';
import ConfirmDialog from '../../UI/ConfirmDialog/ConfirmDialog';
import { usePermissions } from '../../../hooks/usePermissions';
import { useGlobalToast } from '../../../contexts/ToastContext';
import { useCustomers } from '../../../hooks/useCustomers';
import { useNavigationContext } from '../../MenuLayout/context/NavigationContext';
import styles from './CustomerDetails.module.css';

const CustomerDetails = ({ customerId: propCustomerId, onBack }) => {
  const navigation = useNavigationContext();
  const { hasPermission } = usePermissions();
  
  // Obtener customerId desde props o desde navegación
  const screenProps = navigation.getCurrentScreenProps();
  const customerIdFromNav = screenProps?.customerId;
  const customerId = propCustomerId || customerIdFromNav;
  const { showError, showSuccess, showWarning } = useGlobalToast();
  const { deleteCustomer, reactivateCustomer } = useCustomers({ autoFetch: false });
  const [loading, setLoading] = useState(true);
  const [customerData, setCustomerData] = useState(null);
  const [error, setError] = useState(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showReactivateDialog, setShowReactivateDialog] = useState(false);
  const [showBlockDialog, setShowBlockDialog] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeTab, setActiveTab] = useState('overview'); // overview, sales, invoices, orders, credit, addresses, history

  useEffect(() => {
    if (customerId) {
      fetchCustomerDetails();
    }
  }, [customerId]);

  const fetchCustomerDetails = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`/api/customers/${customerId}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al cargar detalles del cliente');
      }

      setCustomerData(data);
    } catch (err) {
      console.error('Error fetching customer details:', err);
      setError(err.message);
      showError('Error', 'No se pudieron cargar los detalles del cliente');
    } finally {
      setLoading(false);
    }
  };

  const handleBackToList = () => {
    if (onBack) {
      onBack();
    } else {
      // Usar navegación del contexto si no hay callback
      const pilaActual = navigation.obtenerPilaActual();
      if (pilaActual.length > 1) {
        navigation.navegarAPantalla(pilaActual.length - 2);
      } else {
        navigation.navegarAPantallaPorId('clients-main');
      }
    }
  };

  const handleEdit = () => {
    if (customerData?.customer?.auth) {
      showError(
        'Cliente del Catálogo',
        'Este cliente pertenece al catálogo en línea y no puede ser editado desde el panel POS. Los datos son gestionados por el usuario a través de su cuenta en el catálogo.'
      );
      return;
    }

    // Navegar a edición usando el sistema de navegación
    const event = new CustomEvent('navigateToOption', {
      detail: {
        optionId: 'clients',
        screenId: 'clients-main',
        props: { editCustomerId: customerId }
      }
    });
    window.dispatchEvent(event);
  };

  const handleDelete = async () => {
    if (!hasPermission('CUSTOMERS_DELETE')) {
      showError('Sin permisos', 'No tienes permiso para eliminar clientes.');
      return;
    }

    try {
      setIsProcessing(true);
      await deleteCustomer(customerId);
      showSuccess('Cliente eliminado', 'El cliente ha sido eliminado correctamente');
      handleBackToList();
    } catch (err) {
      console.error('Error deleting customer:', err);
      showError('Error', 'No se pudo eliminar el cliente');
    } finally {
      setIsProcessing(false);
      setShowDeleteDialog(false);
    }
  };

  const handleReactivate = async () => {
    if (!hasPermission('CUSTOMERS_EDIT')) {
      showError('Sin permisos', 'No tienes permiso para reactivar clientes.');
      return;
    }

    try {
      setIsProcessing(true);
      await reactivateCustomer(customerId);
      showSuccess('Cliente reactivado', 'La cuenta del cliente ha sido reactivada exitosamente. El cliente podrá volver a acceder al catálogo.');
      // Refrescar los datos del cliente
      await fetchCustomerDetails();
    } catch (err) {
      console.error('Error reactivating customer:', err);
      showError('Error', err.message || 'No se pudo reactivar el cliente');
    } finally {
      setIsProcessing(false);
      setShowReactivateDialog(false);
    }
  };

  const handleBlockAccess = async () => {
    if (!hasPermission('CUSTOMERS_EDIT')) {
      showError('Sin permisos', 'No tienes permiso para bloquear acceso.');
      return;
    }

    try {
      setIsProcessing(true);
      const response = await fetch(`/api/catalog/customer/auth/${customerId}/block`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al bloquear acceso');
      }

      showSuccess('Acceso bloqueado', 'El acceso del cliente al catálogo ha sido bloqueado');
      await fetchCustomerDetails();
    } catch (err) {
      console.error('Error blocking access:', err);
      showError('Error', 'No se pudo bloquear el acceso');
    } finally {
      setIsProcessing(false);
      setShowBlockDialog(false);
    }
  };

  const handleUnblockAccess = async () => {
    if (!hasPermission('CUSTOMERS_EDIT')) {
      showError('Sin permisos', 'No tienes permiso para desbloquear acceso.');
      return;
    }

    try {
      setIsProcessing(true);
      const response = await fetch(`/api/catalog/customer/auth/${customerId}/unblock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al desbloquear acceso');
      }

      showSuccess('Acceso desbloqueado', 'El acceso del cliente al catálogo ha sido restaurado');
      await fetchCustomerDetails();
    } catch (err) {
      console.error('Error unblocking access:', err);
      showError('Error', 'No se pudo desbloquear el acceso');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleNewSale = () => {
    // Navegar al POS con cliente preseleccionado
    const event = new CustomEvent('navigateToOption', {
      detail: {
        optionId: 'pos',
        screenId: 'pos-main',
        props: { customerId: customerId }
      }
    });
    window.dispatchEvent(event);

    // También disparar evento para que el POS seleccione el cliente
    setTimeout(() => {
      const posEvent = new CustomEvent('posSelectCustomer', {
        detail: { customerId: customerId }
      });
      window.dispatchEvent(posEvent);
    }, 100);
  };

  const handleNewOrder = () => {
    // Navegar a crear pedido
    const event = new CustomEvent('navigateToOption', {
      detail: {
        optionId: 'movements',
        screenId: 'orders',
        props: { createOrderWithCustomerId: customerId }
      }
    });
    window.dispatchEvent(event);
  };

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

  const formatCurrency = (amount) => {
    if (amount === null || amount === undefined) return '$0.00';
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format(amount);
  };

  const getStatusLabel = (status) => {
    const labels = {
      'PENDING': 'Pendiente',
      'CONFIRMED': 'Confirmado',
      'PREPARING': 'Preparando',
      'READY': 'Listo',
      'DELIVERED': 'Entregado',
      'CANCELLED': 'Cancelado',
      'ACTIVE': 'Activa',
      'CANCELLED': 'Cancelada',
      'PENDING_CANCEL': 'Pendiente Cancelación',
      'PENDING_STAMP': 'Pendiente Timbrar'
    };
    return labels[status] || status;
  };

  const getStatusColor = (status) => {
    const colors = {
      'PENDING': 'warning',
      'CONFIRMED': 'info',
      'PREPARING': 'blue',
      'READY': 'success',
      'DELIVERED': 'success',
      'CANCELLED': 'error',
      'ACTIVE': 'success',
      'PENDING_CANCEL': 'warning',
      'PENDING_STAMP': 'warning'
    };
    return colors[status] || 'gray';
  };

  const getTransactionTypeLabel = (type) => {
    const labels = {
      'CHARGE': 'Cargo',
      'PAYMENT': 'Pago',
      'ADJUSTMENT': 'Ajuste',
      'REFUND': 'Reembolso'
    };
    return labels[type] || type;
  };

  const getTransactionTypeColor = (type) => {
    const colors = {
      'CHARGE': 'error',
      'PAYMENT': 'success',
      'ADJUSTMENT': 'info',
      'REFUND': 'warning'
    };
    return colors[type] || 'gray';
  };

  const getActivityTypeClass = (type) => {
    const classes = {
      'CUSTOMER_CREATED': 'marker-info',
      'CATALOG_REGISTERED': 'marker-success',
      'CATALOG_LOGIN': 'marker-info',
      'ADDRESS_ADDED': 'marker-info',
      'SALE_CREATED': 'marker-success',
      'ORDER_CREATED': 'marker-warning',
      'INVOICE_CREATED': 'marker-primary',
      'CREDIT_TRANSACTION': 'marker-info',
      'PRODUCT_VIEWED': 'marker-info',
      'PRODUCT_ADDED_TO_CART': 'marker-success',
      'PRODUCT_REMOVED_FROM_CART': 'marker-warning',
      'SEARCH_PERFORMED': 'marker-info',
    };
    return classes[type] || 'marker-info';
  };

  const getActivityIcon = (type) => {
    const icons = {
      'CUSTOMER_CREATED': <User size={16} />,
      'CATALOG_REGISTERED': <Globe size={16} />,
      'CATALOG_LOGIN': <Globe size={16} />,
      'ADDRESS_ADDED': <MapPin size={16} />,
      'SALE_CREATED': <ShoppingCart size={16} />,
      'ORDER_CREATED': <Package size={16} />,
      'INVOICE_CREATED': <Receipt size={16} />,
      'CREDIT_TRANSACTION': <CreditCardIcon size={16} />,
      'PRODUCT_VIEWED': <Eye size={16} />,
      'PRODUCT_ADDED_TO_CART': <ShoppingCart size={16} />,
      'PRODUCT_REMOVED_FROM_CART': <Trash2 size={16} />,
      'SEARCH_PERFORMED': <Search size={16} />,
    };
    return icons[type] || <Activity size={16} />;
  };

  if (loading) {
    return (
      <div className={styles.container}>
        {/* Header Skeleton */}
        <div className={styles.skeletonHeader}>
          <div className={styles.skeletonBackButton}></div>
          <div className={styles.skeletonHeaderActions}>
            <div className={styles.skeletonActionButton}></div>
            <div className={styles.skeletonActionButton}></div>
            <div className={styles.skeletonActionButton}></div>
          </div>
        </div>

        {/* Customer Header Card Skeleton */}
        <div className={styles.skeletonCard}>
          <div className={styles.skeletonCardContent}>
            <div className={styles.skeletonCustomerHeader}>
              <div className={styles.skeletonAvatar}></div>
              <div className={styles.skeletonCustomerInfo}>
                <div className={styles.skeletonCustomerNameRow}>
                  <div className={styles.skeletonCustomerName}></div>
                  <div className={styles.skeletonBadge}></div>
                  <div className={styles.skeletonBadge}></div>
                </div>
                <div className={styles.skeletonCustomerMeta}>
                  <div className={styles.skeletonMetaItem}></div>
                  <div className={styles.skeletonMetaItem}></div>
                  <div className={styles.skeletonMetaItem}></div>
                </div>
              </div>
              <div className={styles.skeletonCustomerActions}>
                <div className={styles.skeletonActionButton}></div>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs Skeleton */}
        <div className={styles.skeletonTabs}>
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className={styles.skeletonTab}></div>
          ))}
        </div>

        {/* Tab Content Skeleton */}
        <div className={styles.skeletonTabContent}>
          {/* Metrics Grid Skeleton */}
          <div className={styles.skeletonMetricsGrid}>
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className={styles.skeletonCard}>
                <div className={styles.skeletonCardContent}>
                  <div className={styles.skeletonMetric}>
                    <div className={styles.skeletonMetricIcon}></div>
                    <div className={styles.skeletonMetricContent}>
                      <div className={styles.skeletonMetricLabel}></div>
                      <div className={styles.skeletonMetricValue}></div>
                      <div className={styles.skeletonMetricSubtext}></div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Credit Status Card Skeleton */}
          <div className={styles.skeletonCard}>
            <div className={styles.skeletonCardContent}>
              <div className={styles.skeletonSectionHeader}>
                <div className={styles.skeletonSectionTitle}></div>
                <div className={styles.skeletonBadge}></div>
              </div>
              <div className={styles.skeletonCreditInfoGrid}>
                <div className={styles.skeletonCreditInfoItem}>
                  <div className={styles.skeletonCreditLabel}></div>
                  <div className={styles.skeletonCreditValue}></div>
                </div>
                <div className={styles.skeletonCreditInfoItem}>
                  <div className={styles.skeletonCreditLabel}></div>
                  <div className={styles.skeletonCreditValue}></div>
                </div>
                <div className={styles.skeletonCreditInfoItem}>
                  <div className={styles.skeletonCreditLabel}></div>
                  <div className={styles.skeletonCreditValue}></div>
                </div>
              </div>
            </div>
          </div>

          {/* History Section Skeleton */}
          <div className={styles.skeletonCard}>
            <div className={styles.skeletonCardContent}>
              <div className={styles.skeletonSectionTitle}></div>
              <div className={styles.skeletonTimelineContainer}>
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className={styles.skeletonTimelineItem}>
                    <div className={styles.skeletonTimelineMarker}>
                      <div className={styles.skeletonMarker}></div>
                      {i < 5 && <div className={styles.skeletonTimelineLine}></div>}
                    </div>
                    <div className={styles.skeletonTimelineContent}>
                      <div className={styles.skeletonTimelineHeader}>
                        <div className={styles.skeletonTimelineStatus}></div>
                        <div className={styles.skeletonTimelineDate}></div>
                      </div>
                      <div className={styles.skeletonTimelineUser}></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Information Sections Grid Skeleton */}
          <div className={styles.skeletonInfoSectionsGrid}>
            {[1, 2].map((i) => (
              <div key={i} className={styles.skeletonCard}>
                <div className={styles.skeletonCardContent}>
                  <div className={styles.skeletonSectionTitle}></div>
                  <div className={styles.skeletonInfoGrid}>
                    {[1, 2, 3, 4].map((j) => (
                      <div key={j} className={styles.skeletonInfoItem}>
                        <div className={styles.skeletonInfoLabel}></div>
                        <div className={styles.skeletonInfoValue}></div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error || !customerData) {
    return (
      <div className={styles.container}>
        <div className={styles.header}>
          <button onClick={handleBackToList} className={styles.backButton}>
            <ArrowLeft size={20} />
            Volver
          </button>
        </div>
        <div className={styles.errorContainer}>
          <AlertCircle size={48} className={styles.errorIcon} />
          <h2>Error</h2>
          <p>{error || 'No se pudieron cargar los detalles del cliente'}</p>
          <Button onClick={fetchCustomerDetails}>Reintentar</Button>
        </div>
      </div>
    );
  }

  const { customer, sales = [], orders = [], invoices = [], activities = [], metrics } = customerData;
  const isCatalogCustomer = !!customer.auth;
  const isDeleted = !!customer.deletedAt;

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <button onClick={handleBackToList} className={styles.backButton}>
          <ArrowLeft size={20} />
          Volver
        </button>
        <div className={styles.headerActions}>
          <div className={styles.quickActions}>
            {hasPermission('SALES_CREATE') && (
              <Button
                variant="primary"
                onClick={handleNewSale}
                icon={<ShoppingCart size={18} />}
              >
                Nueva Venta
              </Button>
            )}
            {hasPermission('ORDERS_CREATE') && (
              <Button
                variant="primary"
                onClick={handleNewOrder}
                icon={<Package size={18} />}
              >
                Nuevo Pedido
              </Button>
            )}
            {!isCatalogCustomer && hasPermission('CUSTOMERS_EDIT') && (
              <Button
                variant="outline"
                onClick={handleEdit}
                icon={<Edit size={18} />}
              >
                Editar
              </Button>
            )}
            {/* Mostrar botón de reactivar solo para clientes del catálogo que están eliminados */}
            {isCatalogCustomer && isDeleted && hasPermission('CUSTOMERS_EDIT') && (
              <Button
                variant="primary"
                onClick={() => setShowReactivateDialog(true)}
                icon={<RotateCcw size={18} />}
                style={{
                  backgroundColor: 'var(--md-warning-500)',
                  borderColor: 'var(--md-warning-500)',
                  color: 'white'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--md-warning-600)';
                  e.currentTarget.style.borderColor = 'var(--md-warning-600)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--md-warning-500)';
                  e.currentTarget.style.borderColor = 'var(--md-warning-500)';
                }}
              >
                Reactivar
              </Button>
            )}
            {/* Mostrar botón de eliminar solo si el cliente no está eliminado */}
            {!isDeleted && hasPermission('CUSTOMERS_DELETE') && (
              <Button
                variant="outline"
                onClick={() => setShowDeleteDialog(true)}
                icon={<Trash2 size={18} />}
                style={{
                  borderColor: 'var(--md-error-300)',
                  color: 'var(--md-error-600)'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--md-error-50)';
                  e.currentTarget.style.borderColor = 'var(--md-error-500)';
                  e.currentTarget.style.color = 'var(--md-error-700)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '';
                  e.currentTarget.style.borderColor = 'var(--md-error-300)';
                  e.currentTarget.style.color = 'var(--md-error-600)';
                }}
              >
                Eliminar
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Customer Header Card */}
      <Card className={styles.customerHeaderCard}>
        <div className={styles.customerHeaderContent}>
          <Avatar
            src={null}
            name={customer.name}
            size="xl"
            variant="circle"
          />
          <div className={styles.customerHeaderInfo}>
            <div className={styles.customerNameRow}>
              <h1 className={styles.customerName}>{customer.name}</h1>
              {customer.isSystem && (
                <span className={styles.systemBadge}>Sistema</span>
              )}
              {isCatalogCustomer && (
                <span className={styles.catalogBadge}>
                  <Globe size={12} />
                  Catálogo
                </span>
              )}
              {isCatalogCustomer && customer.auth?.status === 'SUSPENDED' && (
                <span className={styles.blockedBadge}>
                  <Ban size={12} />
                  Bloqueado
                </span>
              )}
            </div>
            <div className={styles.customerMeta}>
              {customer.email && (
                <div className={styles.metaItem}>
                  <Mail size={16} />
                  <span>{customer.email}</span>
                </div>
              )}
              {customer.phone && (
                <div className={styles.metaItem}>
                  <Phone size={16} />
                  <span>{customer.phone}</span>
                </div>
              )}
              <div className={styles.metaItem}>
                <Calendar size={16} />
                <span>Cliente desde {formatDate(customer.createdAt)}</span>
              </div>
            </div>
          </div>
          <div className={styles.customerHeaderActions}>
            {isCatalogCustomer && customer.auth && (
              <div className={styles.catalogActions}>
                {customer.auth.status === 'ACTIVE' ? (
                  <Button
                    variant="outline"
                    size="medium"
                    onClick={() => setShowBlockDialog(true)}
                    icon={<Ban size={16} />}
                    style={{
                      borderColor: 'var(--md-error-300)',
                      color: 'var(--md-error-600)'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = 'var(--md-error-50)';
                      e.currentTarget.style.borderColor = 'var(--md-error-500)';
                      e.currentTarget.style.color = 'var(--md-error-700)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = '';
                      e.currentTarget.style.borderColor = 'var(--md-error-300)';
                      e.currentTarget.style.color = 'var(--md-error-600)';
                    }}
                  >
                    Bloquear Acceso
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    size="medium"
                    onClick={handleUnblockAccess}
                    icon={<CheckCircle size={16} />}
                  >
                    Desbloquear Acceso
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* Tabs */}
      <div className={styles.tabsContainer}>
        <button
          className={`${styles.tab} ${activeTab === 'overview' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          <User size={18} />
          Resumen
        </button>
        <button
          className={`${styles.tab} ${activeTab === 'sales' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('sales')}
        >
          <ShoppingCart size={18} />
          Ventas {sales && sales.length > 0 && `(${sales.length})`}
        </button>
        <button
          className={`${styles.tab} ${activeTab === 'invoices' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('invoices')}
        >
          <Receipt size={18} />
          Facturas {invoices && invoices.length > 0 && `(${invoices.length})`}
        </button>
        {orders && orders.length > 0 && (
          <button
            className={`${styles.tab} ${activeTab === 'orders' ? styles.tabActive : ''}`}
            onClick={() => setActiveTab('orders')}
          >
            <Package size={18} />
            Pedidos ({orders.length})
          </button>
        )}
        {customer.creditAccount && (
          <button
            className={`${styles.tab} ${activeTab === 'credit' ? styles.tabActive : ''}`}
            onClick={() => setActiveTab('credit')}
          >
            <CreditCardIcon size={18} />
            Crédito
          </button>
        )}
        {customer.addresses && customer.addresses.length > 0 && (
          <button
            className={`${styles.tab} ${activeTab === 'addresses' ? styles.tabActive : ''}`}
            onClick={() => setActiveTab('addresses')}
          >
            <MapPin size={18} />
            Direcciones ({customer.addresses.length})
          </button>
        )}
      </div>

      {/* Tab Content */}
      <div className={styles.tabContent}>
        {activeTab === 'overview' && (
          <>
            {/* Metrics Grid */}
            <div className={styles.metricsGrid}>
              <Card className={styles.metricCard}>
                <div className={styles.metricIcon} style={{ background: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6' }}>
                  <TrendingUp size={24} />
                </div>
                <div className={styles.metricContent}>
                  <div className={styles.metricLabel}>Total de Ventas</div>
                  <div className={styles.metricValue}>
                    {formatCurrency(metrics.totalSalesAmount)}
                  </div>
                  <div className={styles.metricSubtext}>
                    {metrics.totalSalesCount} venta{metrics.totalSalesCount !== 1 ? 's' : ''}
                  </div>
                </div>
              </Card>

              <Card className={styles.metricCard}>
                <div className={styles.metricIcon} style={{ background: 'rgba(168, 85, 247, 0.1)', color: '#a855f7' }}>
                  <ShoppingBag size={24} />
                </div>
                <div className={styles.metricContent}>
                  <div className={styles.metricLabel}>Total de Pedidos</div>
                  <div className={styles.metricValue}>
                    {formatCurrency(metrics.totalOrdersAmount)}
                  </div>
                  <div className={styles.metricSubtext}>
                    {metrics.totalOrdersCount} pedido{metrics.totalOrdersCount !== 1 ? 's' : ''}
                  </div>
                </div>
              </Card>

              {metrics.lastSaleDate && (
                <Card className={styles.metricCard}>
                  <div className={styles.metricIcon} style={{ background: 'rgba(34, 197, 94, 0.1)', color: '#22c55e' }}>
                    <ShoppingCart size={24} />
                  </div>
                  <div className={styles.metricContent}>
                    <div className={styles.metricLabel}>Última Venta</div>
                    <div className={styles.metricValue}>
                      {formatCurrency(metrics.lastSaleAmount)}
                    </div>
                    <div className={styles.metricSubtext}>
                      {formatDate(metrics.lastSaleDate)}
                    </div>
                  </div>
                </Card>
              )}

              {metrics.lastOrderDate && (
                <Card className={styles.metricCard}>
                  <div className={styles.metricIcon} style={{ background: 'rgba(251, 146, 60, 0.1)', color: '#fb923c' }}>
                    <Package size={24} />
                  </div>
                  <div className={styles.metricContent}>
                    <div className={styles.metricLabel}>Último Pedido</div>
                    <div className={styles.metricValue}>
                      {formatCurrency(metrics.lastOrderAmount)}
                    </div>
                    <div className={styles.metricSubtext}>
                      {formatDate(metrics.lastOrderDate)}
                    </div>
                  </div>
                </Card>
              )}
            </div>

            {/* Credit Account Status */}
            {metrics.hasCreditAccount && (
              <Card className={styles.creditStatusCard}>
                <div className={styles.sectionHeader}>
                  <div className={styles.sectionTitle}>
                    <CreditCardIcon size={20} />
                    <span>Estado de Cuenta</span>
                  </div>
                  {metrics.creditBalance > 0 && (
                    <span className={styles.overdueBadge}>
                      <AlertTriangle size={14} />
                      Tiene Saldo Pendiente
                    </span>
                  )}
                </div>
                <div className={styles.creditInfoGrid}>
                  <div className={styles.creditInfoItem}>
                    <span className={styles.creditInfoLabel}>Límite de Crédito</span>
                    <span className={styles.creditInfoValue}>
                      {formatCurrency(metrics.creditLimit)}
                    </span>
                  </div>
                  <div className={styles.creditInfoItem}>
                    <span className={styles.creditInfoLabel}>Saldo Actual</span>
                    <span className={`${styles.creditInfoValue} ${metrics.creditBalance > 0 ? styles.negativeBalance : ''}`}>
                      {formatCurrency(metrics.creditBalance)}
                    </span>
                  </div>
                  <div className={styles.creditInfoItem}>
                    <span className={styles.creditInfoLabel}>Crédito Disponible</span>
                    <span className={`${styles.creditInfoValue} ${metrics.availableCredit < 0 ? styles.overLimit : ''}`}>
                      {formatCurrency(metrics.availableCredit)}
                    </span>
                  </div>
                </div>
                {metrics.creditBalance > 0 && (
                  <div className={styles.creditWarning}>
                    <AlertTriangle size={16} />
                    <span>Este cliente tiene un saldo pendiente de {formatCurrency(metrics.creditBalance)}</span>
                  </div>
                )}
              </Card>
            )}

            {/* History Section */}
            <Card className={styles.tableCard}>
              <div className={styles.sectionTitle}>
                <Activity size={20} />
                <span>Historial de Actividades</span>
              </div>
              {activities && activities.length > 0 ? (
                <div className={styles.timelineContainer}>
                  <div className={styles.timeline}>
                    {activities.slice(0, 20).map((activity, index) => (
                      <div key={`activity-${index}`} className={styles.timelineItem}>
                        <div className={styles.timelineMarker}>
                          <div className={`${styles.marker} ${styles[getActivityTypeClass(activity.type)]}`}>
                            {getActivityIcon(activity.type)}
                          </div>
                          {index < Math.min(activities.length, 20) - 1 && (
                            <div className={styles.timelineLine}></div>
                          )}
                        </div>
                        <div className={styles.timelineContent}>
                          <div className={styles.timelineHeader}>
                            <span className={styles.timelineStatus}>
                              {activity.description}
                            </span>
                            <span className={styles.timelineDate}>
                              {formatDate(activity.date)}
                            </span>
                          </div>
                          {activity.user && (
                            <div className={styles.timelineUser}>
                              <User size={12} />
                              <span>Por: {activity.user.displayName || activity.user.email || 'Sistema'}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className={styles.emptyCard}>
                  <Activity size={48} className={styles.emptyIcon} />
                  <h3>Sin actividades</h3>
                  <p>Este cliente aún no tiene actividades registradas</p>
                </div>
              )}
            </Card>

            {/* Information Sections */}
            <div className={styles.infoSectionsGrid}>
              {/* Catalog Info */}
              {isCatalogCustomer && customer.auth && (
                <Card className={styles.infoSectionCard}>
                  <div className={styles.sectionTitle}>
                    <Globe size={20} />
                    <span>Información del Catálogo</span>
                  </div>
                  <div className={styles.infoGrid}>
                    <div className={styles.infoItem}>
                      <span className={styles.infoLabel}>Estado:</span>
                      <span className={styles.infoValue}>
                        {customer.auth.status === 'ACTIVE' ? (
                          <><CheckCircle size={16} className={styles.successIcon} /> Activo</>
                        ) : customer.auth.status === 'SUSPENDED' ? (
                          <><XCircle size={16} className={styles.errorIcon} /> Bloqueado</>
                        ) : (
                          <><XCircle size={16} className={styles.errorIcon} /> {customer.auth.status}</>
                        )}
                      </span>
                    </div>
                    {customer.auth.lastLoginAt && (
                      <div className={styles.infoItem}>
                        <span className={styles.infoLabel}>Último acceso:</span>
                        <span className={styles.infoValue}>
                          {formatDate(customer.auth.lastLoginAt)}
                        </span>
                      </div>
                    )}
                    <div className={styles.infoItem}>
                      <span className={styles.infoLabel}>Registrado:</span>
                      <span className={styles.infoValue}>
                        {formatDate(customer.auth.createdAt)}
                      </span>
                    </div>
                  </div>
                </Card>
              )}

              {/* Fiscal Information */}
              <Card className={styles.infoSectionCard}>
                <div className={styles.sectionTitle}>
                  <Briefcase size={20} />
                  <span>Información Fiscal</span>
                </div>
                {customer.taxId || customer.regimenFiscal || customer.usoCFDI ? (
                  <div className={styles.infoGrid}>
                    {customer.taxId && (
                      <div className={styles.infoItem}>
                        <span className={styles.infoLabel}>RFC:</span>
                        <span className={styles.infoValue}>{customer.taxId}</span>
                      </div>
                    )}
                    {customer.regimenFiscal && (
                      <div className={styles.infoItem}>
                        <span className={styles.infoLabel}>Régimen Fiscal:</span>
                        <span className={styles.infoValue}>{customer.regimenFiscal}</span>
                      </div>
                    )}
                    {customer.usoCFDI && (
                      <div className={styles.infoItem}>
                        <span className={styles.infoLabel}>Uso CFDI:</span>
                        <span className={styles.infoValue}>{customer.usoCFDI}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className={styles.emptyInfoState}>
                    <Briefcase size={24} className={styles.emptyInfoIcon} />
                    <p>Este cliente aún no tiene información fiscal registrada</p>
                  </div>
                )}
              </Card>

              {/* Contact Information */}
              <Card className={styles.infoSectionCard}>
                <div className={styles.sectionTitle}>
                  <Home size={20} />
                  <span>Dirección Principal</span>
                </div>
                {customer.street || customer.city || customer.state ? (
                  <div className={styles.addressBlock}>
                    {customer.street && (
                      <div className={styles.addressLine}>
                        {customer.street}
                        {customer.numberExterior && ` ${customer.numberExterior}`}
                        {customer.numberInterior && ` Int. ${customer.numberInterior}`}
                      </div>
                    )}
                    {customer.colony && (
                      <div className={styles.addressLine}>{customer.colony}</div>
                    )}
                    {(customer.city || customer.state || customer.postalCode) && (
                      <div className={styles.addressLine}>
                        {customer.city && `${customer.city}, `}
                        {customer.state && customer.state}
                        {customer.postalCode && ` ${customer.postalCode}`}
                      </div>
                    )}
                    {customer.betweenStreets && (
                      <div className={styles.addressNote}>
                        Entre: {customer.betweenStreets}
                      </div>
                    )}
                    {customer.references && (
                      <div className={styles.addressNote}>
                        Referencias: {customer.references}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className={styles.emptyInfoState}>
                    <Home size={24} className={styles.emptyInfoIcon} />
                    <p>Este cliente aún no tiene dirección principal registrada</p>
                  </div>
                )}
              </Card>
            </div>
          </>
        )}

        {activeTab === 'sales' && (
          <Card className={styles.tableCard}>
            <div className={styles.sectionHeader}>
              <div className={styles.sectionTitle}>
                <ShoppingCart size={20} />
                <span>Ventas del Cliente</span>
              </div>
              {hasPermission('SALES_VIEW') && (
                <Button
                  variant="ghost"
                  size="medium"
                  onClick={() => {
                    const event = new CustomEvent('navigateToOption', {
                      detail: {
                        optionId: 'movements',
                        screenId: 'sales',
                        props: { customerId: customer.id }
                      }
                    });
                    window.dispatchEvent(event);
                  }}
                  icon={<ExternalLink size={16} />}
                >
                  Ver todas
                </Button>
              )}
            </div>
            {sales && sales.length > 0 ? (
              <div className={styles.tableContainer}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Sucursal</th>
                      <th>Usuario</th>
                      <th>Artículos</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sales.map((sale) => (
                      <tr key={sale.id}>
                        <td>{formatDate(sale.createdAt)}</td>
                        <td>{sale.branch?.name || 'N/A'}</td>
                        <td>{sale.user?.displayName || 'N/A'}</td>
                        <td>{sale.saleItems?.length || 0}</td>
                        <td className={styles.amountCell}>
                          {formatCurrency(parseFloat(sale.total.toString()))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className={styles.emptyCard}>
                <ShoppingCart size={48} className={styles.emptyIcon} />
                <h3>Sin ventas</h3>
                <p>Este cliente aún no tiene ventas registradas</p>
              </div>
            )}
          </Card>
        )}

        {activeTab === 'invoices' && (
          <Card className={styles.tableCard}>
            <div className={styles.sectionHeader}>
              <div className={styles.sectionTitle}>
                <Receipt size={20} />
                <span>Facturas del Cliente</span>
              </div>
              {hasPermission('BILLING_VIEW') && (
                <Button
                  variant="ghost"
                  size="medium"
                  onClick={() => {
                    const event = new CustomEvent('navigateToOption', {
                      detail: {
                        optionId: 'invoices',
                        screenId: 'invoices-by-sales',
                        props: { customerId: customer.id }
                      }
                    });
                    window.dispatchEvent(event);
                  }}
                  icon={<ExternalLink size={16} />}
                >
                  Ver todas
                </Button>
              )}
            </div>
            {invoices && invoices.length > 0 ? (
              <div className={styles.tableContainer}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Folio Fiscal</th>
                      <th>Serie-Folio</th>
                      <th>Estado</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.map((invoice) => (
                      <tr key={invoice.id}>
                        <td>{formatDate(invoice.createdAt)}</td>
                        <td>{invoice.folioFiscal || 'N/A'}</td>
                        <td>{invoice.serie}-{invoice.folio}</td>
                        <td>
                          <span className={`${styles.statusBadge} ${styles[getStatusColor(invoice.status)]}`}>
                            {getStatusLabel(invoice.status)}
                          </span>
                        </td>
                        <td className={styles.amountCell}>
                          {invoice.sale ? formatCurrency(parseFloat(invoice.sale.total.toString())) : 'N/A'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className={styles.emptyCard}>
                <Receipt size={48} className={styles.emptyIcon} />
                <h3>Sin facturas</h3>
                <p>Este cliente aún no tiene facturas registradas</p>
              </div>
            )}
          </Card>
        )}



        {activeTab === 'orders' && orders && orders.length > 0 && (
          <Card className={styles.tableCard}>
            <div className={styles.sectionHeader}>
              <div className={styles.sectionTitle}>
                <Package size={20} />
                <span>Pedidos Recientes</span>
              </div>
              {hasPermission('ORDERS_VIEW') && (
                <Button
                  variant="ghost"
                  size="medium"
                  onClick={() => {
                    const event = new CustomEvent('navigateToOption', {
                      detail: {
                        optionId: 'movements',
                        screenId: 'orders',
                        props: { customerId: customer.id }
                      }
                    });
                    window.dispatchEvent(event);
                  }}
                  icon={<ExternalLink size={16} />}
                >
                  Ver todos
                </Button>
              )}
            </div>
            <div className={styles.tableContainer}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Número</th>
                    <th>Origen</th>
                    <th>Estado</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.id}>
                      <td>{formatDate(order.createdAt)}</td>
                      <td>{order.orderNumber}</td>
                      <td>
                        <span className={styles.sourceBadge}>
                          {order.source === 'ONLINE' ? 'Online' : 'POS'}
                        </span>
                      </td>
                      <td>
                        <span className={`${styles.statusBadge} ${styles[getStatusColor(order.status)]}`}>
                          {getStatusLabel(order.status)}
                        </span>
                      </td>
                      <td className={styles.amountCell}>
                        {formatCurrency(parseFloat(order.total.toString()))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {activeTab === 'credit' && customer.creditAccount && (
          <div className={styles.creditTabContent}>
            <Card className={styles.creditSummaryCard}>
              <div className={styles.sectionTitle}>
                <CreditCardIcon size={20} />
                <span>Resumen de Crédito</span>
              </div>
              <div className={styles.creditSummaryGrid}>
                <div className={styles.creditSummaryItem}>
                  <div className={styles.creditSummaryLabel}>Límite de Crédito</div>
                  <div className={styles.creditSummaryValue}>
                    {formatCurrency(parseFloat(customer.creditAccount.creditLimit.toString()))}
                  </div>
                </div>
                <div className={styles.creditSummaryItem}>
                  <div className={styles.creditSummaryLabel}>Saldo Actual</div>
                  <div className={`${styles.creditSummaryValue} ${parseFloat(customer.creditAccount.balance.toString()) > 0 ? styles.negativeBalance : ''}`}>
                    {formatCurrency(parseFloat(customer.creditAccount.balance.toString()))}
                  </div>
                </div>
                <div className={styles.creditSummaryItem}>
                  <div className={styles.creditSummaryLabel}>Crédito Disponible</div>
                  <div className={`${styles.creditSummaryValue} ${parseFloat(customer.creditAccount.creditLimit.toString()) - parseFloat(customer.creditAccount.balance.toString()) < 0 ? styles.overLimit : ''}`}>
                    {formatCurrency(
                      parseFloat(customer.creditAccount.creditLimit.toString()) -
                      parseFloat(customer.creditAccount.balance.toString())
                    )}
                  </div>
                </div>
                <div className={styles.creditSummaryItem}>
                  <div className={styles.creditSummaryLabel}>Estado</div>
                  <div className={styles.creditSummaryValue}>
                    {customer.creditAccount.isActive ? (
                      <><CheckCircle size={16} className={styles.successIcon} /> Activo</>
                    ) : (
                      <><XCircle size={16} className={styles.errorIcon} /> Inactivo</>
                    )}
                  </div>
                </div>
              </div>
            </Card>

            {customer.creditAccount.transactions && customer.creditAccount.transactions.length > 0 && (
              <Card className={styles.tableCard}>
                <div className={styles.sectionTitle}>
                  <Activity size={20} />
                  <span>Historial de Transacciones</span>
                </div>
                <div className={styles.tableContainer}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Tipo</th>
                        <th>Descripción</th>
                        <th>Monto</th>
                        <th>Saldo</th>
                        <th>Usuario</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customer.creditAccount.transactions.map((transaction) => (
                        <tr key={transaction.id}>
                          <td>{formatDate(transaction.createdAt)}</td>
                          <td>
                            <span className={`${styles.statusBadge} ${styles[getTransactionTypeColor(transaction.type)]}`}>
                              {getTransactionTypeLabel(transaction.type)}
                            </span>
                          </td>
                          <td>{transaction.description}</td>
                          <td className={`${styles.amountCell} ${transaction.type === 'PAYMENT' || transaction.type === 'REFUND' ? styles.positiveAmount : styles.negativeAmount}`}>
                            {transaction.type === 'PAYMENT' || transaction.type === 'REFUND' ? '+' : '-'}
                            {formatCurrency(parseFloat(transaction.amount.toString()))}
                          </td>
                          <td className={styles.amountCell}>
                            {formatCurrency(parseFloat(transaction.balanceAfter.toString()))}
                          </td>
                          <td>{transaction.createdBy?.displayName || 'Sistema'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </div>
        )}


        {activeTab === 'addresses' && customer.addresses && customer.addresses.length > 0 && (
          <div className={styles.addressesGrid}>
            {customer.addresses.map((address) => (
              <Card key={address.id} className={styles.addressCard}>
                {address.isDefault && (
                  <span className={styles.defaultBadge}>Predeterminada</span>
                )}
                <div className={styles.addressHeader}>
                  <h3 className={styles.addressLabel}>{address.label}</h3>
                </div>
                <div className={styles.addressDetails}>
                  <div className={styles.addressRecipient}>{address.recipientName}</div>
                  <div className={styles.addressLine}>
                    {address.street}
                    {address.numberExterior && ` ${address.numberExterior}`}
                    {address.numberInterior && ` Int. ${address.numberInterior}`}
                  </div>
                  {address.colony && (
                    <div className={styles.addressLine}>{address.colony}</div>
                  )}
                  <div className={styles.addressLine}>
                    {address.city}, {address.state} {address.postalCode}
                  </div>
                  {address.phone && (
                    <div className={styles.addressPhone}>
                      <Phone size={14} />
                      {address.phone}
                    </div>
                  )}
                  {address.references && (
                    <div className={styles.addressNote}>
                      Referencias: {address.references}
                    </div>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}

      </div>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={showDeleteDialog}
        title="Eliminar Cliente"
        message={`¿Estás seguro de eliminar el cliente "${customer.name}"? Esta acción no se puede deshacer.`}
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteDialog(false)}
        variant="danger"
        loading={isProcessing}
      />

      {/* Reactivate Confirmation Dialog */}
      <ConfirmDialog
        open={showReactivateDialog}
        title="Reactivar Cliente"
        message={`¿Estás seguro de reactivar la cuenta del cliente "${customer.name}"? El cliente podrá volver a acceder al catálogo.`}
        onConfirm={handleReactivate}
        onCancel={() => setShowReactivateDialog(false)}
        variant="warning"
        loading={isProcessing}
      />

      {/* Block Access Confirmation Dialog */}
      <ConfirmDialog
        open={showBlockDialog}
        title="Bloquear Acceso al Catálogo"
        message={`¿Estás seguro de bloquear el acceso de "${customer.name}" al catálogo en línea? El cliente no podrá iniciar sesión hasta que desbloquees su acceso.`}
        onConfirm={handleBlockAccess}
        onCancel={() => setShowBlockDialog(false)}
        variant="warning"
        loading={isProcessing}
      />
    </div>
  );
};

export default CustomerDetails;
