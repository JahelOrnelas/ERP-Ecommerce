'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Truck, TrendingUp, UserPlus, Edit, Trash2, Plus, Eye } from 'lucide-react';
import KPIsSlide from '../../UI/KPIsSlide/KPIsSlide';
import DataTable from '../../Tabla/DataTable';
import Avatar from '../../UI/Avatar/Avatar';
import PermissionGate from '../../UI/PermissionGate/PermissionGate';
import ConfirmDialog from '../../UI/ConfirmDialog/ConfirmDialog';
import ModuleAccessDenied from '../../UI/ModuleAccessDenied/ModuleAccessDenied';
import { useSuppliers } from '../../../hooks/useSuppliers';
import { usePermissions } from '../../../hooks/usePermissions';
import { useNavigationContext } from '../../MenuLayout/context/NavigationContext';
import styles from './SuppliersList.module.css';

const SuppliersList = () => {
  const { hasPermission } = usePermissions();
  const navigation = useNavigationContext();
  const [clearSelection, setClearSelection] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState({
    open: false,
    title: '',
    message: '',
    type: null, // 'single' o 'bulk'
    items: null
  });

  // Usar el hook de proveedores
  const {
    suppliers,
    loading,
    error,
    deleteSupplier,
    bulkDeleteSuppliers,
    refetch
  } = useSuppliers({ autoFetch: true });

  // Escuchar eventos de actualización de proveedores
  useEffect(() => {
    const handleSuppliersUpdated = () => {
      refetch();
    };

    window.addEventListener('suppliersUpdated', handleSuppliersUpdated);
    return () => {
      window.removeEventListener('suppliersUpdated', handleSuppliersUpdated);
    };
  }, [refetch]);

  // Detectar 403 en el error
  useEffect(() => {
    if (error) {
      // Verificar si el error tiene status 403 o contiene mensaje de módulo bloqueado
      if ((error.status === 403) || (typeof error === 'string' && error.includes('no está disponible en tu plan'))) {
        setAccessDenied(true);
      }
    }
  }, [error]);

  // Usar todos los proveedores
  const displaySuppliers = suppliers;

  // Calcular KPIs
  const kpis = useMemo(() => {
    const totalSuppliers = displaySuppliers.length;
    const activeSuppliers = displaySuppliers.filter(s => !s.deletedAt && s.status === 'ACTIVE').length;

    // Calcular total de compras de todos los proveedores
    const totalPurchases = displaySuppliers.reduce((sum, supplier) => {
      return sum + (parseFloat(supplier.totalPurchases || 0));
    }, 0);

    // Calcular proveedores nuevos del mes actual
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const newSuppliersThisMonth = displaySuppliers.filter(s => {
      const createdAt = new Date(s.createdAt);
      return createdAt >= startOfMonth;
    }).length;

    return [
      {
        label: 'Total de Proveedores',
        value: totalSuppliers,
        icon: <Truck size={28} />,
        color: 'primary',
        subtitle: `${activeSuppliers} activos`
      },
      {
        label: 'Total de Compras',
        value: `$${totalPurchases.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        icon: <TrendingUp size={28} />,
        color: 'success',
        subtitle: 'Todos los proveedores'
      },
      {
        label: 'Proveedores Nuevos',
        value: newSuppliersThisMonth,
        icon: <UserPlus size={28} />,
        color: 'info',
        subtitle: 'Este mes'
      }
    ];
  }, [displaySuppliers]);

  // Configuración de columnas
  const columns = [
    {
      key: 'supplier',
      label: 'Proveedor',
      accessor: 'name',
      sortable: true,
      width: '35%',
      render: (value, item) => (
        <div className={styles.supplierCell}>
          <Avatar
            src={null}
            name={value}
            size="md"
            variant="circle"
          />
          <div className={styles.supplierInfo}>
            <div className={styles.supplierNameRow}>
              <span className={styles.supplierName}>{value}</span>
              {item.status === 'ACTIVE' && (
                <span className={styles.activeBadge}>Activo</span>
              )}
            </div>
            <span className={styles.supplierEmail}>{item.email || 'Sin email'}</span>
            {item.contactName && (
              <span className={styles.contactName}>Contacto: {item.contactName}</span>
            )}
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
      key: 'totalPurchases',
      label: 'Total de Compras',
      accessor: 'totalPurchases',
      sortable: true,
      align: 'right',
      width: '20%',
      render: (value) => {
        const purchases = parseFloat(value || 0);
        return (
          <span className={styles.totalPurchases}>
            ${purchases.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        );
      }
    },
    {
      key: 'status',
      label: 'Estatus',
      accessor: 'status',
      sortable: true,
      align: 'center',
      width: '15%',
      render: (value, item) => {
        const isActive = !item.deletedAt && value === 'ACTIVE';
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
        const isActive = !item.deletedAt && item.status === 'ACTIVE';
        return value === 'active' ? isActive : !isActive;
      }
    }
  ];

  const handleAddSupplier = () => {
    if (!hasPermission('SUPPLIERS_CREATE')) {
      if (window.uiAlert?.warning) {
        window.uiAlert.warning('Sin permisos', 'No tienes permiso para crear proveedores.');
      }
      return;
    }
    navigation.navegarAPantallaPorId('supplier-form', { mode: 'create' });
  };

  const handleEditSupplier = (supplier) => {
    if (!hasPermission('SUPPLIERS_EDIT')) {
      if (window.uiAlert?.warning) {
        window.uiAlert.warning('Sin permisos', 'No tienes permiso para editar proveedores.');
      }
      return;
    }
    navigation.navegarAPantallaPorId('supplier-form', { 
      mode: 'edit', 
      supplierId: supplier.id 
    });
  };

  const handleDeleteSupplier = (supplier) => {
    if (!hasPermission('SUPPLIERS_DELETE')) {
      if (window.uiAlert?.warning) {
        window.uiAlert.warning('Sin permisos', 'No tienes permiso para eliminar proveedores.');
      }
      return;
    }
    setConfirmDialog({
      open: true,
      title: 'Eliminar Proveedor',
      message: `¿Estás seguro de eliminar el proveedor "${supplier.name}"? Esta acción no se puede deshacer.`,
      type: 'single',
      items: [supplier]
    });
  };

  const handleBulkDelete = (selectedSuppliers) => {
    if (!hasPermission('SUPPLIERS_DELETE')) {
      if (window.uiAlert?.warning) {
        window.uiAlert.warning('Sin permisos', 'No tienes permiso para eliminar proveedores.');
      }
      return;
    }
    setConfirmDialog({
      open: true,
      title: 'Eliminar Proveedores',
      message: `¿Estás seguro de eliminar ${selectedSuppliers.length} proveedores seleccionados? Esta acción no se puede deshacer.`,
      type: 'bulk',
      items: selectedSuppliers
    });
  };

  const handleViewSupplier = (supplier) => {
    // Por ahora no hay SupplierDetails, pero se puede agregar en el futuro
    // navigation.navegarAPantallaPorId('supplier-details', { supplierId: supplier.id });
  };

  const handleConfirmDelete = async () => {
    try {
      const { type, items } = confirmDialog;

      if (type === 'single') {
        await deleteSupplier(items[0].id);
      } else if (type === 'bulk') {
        const supplierIds = items.map(s => s.id);
        const result = await bulkDeleteSuppliers(supplierIds);

        // Mostrar información sobre proveedores que no se pudieron eliminar
        if (result.results.failed.length > 0) {
          const failedNames = result.results.failed.map(f => f.name || f.id).join(', ');
          console.warn(`No se pudieron eliminar: ${failedNames}`);
        }

        // Limpiar selección después de eliminar
        setClearSelection(true);
        setTimeout(() => setClearSelection(false), 100);
      }
    } catch (error) {
      console.error('Error deleting suppliers:', error);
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

  // Render custom actions
  const renderActions = (item) => {
    return (
      <div className={styles.rowActions}>
        <PermissionGate permission="SUPPLIERS_VIEW">
          <button
            onClick={() => handleViewSupplier(item)}
            className={`${styles.actionButton} ${styles.viewButton}`}
            title="Ver Detalles"
          >
            <Eye size={16} />
          </button>
        </PermissionGate>
        <PermissionGate permission="SUPPLIERS_EDIT">
          <button
            onClick={() => handleEditSupplier(item)}
            className={styles.actionButton}
            title="Editar"
          >
            <Edit size={16} />
          </button>
        </PermissionGate>
        <PermissionGate permission="SUPPLIERS_DELETE">
          <button
            onClick={() => handleDeleteSupplier(item)}
            className={`${styles.actionButton} ${styles.deleteAction}`}
            title="Eliminar"
          >
            <Trash2 size={16} />
          </button>
        </PermissionGate>
      </div>
    );
  };

  // Mostrar mensaje de acceso denegado si el módulo está bloqueado
  if (accessDenied) {
    return (
      <ModuleAccessDenied
        moduleName="Módulo de Compras"
        message={error || 'El módulo de compras no está disponible en tu plan actual.'}
        moduleCode="PURCHASES_ENABLED"
      />
    );
  }


  return (
    <PermissionGate permission="SUPPLIERS_VIEW">
      <div className={styles.container}>
        {/* Mostrar error si existe (pero no si es 403, ya que se muestra ModuleAccessDenied) */}
        {error && !accessDenied && (
          <div className={styles.errorBanner}>
            Error al cargar proveedores: {error}
          </div>
        )}

        {/* KPIs Section */}
        <div className={styles.kpisSection}>
          <h2 className={styles.sectionTitle}>Resumen de Proveedores</h2>
          <KPIsSlide kpis={kpis} size="md" loading={loading} />
        </div>

        {/* Suppliers Table */}
        <DataTable
          data={displaySuppliers}
          columns={columns}
          title="Gestión de Proveedores"
          subtitle="Administra la base de datos de proveedores"
          filters={filters}
          onAdd={hasPermission('SUPPLIERS_CREATE') ? handleAddSupplier : undefined}
          onBulkDelete={hasPermission('SUPPLIERS_DELETE') ? handleBulkDelete : undefined}
          addButtonText="Agregar Proveedor"
          renderActions={renderActions}
          enableSearch={true}
          searchPlaceholder="Buscar proveedores por nombre, email, teléfono o contacto..."
          emptyMessage="No hay proveedores registrados en el sistema"
          loading={loading}
          infiniteScroll={true}
          itemKey="id"
          enableSelection={hasPermission('SUPPLIERS_DELETE')}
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
    </PermissionGate>
  );
};

export default SuppliersList;

