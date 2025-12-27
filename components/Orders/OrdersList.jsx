'use client';

import React, { useState, useMemo } from 'react';
import { Truck, TrendingUp, AlertTriangle, Edit, Trash2, Plus, Eye, Clock, CheckCircle, XCircle, Lock } from 'lucide-react';
import KPIsSlide from '../UI/KPIsSlide/KPIsSlide';
import DataTable from '../Tabla/DataTable';
import Avatar from '../UI/Avatar/Avatar';
import ConfirmDialog from '../UI/ConfirmDialog/ConfirmDialog';
import { useOrders, useDeleteOrder } from '@/hooks/useOrders';
import { usePermissions } from '@/hooks/usePermissions';
import PermissionGate from '../UI/PermissionGate/PermissionGate';
import styles from './OrdersList.module.css';

const OrdersList = () => {
  const { hasPermission } = usePermissions();
  const [clearSelection, setClearSelection] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState({
    open: false,
    title: '',
    message: '',
    type: null,
    items: null
  });

  // Verificar permiso antes de cargar datos
  if (!hasPermission('ORDERS_VIEW')) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        padding: '40px',
        textAlign: 'center'
      }}>
        <Lock size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
        <h2 style={{ marginBottom: '8px' }}>Acceso Restringido</h2>
        <p style={{ color: '#666', marginBottom: '16px' }}>
          No tienes permiso para ver la lista de pedidos
        </p>
        <p style={{ fontSize: '0.875rem', color: '#999' }}>
          Contacta al administrador para obtener los permisos necesarios
        </p>
      </div>
    );
  }

  // Usar hook de pedidos para cargar datos reales
  const { orders, loading, error, fetchOrders, total: totalOrders } = useOrders({ page: 1, limit: 20 });
  const { deleteOrder } = useDeleteOrder();

  // Calcular KPIs desde datos reales
  const kpis = useMemo(() => {
    const stats = {
      total: totalOrders || 0,
      pending: orders.filter(o => o.status === 'PENDING').length,
      delivered: orders.filter(o => o.status === 'DELIVERED').length,
      cancelled: orders.filter(o => o.status === 'CANCELLED').length
    };
    
    return [
      {
        label: 'Total Pedidos',
        value: stats.total,
        icon: <Truck size={28} />,
        color: 'primary',
        subtitle: 'Todos los pedidos'
      },
      {
        label: 'Pendientes',
        value: stats.pending,
        icon: <Clock size={28} />,
        color: 'warning',
        subtitle: 'Esperando confirmación'
      },
      {
        label: 'Completados',
        value: stats.delivered,
        icon: <CheckCircle size={28} />,
        color: 'success',
        subtitle: 'Entregados exitosamente'
      },
      {
        label: 'Cancelados',
        value: stats.cancelled,
        icon: <XCircle size={28} />,
        color: 'error',
        subtitle: 'Pedidos cancelados'
      }
    ];
  }, [orders, totalOrders]);

  // Configuración de filtros
  const filters = [
    {
      key: 'status',
      label: 'Estado',
      type: 'select',
      options: [
        { value: 'PENDING', label: 'Pendiente' },
        { value: 'CONFIRMED', label: 'Confirmado' },
        { value: 'PREPARING', label: 'Preparando' },
        { value: 'READY', label: 'Listo' },
        { value: 'DELIVERED', label: 'Entregado' },
        { value: 'CANCELLED', label: 'Cancelado' }
      ],
      filterFunction: (order, status) => order.status === status
    },
    {
      key: 'source',
      label: 'Tipo',
      type: 'select',
      options: [
        { value: 'ONLINE', label: 'Online' },
        { value: 'POS', label: 'POS' }
      ],
      filterFunction: (order, source) => order.source === source
    }
  ];

  // Configuración de columnas
  const columns = [
    {
      key: 'customer',
      label: 'Cliente',
      accessor: 'customerName',
      width: '25%',
      render: (value, order) => (
        <div className={styles.customerCell}>
          <Avatar 
            name={order.customerName}
            size="sm"
            className={styles.customerAvatar}
          />
          <div className={styles.customerInfo}>
            <div className={styles.customerName}>{order.customerName}</div>
            <div className={styles.customerEmail}>{order.customerEmail}</div>
          </div>
        </div>
      )
    },
    {
      key: 'statusType',
      label: 'Estado y Tipo',
      accessor: 'status',
      width: '20%',
      render: (value, order) => (
        <div className={styles.statusTypeCell}>
          <div className={`${styles.statusBadge} ${styles[`status-${order.status.toLowerCase()}`]}`}>
            {getStatusLabel(order.status)}
          </div>
          <div className={`${styles.typeBadge} ${styles[`type-${order.source.toLowerCase()}`]}`}>
            {order.source}
          </div>
        </div>
      )
    },
    {
      key: 'createdAt',
      label: 'Fecha',
      accessor: 'createdAt',
      width: '15%',
      render: (value) => (
        <div className={styles.dateCell}>
          <div className={styles.dateValue}>
            {new Date(value).toLocaleDateString('es-MX')}
          </div>
          <div className={styles.timeValue}>
            {new Date(value).toLocaleTimeString('es-MX', { 
              hour: '2-digit', 
              minute: '2-digit' 
            })}
          </div>
        </div>
      )
    },
    {
      key: 'total',
      label: 'Total',
      accessor: 'total',
      width: '15%',
      align: 'right',
      render: (value) => (
        <div className={styles.totalCell}>
          ${value.toLocaleString('es-MX', { 
            minimumFractionDigits: 2,
            maximumFractionDigits: 2 
          })}
        </div>
      )
    }
  ];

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


  // Manejar editar pedido
  const handleEditOrder = (order) => {
    console.log('Editar pedido:', order.id);
    // TODO: Implementar edición
  };

  // Manejar eliminar pedido
  const handleDeleteOrder = (order) => {
    setConfirmDialog({
      open: true,
      title: 'Eliminar Pedido',
      message: `¿Estás seguro de que quieres eliminar el pedido ${order.orderNumber}?`,
      type: 'single',
      items: [order]
    });
  };

  // Manejar eliminación masiva
  const handleBulkDelete = (selectedOrders) => {
    setConfirmDialog({
      open: true,
      title: 'Eliminar Pedidos',
      message: `¿Estás seguro de que quieres eliminar ${selectedOrders.length} pedido(s) seleccionado(s)?`,
      type: 'bulk',
      items: selectedOrders
    });
  };

  // Confirmar eliminación
  const handleConfirmDelete = async () => {
    if (confirmDialog.type === 'single' && confirmDialog.items?.[0]) {
      const result = await deleteOrder(confirmDialog.items[0].id);
      if (result.success) {
        // Recargar lista
        fetchOrders();
      }
    }
    
    setConfirmDialog({
      open: false,
      title: '',
      message: '',
      type: null,
      items: null
    });
    setClearSelection(true);
    setTimeout(() => setClearSelection(false), 100);
  };

  // Cancelar eliminación
  const handleCancelDelete = () => {
    setConfirmDialog({
      open: false,
      title: '',
      message: '',
      type: null,
      items: null
    });
  };

  // Renderizar acciones de fila
  const renderActions = (order) => (
    <div className={styles.rowActions}>
      <button
        onClick={() => {
          // Navegar a la pantalla de detalles de pedido
          const event = new CustomEvent('navigateToOption', {
            detail: {
              optionId: 'movements',
              screenId: 'order-details',
              props: { orderId: order.id }
            }
          });
          window.dispatchEvent(event);
        }}
        className={`${styles.actionButton} ${styles.viewButton}`}
        title="Ver detalles"
      >
        <Eye size={16} />
      </button>
      <button
        onClick={() => handleEditOrder(order)}
        className={`${styles.actionButton} ${styles.editButton}`}
        title="Editar"
      >
        <Edit size={16} />
      </button>
      <button
        onClick={() => handleDeleteOrder(order)}
        className={`${styles.actionButton} ${styles.deleteButton}`}
        title="Eliminar"
      >
        <Trash2 size={16} />
      </button>
    </div>
  );

  return (
    <div className={styles.container}>
      {/* Mostrar error si existe */}
      {error && (
        <div className={styles.errorBanner}>
          Error al cargar pedidos: {error}
        </div>
      )}

      {/* KPIs Section */}
      <div className={styles.kpisSection}>
        <h2 className={styles.sectionTitle}>Resumen de Pedidos</h2>
        <KPIsSlide kpis={kpis} size="md" loading={loading} />
      </div>

      {/* Orders Table */}
      <DataTable
        data={orders}
        columns={columns}
        title="Gestión de Pedidos"
        subtitle="Administra todos los pedidos del sistema"
        filters={filters}
        onBulkDelete={handleBulkDelete}
        renderActions={renderActions}
        enableSearch={true}
        searchPlaceholder="Buscar pedidos por cliente, número de pedido o email..."
        emptyMessage="No hay pedidos registrados en el sistema"
        loading={loading}
        infiniteScroll={true}
        itemKey="id"
        enableSelection={true}
        clearSelection={clearSelection}
      />

      <ConfirmDialog
        open={confirmDialog.open}
        title={confirmDialog.title}
        message={confirmDialog.message}
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
        variant="danger"
      />
    </div>
  );
};

export default OrdersList;
