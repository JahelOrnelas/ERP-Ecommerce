'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { ShoppingBag, TrendingUp, DollarSign, Trash2, Plus, Eye } from 'lucide-react';
import KPIsSlide from '../../UI/KPIsSlide/KPIsSlide';
import DataTable from '../../Tabla/DataTable';
import Avatar from '../../UI/Avatar/Avatar';
import PermissionGate from '../../UI/PermissionGate/PermissionGate';
import ConfirmDialog from '../../UI/ConfirmDialog/ConfirmDialog';
import ModuleAccessDenied from '../../UI/ModuleAccessDenied/ModuleAccessDenied';
import PurchasesForm from './PurchasesForm';
import { usePurchases } from '../../../hooks/usePurchases';
import { usePermissions } from '../../../hooks/usePermissions';
import styles from './PurchasesList.module.css';

const PurchasesList = () => {
  const { hasPermission } = usePermissions();
  const [showForm, setShowForm] = useState(false);
  const [selectedPurchase, setSelectedPurchase] = useState(null);
  const [showPurchaseDetails, setShowPurchaseDetails] = useState(false);
  const [clearSelection, setClearSelection] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState({
    open: false,
    title: '',
    message: '',
    type: null, // 'single' o 'bulk'
    items: null
  });

  // Usar el hook de compras
  const {
    purchases,
    loading,
    error,
    deletePurchase,
    bulkDeletePurchases,
    refetch
  } = usePurchases({ autoFetch: true });

  // Detectar 403 en el error
  useEffect(() => {
    if (error) {
      // Verificar si el error tiene status 403 o contiene mensaje de módulo bloqueado
      if ((error.status === 403) || (typeof error === 'string' && error.includes('no está disponible en tu plan'))) {
        setAccessDenied(true);
      }
    }
  }, [error]);

  // Usar todas las compras
  const displayPurchases = purchases;

  // Calcular KPIs
  const kpis = useMemo(() => {
    const totalPurchases = displayPurchases.length;
    const totalSpent = displayPurchases.reduce((sum, purchase) => {
      return sum + parseFloat(purchase.total?.toString() || 0);
    }, 0);

    // Calcular compras del mes actual
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const purchasesThisMonth = displayPurchases.filter(p => {
      const purchaseDate = new Date(p.purchaseDate);
      return purchaseDate >= startOfMonth;
    }).length;

    const totalSpentThisMonth = displayPurchases
      .filter(p => {
        const purchaseDate = new Date(p.purchaseDate);
        return purchaseDate >= startOfMonth;
      })
      .reduce((sum, purchase) => {
        return sum + parseFloat(purchase.total?.toString() || 0);
      }, 0);

    return [
      {
        label: 'Total de Compras',
        value: totalPurchases,
        icon: <ShoppingBag size={28} />,
        color: 'primary',
        subtitle: 'Registradas en el sistema'
      },
      {
        label: 'Total Gastado',
        value: `$${totalSpent.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        icon: <DollarSign size={28} />,
        color: 'success',
        subtitle: 'Todas las compras'
      },
      {
        label: 'Compras del Mes',
        value: purchasesThisMonth,
        icon: <TrendingUp size={28} />,
        color: 'info',
        subtitle: `$${totalSpentThisMonth.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} gastado`
      }
    ];
  }, [displayPurchases]);

  // Función para obtener el texto del estatus
  const getStatusLabel = (status) => {
    const statusLabels = {
      DRAFT: 'Borrador',
      PENDING: 'Pendiente',
      RECEIVED: 'Completada',
      CANCELED: 'Cancelada',
      RETURNED: 'Devuelta'
    };
    return statusLabels[status] || status;
  };

  // Función para obtener el className del estatus
  const getStatusClassName = (status) => {
    const statusClasses = {
      DRAFT: styles.statusDraft,
      PENDING: styles.statusPending,
      RECEIVED: styles.statusReceived,
      CANCELED: styles.statusCanceled,
      RETURNED: styles.statusReturned
    };
    return statusClasses[status] || styles.statusDraft;
  };

  // Función para formatear fecha en formato legible
  const formatHumanDate = (dateString) => {
    const date = new Date(dateString);

    // Formatear fecha completa
    const day = date.getDate();
    const monthNames = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];
    const month = monthNames[date.getMonth()];
    const year = date.getFullYear();

    // Mostrar formato: "4 de Noviembre de 2025"
    return `${day} de ${month} de ${year}`;
  };

  // Configuración de columnas
  const columns = [
    {
      key: 'purchaseNumber',
      label: 'Compra',
      accessor: 'purchaseNumber',
      sortable: true,
      width: '15%',
      render: (value) => (
        <span className={styles.purchaseNumberBadge}>{value}</span>
      )
    },
    {
      key: 'supplier',
      label: 'Proveedor',
      accessor: 'supplier',
      sortable: true,
      width: '25%',
      render: (value, item) => (
        <div className={styles.supplierCell}>
          <Avatar
            src={null}
            name={item.supplier?.name || 'Sin proveedor'}
            size="sm"
            variant="circle"
          />
          <div className={styles.supplierInfo}>
            <span className={styles.supplierName}>{item.supplier?.name || 'Sin proveedor'}</span>
            {item.supplier?.email && (
              <span className={styles.supplierEmail}>{item.supplier.email}</span>
            )}
          </div>
        </div>
      )
    },
    {
      key: 'total',
      label: 'Total de la Compra',
      accessor: 'total',
      sortable: true,
      align: 'right',
      width: '15%',
      render: (value) => {
        const total = parseFloat(value?.toString() || 0);
        return (
          <span className={styles.total}>
            ${total.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        );
      }
    },
    {
      key: 'totalProducts',
      label: 'Total de Productos',
      accessor: 'totalProducts',
      sortable: true,
      align: 'center',
      width: '15%',
      render: (value, item) => {
        const totalProducts = item.totalProducts || 0;
        const totalQuantity = item.totalQuantity || 0;
        return (
          <div className={styles.productsInfo}>
            <span className={styles.productsCount}>{totalProducts} productos</span>
            <span className={styles.productsQuantity}>{totalQuantity.toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} unidades</span>
          </div>
        );
      }
    },
    {
      key: 'purchaseDate',
      label: 'Fecha',
      accessor: 'purchaseDate',
      sortable: true,
      width: '15%',
      render: (value) => {
        return (
          <div className={styles.dateCell}>
            <div className={styles.dateValue}>
              {formatHumanDate(value)}
            </div>
          </div>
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
      render: (value) => (
        <span className={`${styles.statusBadge} ${getStatusClassName(value)}`}>
          {getStatusLabel(value)}
        </span>
      )
    }
  ];

  // Configuración de filtros
  const filters = [
    {
      key: 'status',
      label: 'Estado',
      type: 'select',
      options: [
        { value: '', label: 'Todos' },
        { value: 'DRAFT', label: 'Borrador' },
        { value: 'PENDING', label: 'Pendiente' },
        { value: 'RECEIVED', label: 'Completada' },
        { value: 'CANCELED', label: 'Cancelada' },
        { value: 'RETURNED', label: 'Devuelta' }
      ],
      filterFunction: (item, value) => {
        if (!value) return true;
        return item.status === value;
      }
    }
  ];

  const handleAddPurchase = () => {
    if (!hasPermission('PURCHASES_CREATE')) {
      if (window.uiAlert?.warning) {
        window.uiAlert.warning('Sin permisos', 'No tienes permiso para crear compras.');
      }
      return;
    }
    setShowForm(true);
  };

  const handleCancelPurchase = (purchase) => {
    if (!hasPermission('PURCHASES_DELETE')) {
      if (window.uiAlert?.warning) {
        window.uiAlert.warning('Sin permisos', 'No tienes permiso para cancelar compras.');
      }
      return;
    }
    
    // Solo permitir cancelar compras con estatus RECEIVED
    if (purchase.status !== 'RECEIVED') {
      if (window.uiAlert?.warning) {
        window.uiAlert.warning('No se puede cancelar', 'Solo se pueden cancelar compras con estatus Completada.');
      }
      return;
    }

    setConfirmDialog({
      open: true,
      title: 'Cancelar Compra',
      message: `¿Estás seguro de cancelar la compra "${purchase.purchaseNumber}"? Esta acción devolverá el stock de los productos y no se puede deshacer.`,
      type: 'single',
      items: [purchase]
    });
  };

  const handleBulkCancel = (selectedPurchases) => {
    if (!hasPermission('PURCHASES_DELETE')) {
      if (window.uiAlert?.warning) {
        window.uiAlert.warning('Sin permisos', 'No tienes permiso para cancelar compras.');
      }
      return;
    }
    
    // Filtrar solo compras con estatus RECEIVED
    const cancellablePurchases = selectedPurchases.filter(p => p.status === 'RECEIVED');

    if (cancellablePurchases.length === 0) {
      if (window.uiAlert?.warning) {
        window.uiAlert.warning('No se puede cancelar', 'Solo se pueden cancelar compras con estatus Completada.');
      }
      return;
    }

    if (cancellablePurchases.length < selectedPurchases.length) {
      if (window.uiAlert?.warning) {
        window.uiAlert.warning('Algunas compras no se pueden cancelar', `Solo ${cancellablePurchases.length} de ${selectedPurchases.length} compras seleccionadas pueden ser canceladas (deben tener estatus Completada).`);
      }
    }

    setConfirmDialog({
      open: true,
      title: 'Cancelar Compras',
      message: `¿Estás seguro de cancelar ${cancellablePurchases.length} compra(s) seleccionada(s)? Esta acción devolverá el stock de los productos y no se puede deshacer.`,
      type: 'bulk',
      items: cancellablePurchases
    });
  };

  const handleFormBack = () => {
    setShowForm(false);
    refetch();
  };

  const handleViewPurchase = (purchase) => {
    setSelectedPurchase(purchase);
    setShowPurchaseDetails(true);
  };

  const handleDetailsBack = () => {
    setShowPurchaseDetails(false);
    setSelectedPurchase(null);
  };

  const handleConfirmDelete = async () => {
    try {
      const { type, items } = confirmDialog;

      if (type === 'single') {
        await deletePurchase(items[0].id);
      } else if (type === 'bulk') {
        const purchaseIds = items.map(p => p.id);
        const result = await bulkDeletePurchases(purchaseIds);

        // Mostrar información sobre compras que no se pudieron cancelar
        if (result.results.failed.length > 0) {
          const failedNumbers = result.results.failed.map(f => f.purchaseNumber || f.id).join(', ');
          console.warn(`No se pudieron cancelar: ${failedNumbers}`);
        }

        // Limpiar selección después de cancelar
        setClearSelection(true);
        setTimeout(() => setClearSelection(false), 100);
      }
    } catch (error) {
      console.error('Error canceling purchases:', error);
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
    const canCancel = item.status === 'RECEIVED';
    const isCanceled = item.status === 'CANCELED';

    return (
      <div className={styles.rowActions}>
        <PermissionGate permission="PURCHASES_VIEW">
          <button
            onClick={() => handleViewPurchase(item)}
            className={`${styles.actionButton} ${styles.viewButton}`}
            title="Ver Detalles"
          >
            <Eye size={16} />
          </button>
        </PermissionGate>
        <PermissionGate permission="PURCHASES_DELETE">
          <button
            onClick={() => canCancel && handleCancelPurchase(item)}
            disabled={!canCancel}
            className={`${styles.actionButton} ${styles.deleteAction} ${!canCancel ? styles.disabled : ''}`}
            title={
              isCanceled
                ? 'Compra ya cancelada'
                : canCancel
                  ? 'Cancelar Compra'
                  : 'Solo se pueden cancelar compras con estatus Completada'
            }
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

  // Mostrar formulario si showForm es true
  if (showForm) {
    return (
      <PermissionGate permission="PURCHASES_CREATE">
        <PurchasesForm
          onBack={handleFormBack}
        />
      </PermissionGate>
    );
  }

  return (
    <PermissionGate permission="PURCHASES_VIEW">
      <div className={styles.container}>
        {/* Mostrar error si existe (pero no si es 403, ya que se muestra ModuleAccessDenied) */}
        {error && !accessDenied && (
          <div className={styles.errorBanner}>
            Error al cargar compras: {error}
          </div>
        )}

        {/* KPIs Section */}
        <div className={styles.kpisSection}>
          <h2 className={styles.sectionTitle}>Resumen de Compras</h2>
          <KPIsSlide kpis={kpis} size="md" loading={loading} />
        </div>

        {/* Purchases Table */}
        <DataTable
          data={displayPurchases}
          columns={columns}
          title="Gestión de Compras"
          subtitle="Administra todas las compras realizadas a proveedores"
          filters={filters}
          onAdd={hasPermission('PURCHASES_CREATE') ? handleAddPurchase : undefined}
          onBulkDelete={hasPermission('PURCHASES_DELETE') ? handleBulkCancel : undefined}
          addButtonText="Agregar Compra"
          renderActions={renderActions}
          enableSearch={true}
          searchPlaceholder="Buscar compras por número, proveedor..."
          emptyMessage="No hay compras registradas en el sistema"
          loading={loading}
          infiniteScroll={true}
          itemKey="id"
          enableSelection={hasPermission('PURCHASES_DELETE')}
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

export default PurchasesList;

