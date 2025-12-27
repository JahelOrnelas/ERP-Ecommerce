'use client';

import React, { useState, useMemo } from 'react';
import { Package, TrendingUp, DollarSign, Users, Edit, Trash2, Plus, CheckCircle, XCircle, CreditCard, RefreshCw, Power } from 'lucide-react';
import KPIsSlide from '../../UI/KPIsSlide/KPIsSlide';
import DataTable from '../../Tabla/DataTable';
import Avatar from '../../UI/Avatar/Avatar';
import ConfirmDialog from '../../UI/ConfirmDialog/ConfirmDialog';
import PlanForm from './PlanForm';
import { usePlans } from '../../../hooks/usePlans';
import styles from './PlansList.module.css';

const PlansList = () => {
  const [showForm, setShowForm] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [clearSelection, setClearSelection] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState({
    open: false,
    title: '',
    message: '',
    type: null, // 'single', 'bulk' o 'sync'
    items: null,
    action: null // Función a ejecutar al confirmar
  });
  const [syncingPlanId, setSyncingPlanId] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);
  const [confirmDialogLoading, setConfirmDialogLoading] = useState(false);

  // Usar el hook de planes
  const {
    plans,
    loading,
    error,
    deletePlan,
    syncPlanWithStripe,
    togglePlanActive,
    getPlan,
    refetch
  } = usePlans({ autoFetch: true });

  // Usar todos los planes
  const displayPlans = plans;

  // Calcular KPIs
  const kpis = useMemo(() => {
    const totalPlans = displayPlans.length;
    const monthlyPlans = displayPlans.filter(p => p.billingCycle === 'MONTHLY').length;
    const annualPlans = displayPlans.filter(p => p.billingCycle === 'ANNUAL').length;

    // Calcular total de suscripciones activas
    const totalActiveSubscriptions = displayPlans.reduce((total, plan) => {
      return total + (plan._count?.subscriptions || 0);
    }, 0);

    // Calcular ingresos potenciales mensuales
    const monthlyRevenue = displayPlans.reduce((total, plan) => {
      const planPrice = parseFloat(plan.price || 0);
      const monthlyPrice = plan.billingCycle === 'MONTHLY'
        ? planPrice
        : planPrice / 12;
      const subscriptions = plan._count?.subscriptions || 0;
      return total + (monthlyPrice * subscriptions);
    }, 0);

    // Calcular planes con más suscripciones
    const mostPopularPlan = displayPlans.reduce((max, plan) => {
      const subscriptions = plan._count?.subscriptions || 0;
      const maxSubscriptions = max._count?.subscriptions || 0;
      return subscriptions > maxSubscriptions ? plan : max;
    }, displayPlans[0] || {});

    // Calcular planes nuevos del mes actual
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const newPlansThisMonth = displayPlans.filter(p => {
      const createdAt = new Date(p.createdAt);
      return createdAt >= startOfMonth;
    }).length;

    return [
      {
        label: 'Total de Planes',
        value: totalPlans,
        icon: <Package size={28} />,
        color: 'primary',
        subtitle: `${monthlyPlans} mensuales, ${annualPlans} anuales`
      },
      {
        label: 'Suscripciones Activas',
        value: totalActiveSubscriptions,
        icon: <Users size={28} />,
        color: 'success',
        subtitle: 'Tenants suscritos'
      },
      {
        label: 'Ingresos Mensuales',
        value: `$${monthlyRevenue.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        icon: <DollarSign size={28} />,
        color: 'success',
        subtitle: 'Recurrentes'
      },
      {
        label: 'Plan Más Popular',
        value: mostPopularPlan._count?.subscriptions || 0,
        icon: <TrendingUp size={28} />,
        color: 'info',
        subtitle: mostPopularPlan.name || 'N/A'
      },
      {
        label: 'Nuevos Este Mes',
        value: newPlansThisMonth,
        icon: <CheckCircle size={28} />,
        color: 'info',
        subtitle: 'Planes creados'
      }
    ];
  }, [displayPlans]);

  // Configuración de columnas
  const columns = [
    {
      key: 'plan',
      label: 'Plan',
      accessor: 'name',
      sortable: true,
      width: '22%',
      render: (value, item) => (
        <div className={styles.planCell}>
          <Avatar
            src={null}
            name={value}
            size="md"
            variant="rounded"
          />
          <div className={styles.planInfo}>
            <span className={styles.planName}>{value}</span>
            <span className={styles.planCode}>{item.code}</span>
          </div>
        </div>
      )
    },
    {
      key: 'price',
      label: 'Precio',
      accessor: 'price',
      sortable: true,
      align: 'right',
      width: '15%',
      render: (value, item) => {
        const price = parseFloat(value || 0);
        const cycle = item.billingCycle === 'MONTHLY' ? '/mes' : '/año';
        const monthlyPrice = item.billingCycle === 'MONTHLY'
          ? price
          : price / 12;

        return (
          <div className={styles.priceCell}>
            <span className={styles.price}>
              ${price.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              <span className={styles.billingCycle}>{cycle}</span>
            </span>
            {item.billingCycle === 'ANNUAL' && (
              <span className={styles.monthlyEquivalent}>
                (${monthlyPrice.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/mes)
              </span>
            )}
          </div>
        );
      }
    },
    {
      key: 'billingCycle',
      label: 'Ciclo',
      accessor: 'billingCycle',
      sortable: true,
      align: 'center',
      width: '12%',
      render: (value) => {
        const label = value === 'MONTHLY' ? 'Mensual' : 'Anual';
        const badgeClass = value === 'MONTHLY' ? styles.monthly : styles.annual;
        return (
          <span className={`${styles.cycleBadge} ${badgeClass}`}>
            {label}
          </span>
        );
      }
    },
    {
      key: 'subscriptions',
      label: 'Suscripciones',
      accessor: '_count',
      sortable: false,
      align: 'center',
      width: '14%',
      render: (value) => {
        const count = value?.subscriptions || 0;
        return (
          <div className={styles.subscriptionsCell}>
            <Users size={16} className={styles.subscriptionIcon} />
            <span className={styles.subscriptionCount}>{count}</span>
            <span className={styles.subscriptionLabel}>activas</span>
          </div>
        );
      }
    },
    {
      key: 'status',
      label: 'Estatus',
      accessor: 'isActive',
      sortable: true,
      align: 'left',
      width: '18%',
      render: (value, item) => {
        const isActive = item.isActive !== undefined ? item.isActive : true;
        const isSyncedWithStripe = !!item.stripeProductId;

        return (
          <div className={styles.statusCell}>
            {/* Badge de estado del plan */}
            <span className={`${styles.statusBadge} ${isActive ? styles.statusActive : styles.statusInactive}`}>
              {isActive ? (
                <>
                  <CheckCircle size={14} />
                  <span>Activo</span>
                </>
              ) : (
                <>
                  <XCircle size={14} />
                  <span>Inactivo</span>
                </>
              )}
            </span>

            {/* Badge de sincronización con Stripe */}
            {isSyncedWithStripe && (
              <span className={`${styles.statusBadge} ${styles.statusStripe}`}>
                <CreditCard size={14} />
                <span>Stripe</span>
              </span>
            )}
          </div>
        );
      }
    },
    {
      key: 'createdAt',
      label: 'Fecha Creación',
      accessor: 'createdAt',
      sortable: true,
      align: 'left',
      width: '14%',
      render: (value) => {
        const date = new Date(value);
        return (
          <span className={styles.date}>
            {date.toLocaleDateString('es-MX', {
              year: 'numeric',
              month: 'short',
              day: 'numeric'
            })}
          </span>
        );
      }
    }
  ];

  // Configuración de filtros
  const filters = [
    {
      key: 'billingCycle',
      label: 'Ciclo de Facturación',
      type: 'select',
      options: [
        { value: 'MONTHLY', label: 'Mensual' },
        { value: 'ANNUAL', label: 'Anual' }
      ],
      filterFunction: (item, value) => {
        if (!value) return true;
        return item.billingCycle === value;
      }
    }
  ];

  const handleAddPlan = () => {
    setEditingPlan(null);
    setShowForm(true);
  };

  const handleEditPlan = async (plan) => {
    // Recargar el plan desde el servidor para obtener los datos más actualizados
    try {
      const updatedPlan = await getPlan(plan.id);
      if (updatedPlan) {
        setEditingPlan(updatedPlan);
      } else {
        setEditingPlan(plan);
      }
    } catch (err) {
      console.error('Error al cargar plan:', err);
      setEditingPlan(plan);
    }
    setShowForm(true);
  };

  const handleDeletePlan = (plan) => {
    setConfirmDialog({
      open: true,
      title: 'Eliminar Plan',
      message: `¿Estás seguro de eliminar el plan "${plan.name}"? Esta acción no se puede deshacer.`,
      type: 'single',
      items: [plan],
      action: null
    });
  };

  const handleFormBack = () => {
    setShowForm(false);
    setEditingPlan(null);
    refetch();
  };


  const handleConfirmDelete = async () => {
    // Prevenir múltiples clics
    if (confirmDialogLoading) return;

    setConfirmDialogLoading(true);
    try {
      const { type, items, action } = confirmDialog;

      if (type === 'sync' && action) {
        // Ejecutar acción de sincronización
        await action();
      } else if (type === 'single' && items && items.length > 0) {
        await deletePlan(items[0].id);
        setSuccessMessage(`Plan "${items[0].name}" eliminado exitosamente`);
        setTimeout(() => setSuccessMessage(null), 5000);
      }

      // Cerrar el diálogo solo si todo salió bien
      setConfirmDialog({
        open: false,
        title: '',
        message: '',
        type: null,
        items: null,
        action: null
      });
    } catch (error) {
      console.error('Error executing action:', error);
      setErrorMessage(error.message || 'Error al ejecutar la acción');
      setTimeout(() => setErrorMessage(null), 5000);
      // Cerrar el diálogo incluso si hay error
      setConfirmDialog({
        open: false,
        title: '',
        message: '',
        type: null,
        items: null,
        action: null
      });
    } finally {
      setConfirmDialogLoading(false);
    }
  };

  const handleCancelDelete = () => {
    if (confirmDialogLoading) return; // Prevenir cancelar mientras se procesa

    setConfirmDialog({
      open: false,
      title: '',
      message: '',
      type: null,
      items: null,
      action: null
    });
    setSyncingPlanId(null);
    setConfirmDialogLoading(false);
  };

  const handleSyncWithStripe = (plan) => {
    setSyncingPlanId(plan.id);
    setConfirmDialog({
      open: true,
      title: 'Sincronizar Plan con Stripe',
      message: `¿Estás seguro de sincronizar el plan "${plan.name}" con Stripe?\n\nEsta acción creará el plan en Stripe y no se puede deshacer. Una vez sincronizado, el plan no podrá ser eliminado.`,
      type: 'sync',
      items: [plan],
      action: async () => {
        try {
          await syncPlanWithStripe(plan.id);
          // El hook ya recarga la lista automáticamente
          setSuccessMessage(`Plan "${plan.name}" sincronizado exitosamente con Stripe`);
          // Ocultar mensaje después de 5 segundos
          setTimeout(() => setSuccessMessage(null), 5000);
        } catch (err) {
          console.error('Error syncing plan:', err);
          // El error ya se maneja en el hook
        } finally {
          setSyncingPlanId(null);
        }
      }
    });
  };

  const handleToggleActive = async (plan) => {
    try {
      const newActiveState = !plan.isActive;
      await togglePlanActive(plan.id, newActiveState);
      setSuccessMessage(`Plan "${plan.name}" ${newActiveState ? 'habilitado' : 'deshabilitado'} exitosamente`);
      setTimeout(() => setSuccessMessage(null), 5000);
    } catch (err) {
      console.error('Error toggling plan active:', err);
      // El error ya se maneja en el hook
    }
  };

  // Render custom actions
  const renderActions = (item) => {
    const subscriptionCount = item._count?.subscriptions || 0;
    const canDelete = subscriptionCount === 0; // Solo se puede borrar si no tiene suscriptores
    const isSyncedWithStripe = !!item.stripeProductId;
    const isSyncing = syncingPlanId === item.id;
    const isActive = item.isActive !== undefined ? item.isActive : true;

    return (
      <div className={styles.rowActions}>
        <button
          onClick={() => handleEditPlan(item)}
          className={styles.actionButton}
          title="Editar"
        >
          <Edit size={16} />
        </button>
        {!isSyncedWithStripe && (
          <button
            onClick={() => handleSyncWithStripe(item)}
            className={`${styles.actionButton} ${styles.syncButton}`}
            title="Sincronizar con Stripe"
            disabled={isSyncing || loading}
          >
            <RefreshCw size={16} className={isSyncing ? styles.spinning : ''} />
          </button>
        )}
        <button
          onClick={() => handleToggleActive(item)}
          className={`${styles.actionButton} ${isActive ? styles.activeButton : styles.inactiveButton}`}
          title={isActive ? 'Deshabilitar Plan' : 'Habilitar Plan'}
          disabled={loading}
        >
          <Power size={16} />
        </button>
        {canDelete && (
          <button
            onClick={() => handleDeletePlan(item)}
            className={`${styles.actionButton} ${styles.deleteAction}`}
            title="Eliminar"
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>
    );
  };

  // Si está mostrando el formulario, renderizarlo
  if (showForm) {
    return (
      <PlanForm
        plan={editingPlan}
        onBack={handleFormBack}
        onSave={handleFormBack}
      />
    );
  }

  return (
    <div className={styles.container}>
      {/* Mostrar error si existe */}
      {error && (
        <div className={styles.errorBanner}>
          Error al cargar planes: {error}
        </div>
      )}

      {/* Mostrar mensaje de éxito si existe */}
      {successMessage && (
        <div className={styles.successBanner}>
          {successMessage}
        </div>
      )}

      {/* Mostrar mensaje de error si existe */}
      {errorMessage && (
        <div className={styles.errorBanner}>
          {errorMessage}
        </div>
      )}

      {/* KPIs Section */}
      <div className={styles.kpisSection}>
        <h2 className={styles.sectionTitle}>Resumen de Planes</h2>
        <KPIsSlide kpis={kpis} size="md" loading={loading} />
      </div>

      {/* Plans Table */}
      <DataTable
        data={displayPlans}
        columns={columns}
        title="Gestión de Planes"
        subtitle="Administra los planes disponibles para suscripción"
        filters={filters}
        onAdd={handleAddPlan}
        addButtonText="Agregar Plan"
        renderActions={renderActions}
        enableSearch={true}
        searchPlaceholder="Buscar planes por nombre, código o características..."
        emptyMessage="No hay planes registrados en el sistema"
        loading={loading}
        infiniteScroll={true}
        itemKey="id"
        enableSelection={false}
        clearSelection={clearSelection}
      />
      <ConfirmDialog
        open={confirmDialog.open}
        title={confirmDialog.title}
        message={confirmDialog.message}
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
        loading={confirmDialogLoading}
        variant={
          confirmDialog.type === 'sync'
            ? 'warning'
            : confirmDialog.title === 'No se puede eliminar'
              ? 'warning'
              : 'danger'
        }
      />
    </div>
  );
};

export default PlansList;

