'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Users, TrendingUp, UserPlus, Edit, Trash2, Plus, Eye, RotateCcw } from 'lucide-react';
import KPIsSlide from '../../UI/KPIsSlide/KPIsSlide';
import DataTable from '../../Tabla/DataTable';
import Avatar from '../../UI/Avatar/Avatar';
import PermissionGate from '../../UI/PermissionGate/PermissionGate';
import ConfirmDialog from '../../UI/ConfirmDialog/ConfirmDialog';
import { useCustomers } from '../../../hooks/useCustomers';
import { usePermissions } from '../../../hooks/usePermissions';
import { useNavigationContext } from '../../MenuLayout/context/NavigationContext';
import styles from './CustomersList.module.css';

const CustomersList = () => {
  const { hasPermission } = usePermissions();
  const navigation = useNavigationContext();
  const [clearSelection, setClearSelection] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState({
    open: false,
    title: '',
    message: '',
    type: null, // 'single' o 'bulk'
    items: null
  });

  // Usar el hook de clientes
  const {
    customers,
    loading,
    error,
    deleteCustomer,
    reactivateCustomer,
    bulkDeleteCustomers,
    refetch
  } = useCustomers({ autoFetch: true });

  // Escuchar eventos de actualización de clientes
  useEffect(() => {
    const handleCustomersUpdated = () => {
      refetch();
    };

    window.addEventListener('customersUpdated', handleCustomersUpdated);
    return () => {
      window.removeEventListener('customersUpdated', handleCustomersUpdated);
    };
  }, [refetch]);

  // Usar todos los clientes (los clientes del sistema normalmente no se muestran en deletedAt null)
  const displayCustomers = customers;

  // Calcular KPIs
  const kpis = useMemo(() => {
    const totalCustomers = displayCustomers.length;
    const activeCustomers = displayCustomers.filter(c => !c.deletedAt).length;

    // Calcular total de ventas de todos los clientes
    const totalSales = displayCustomers.reduce((sum, customer) => {
      return sum + (parseFloat(customer.totalSales || 0));
    }, 0);

    // Calcular clientes nuevos del mes actual
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const newCustomersThisMonth = displayCustomers.filter(c => {
      const createdAt = new Date(c.createdAt);
      return createdAt >= startOfMonth;
    }).length;

    return [
      {
        label: 'Total de Clientes',
        value: totalCustomers,
        icon: <Users size={28} />,
        color: 'primary',
        subtitle: `${activeCustomers} activos`
      },
      {
        label: 'Total de Ventas',
        value: `$${totalSales.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        icon: <TrendingUp size={28} />,
        color: 'success',
        subtitle: 'Todos los clientes'
      },
      {
        label: 'Clientes Nuevos',
        value: newCustomersThisMonth,
        icon: <UserPlus size={28} />,
        color: 'info',
        subtitle: 'Este mes'
      }
    ];
  }, [displayCustomers]);

  // Configuración de columnas
  const columns = [
    {
      key: 'customer',
      label: 'Cliente',
      accessor: 'name',
      sortable: true,
      width: '40%',
      render: (value, item) => (
        <div className={styles.customerCell}>
          <Avatar
            src={null}
            name={value}
            size="md"
            variant="circle"
          />
          <div className={styles.customerInfo}>
            <div className={styles.customerNameRow}>
              <span className={styles.customerName}>{value}</span>
              {item.isSystem && (
                <span className={styles.systemBadge}>Sistema</span>
              )}
              {item.auth && (
                <span className={styles.catalogBadge}>Catálogo</span>
              )}
            </div>
            <span className={styles.customerEmail}>{item.email || 'Sin email'}</span>
          </div>
        </div>
      )
    },
    {
      key: 'phone',
      label: 'Teléfono',
      accessor: 'phone',
      sortable: true,
      align: 'left',
      width: '15%',
      render: (value) => (
        <span className={styles.phone}>{value || 'Sin teléfono'}</span>
      )
    },
    {
      key: 'totalSales',
      label: 'Total de Ventas',
      accessor: 'totalSales',
      sortable: true,
      align: 'right',
      width: '20%',
      render: (value) => {
        const sales = parseFloat(value || 0);
        return (
          <span className={styles.totalSales}>
            ${sales.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        );
      }
    },
    {
      key: 'status',
      label: 'Estatus',
      accessor: 'deletedAt',
      sortable: true,
      align: 'center',
      width: '15%',
      render: (value) => {
        const isActive = !value;
        return (
          <span className={`${styles.statusBadge} ${isActive ? styles.active : styles.inactive}`}>
            {isActive ? 'Activo' : 'Inactivo'}
          </span>
        );
      }
    }
  ];

  // Configuración de filtros
  const filters = [
    {
      key: 'status',
      label: 'Estado',
      type: 'select',
      options: [
        { value: 'active', label: 'Activo' },
        { value: 'inactive', label: 'Inactivo' }
      ],
      filterFunction: (item, value) => {
        if (!value) return true;
        const isActive = !item.deletedAt;
        return value === 'active' ? isActive : !isActive;
      }
    }
  ];

  const handleAddCustomer = () => {
    if (!hasPermission('CUSTOMERS_CREATE')) {
      if (window.uiAlert?.warning) {
        window.uiAlert.warning('Sin permisos', 'No tienes permiso para crear clientes.');
      }
      return;
    }
    navigation.navegarAPantallaPorId('customer-form', { mode: 'create' });
  };

  const handleEditCustomer = (customer) => {
    if (!hasPermission('CUSTOMERS_EDIT')) {
      if (window.uiAlert?.warning) {
        window.uiAlert.warning('Sin permisos', 'No tienes permiso para editar clientes.');
      }
      return;
    }

    // Verificar si el cliente pertenece al catálogo (tiene CustomerAuth)
    if (customer.auth) {
      if (window.uiAlert?.warning) {
        window.uiAlert.warning(
          'Cliente del Catálogo',
          `Este cliente pertenece al catálogo en línea y no puede ser editado desde el panel POS. Los datos son gestionados por el usuario a través de su cuenta en el catálogo.`
        );
      }
      return;
    }

    navigation.navegarAPantallaPorId('customer-form', { 
      mode: 'edit', 
      customerId: customer.id 
    });
  };

  const handleDeleteCustomer = (customer) => {
    if (!hasPermission('CUSTOMERS_DELETE')) {
      if (window.uiAlert?.warning) {
        window.uiAlert.warning('Sin permisos', 'No tienes permiso para eliminar clientes.');
      }
      return;
    }
    setConfirmDialog({
      open: true,
      title: 'Eliminar Cliente',
      message: `¿Estás seguro de eliminar el cliente "${customer.name}"? Esta acción no se puede deshacer.`,
      type: 'single',
      items: [customer]
    });
  };

  const handleBulkDelete = (selectedCustomers) => {
    if (!hasPermission('CUSTOMERS_DELETE')) {
      if (window.uiAlert?.warning) {
        window.uiAlert.warning('Sin permisos', 'No tienes permiso para eliminar clientes.');
      }
      return;
    }
    setConfirmDialog({
      open: true,
      title: 'Eliminar Clientes',
      message: `¿Estás seguro de eliminar ${selectedCustomers.length} clientes seleccionados? Esta acción no se puede deshacer.`,
      type: 'bulk',
      items: selectedCustomers
    });
  };


  const handleViewCustomer = (customer) => {
    navigation.navegarAPantallaPorId('customer-details', { 
      customerId: customer.id 
    });
  };

  const handleConfirmDelete = async () => {
    try {
      const { type, items } = confirmDialog;

      if (type === 'reactivate') {
        await reactivateCustomer(items[0].id);
        
        if (window.uiAlert?.success) {
          window.uiAlert.success(
            'Cliente reactivado',
            `La cuenta del cliente "${items[0].name}" ha sido reactivada exitosamente.`
          );
        }
        
        // Refrescar la lista
        refetch();
      } else if (type === 'single') {
        await deleteCustomer(items[0].id);
      } else if (type === 'bulk') {
        const customerIds = items.map(c => c.id);
        const result = await bulkDeleteCustomers(customerIds);

        // Mostrar información sobre clientes que no se pudieron eliminar
        if (result.results.failed.length > 0) {
          const failedNames = result.results.failed.map(f => f.name || f.id).join(', ');
          console.warn(`No se pudieron eliminar: ${failedNames}`);
        }

        // Limpiar selección después de eliminar
        setClearSelection(true);
        setTimeout(() => setClearSelection(false), 100);
      }
    } catch (error) {
      console.error('Error processing action:', error);
      if (confirmDialog.type === 'reactivate' && window.uiAlert?.error) {
        window.uiAlert.error(
          'Error al reactivar',
          error.message || 'No se pudo reactivar el cliente.'
        );
      }
    } finally {
      setConfirmDialog({
        open: false,
        title: '',
        message: '',
        type: null,
        items: null
      });
    }
  };

  const handleCancelDelete = () => {
    setConfirmDialog({
      open: false,
      title: '',
      message: '',
      type: null,
      items: null
    });
  };

  const handleReactivateCustomer = (customer) => {
    if (!hasPermission('CUSTOMERS_EDIT')) {
      if (window.uiAlert?.warning) {
        window.uiAlert.warning('Sin permisos', 'No tienes permiso para reactivar clientes.');
      }
      return;
    }

    setConfirmDialog({
      open: true,
      title: 'Reactivar Cliente',
      message: `¿Estás seguro de reactivar la cuenta del cliente "${customer.name}"? El cliente podrá volver a acceder al catálogo.`,
      type: 'reactivate',
      items: [customer]
    });
  };


  // Render custom actions
  const renderActions = (item) => {
    // Clientes del sistema no pueden ser editados ni eliminados
    if (item.isSystem) {
      return (
        <div className={styles.rowActions} data-no-row-click>
          <PermissionGate permission="CUSTOMERS_VIEW">
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleViewCustomer(item);
              }}
              className={`${styles.actionButton} ${styles.viewButton}`}
              title="Ver Detalles"
            >
              <Eye size={16} />
            </button>
          </PermissionGate>
        </div>
      );
    }

    // Clientes del catálogo no pueden ser editados (pero sí eliminados si se requiere)
    const isCatalogCustomer = !!item.auth;
    const isDeleted = !!item.deletedAt;

    return (
      <div className={styles.rowActions} data-no-row-click>
        <PermissionGate permission="CUSTOMERS_VIEW">
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleViewCustomer(item);
            }}
            className={`${styles.actionButton} ${styles.viewButton}`}
            title="Ver Detalles"
          >
            <Eye size={16} />
          </button>
        </PermissionGate>
        {!isCatalogCustomer && (
          <PermissionGate permission="CUSTOMERS_EDIT">
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleEditCustomer(item);
              }}
              className={styles.actionButton}
              title="Editar"
            >
              <Edit size={16} />
            </button>
          </PermissionGate>
        )}
        {/* Mostrar botón de reactivar solo para clientes del catálogo que están eliminados */}
        {isCatalogCustomer && isDeleted && (
          <PermissionGate permission="CUSTOMERS_EDIT">
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleReactivateCustomer(item);
              }}
              className={`${styles.actionButton} ${styles.reactivateButton}`}
              title="Reactivar Cuenta"
            >
              <RotateCcw size={16} />
            </button>
          </PermissionGate>
        )}
        {!isDeleted && (
          <PermissionGate permission="CUSTOMERS_DELETE">
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleDeleteCustomer(item);
              }}
              className={`${styles.actionButton} ${styles.deleteAction}`}
              title="Eliminar"
            >
              <Trash2 size={16} />
            </button>
          </PermissionGate>
        )}
      </div>
    );
  };


  return (
    <PermissionGate permission="CUSTOMERS_VIEW">
      <div className={styles.container}>
        {/* Mostrar error si existe */}
        {error && (
          <div className={styles.errorBanner}>
            Error al cargar clientes: {error}
          </div>
        )}

        {/* KPIs Section */}
        <div className={styles.kpisSection}>
          <h2 className={styles.sectionTitle}>Resumen de Clientes</h2>
          <KPIsSlide kpis={kpis} size="md" loading={loading} />
        </div>

        {/* Customers Table */}
        <DataTable
          data={displayCustomers}
          columns={columns}
          title="Gestión de Clientes"
          subtitle="Administra la base de datos de clientes"
          filters={filters}
          onAdd={hasPermission('CUSTOMERS_CREATE') ? handleAddCustomer : undefined}
          onBulkDelete={hasPermission('CUSTOMERS_DELETE') ? handleBulkDelete : undefined}
          addButtonText="Agregar Cliente"
          renderActions={renderActions}
          enableSearch={true}
          searchPlaceholder="Buscar clientes por nombre, email o teléfono..."
          emptyMessage="No hay clientes registrados en el sistema"
          loading={loading}
          infiniteScroll={true}
          itemKey="id"
          enableSelection={hasPermission('CUSTOMERS_DELETE')}
          clearSelection={clearSelection}
          onRowClick={handleViewCustomer}
        />
        <ConfirmDialog
          open={confirmDialog.open}
          title={confirmDialog.title}
          message={confirmDialog.message}
          onConfirm={handleConfirmDelete}
          onCancel={handleCancelDelete}
          variant={confirmDialog.type === 'reactivate' ? 'warning' : 'danger'}
        />
      </div>
    </PermissionGate>
  );
};

export default CustomersList;

