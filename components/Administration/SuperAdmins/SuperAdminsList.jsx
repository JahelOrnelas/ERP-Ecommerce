'use client';

import React, { useState, useMemo } from 'react';
import { User, TrendingUp, UserPlus, AlertCircle, Edit, Trash2, Plus, Power, PowerOff, Shield } from 'lucide-react';
import KPIsSlide from '../../UI/KPIsSlide/KPIsSlide';
import DataTable from '../../Tabla/DataTable';
import Avatar from '../../UI/Avatar/Avatar';
import ConfirmDialog from '../../UI/ConfirmDialog/ConfirmDialog';
import { useSuperAdmins } from '../../../hooks/useSuperAdmins';
import SuperAdminForm from './SuperAdminForm';
import styles from './SuperAdminsList.module.css';

const SuperAdminsList = () => {
  const [showForm, setShowForm] = useState(false);
  const [editingSuperAdmin, setEditingSuperAdmin] = useState(null);
  const [clearSelection, setClearSelection] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState({
    open: false,
    title: '',
    message: '',
    type: null, // 'single' o 'bulk'
    items: null
  });

  // Usar el hook de superadmins
  const {
    superAdmins,
    loading,
    error,
    deleteSuperAdmin,
    toggleSuperAdminStatus,
    refetch
  } = useSuperAdmins({ autoFetch: true });

  // Calcular KPIs
  const kpis = useMemo(() => {
    const totalSuperAdmins = superAdmins.length;
    const activeSuperAdmins = superAdmins.filter(u => u.status === 'ACTIVE').length;
    const suspendedSuperAdmins = superAdmins.filter(u => u.status === 'SUSPENDED').length;

    // Calcular superadmins nuevos del mes actual
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const newSuperAdminsThisMonth = superAdmins.filter(u => {
      const createdAt = new Date(u.createdAt);
      return createdAt >= startOfMonth;
    }).length;

    return [
      {
        label: 'Total de Superadmins',
        value: totalSuperAdmins,
        icon: <Shield size={28} />,
        color: 'primary',
        subtitle: `${activeSuperAdmins} activos`
      },
      {
        label: 'Superadmins Activos',
        value: activeSuperAdmins,
        icon: <TrendingUp size={28} />,
        color: 'success',
        subtitle: 'En funcionamiento'
      },
      {
        label: 'Superadmins Suspendidos',
        value: suspendedSuperAdmins,
        icon: <AlertCircle size={28} />,
        color: 'warning',
        subtitle: 'Requieren atención'
      },
      {
        label: 'Superadmins Nuevos',
        value: newSuperAdminsThisMonth,
        icon: <UserPlus size={28} />,
        color: 'info',
        subtitle: 'Este mes'
      }
    ];
  }, [superAdmins]);

  // Configuración de columnas
  const columns = [
    {
      key: 'user',
      label: 'Superadmin',
      accessor: 'displayName',
      sortable: true,
      width: '35%',
      render: (value, item) => (
        <div className={styles.userCell}>
          <Avatar
            src={null}
            name={value}
            size="md"
            variant="rounded"
          />
          <div className={styles.userInfo}>
            <span className={styles.userName}>{value}</span>
            <span className={styles.userEmail}>{item.email}</span>
          </div>
        </div>
      )
    },
    {
      key: 'status',
      label: 'Estado',
      accessor: 'status',
      sortable: true,
      align: 'center',
      width: '15%',
      render: (value) => {
        const statusMap = {
          'ACTIVE': { label: 'Activo', class: styles.active },
          'INVITED': { label: 'Invitado', class: styles.invited },
          'SUSPENDED': { label: 'Suspendido', class: styles.suspended }
        };
        const status = statusMap[value] || statusMap['INVITED'];
        return (
          <span className={`${styles.statusBadge} ${status.class}`}>
            {status.label}
          </span>
        );
      }
    },
    {
      key: 'ownedTenants',
      label: 'Tenants',
      accessor: 'ownedTenants',
      sortable: false,
      align: 'left',
      width: '20%',
      render: (value) => {
        const count = value?.length || 0;
        return (
          <span className={styles.tenantsCount}>
            {count} {count === 1 ? 'tenant' : 'tenants'}
          </span>
        );
      }
    },
    {
      key: 'createdAt',
      label: 'Fecha Creación',
      accessor: 'createdAt',
      sortable: true,
      align: 'left',
      width: '20%',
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
      key: 'status',
      label: 'Estado',
      type: 'select',
      options: [
        { value: 'ACTIVE', label: 'Activo' },
        { value: 'INVITED', label: 'Invitado' },
        { value: 'SUSPENDED', label: 'Suspendido' }
      ],
      filterFunction: (item, value) => {
        if (!value) return true;
        return item.status === value;
      }
    }
  ];

  const handleAddSuperAdmin = () => {
    setEditingSuperAdmin(null);
    setShowForm(true);
  };

  const handleEditSuperAdmin = (user) => {
    setEditingSuperAdmin(user);
    setShowForm(true);
  };

  const handleDeleteSuperAdmin = (user) => {
    setConfirmDialog({
      open: true,
      title: 'Eliminar Superadmin',
      message: `¿Estás seguro de eliminar el superadmin "${user.displayName}" (${user.email})? Esta acción no se puede deshacer.`,
      type: 'single',
      items: [user]
    });
  };

  const handleFormBack = () => {
    setShowForm(false);
    setEditingSuperAdmin(null);
    refetch();
  };

  const handleConfirmDelete = async () => {
    try {
      const { type, items } = confirmDialog;

      if (type === 'single') {
        await deleteSuperAdmin(items[0].id);
      }
    } catch (error) {
      console.error('Error deleting superadmin:', error);
      alert(`Error al eliminar superadmin: ${error.message}`);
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

  const handleToggleStatus = async (user) => {
    let newStatus;
    let action;
    
    if (user.status === 'ACTIVE') {
      newStatus = 'SUSPENDED';
      action = 'suspender';
    } else if (user.status === 'SUSPENDED') {
      newStatus = 'ACTIVE';
      action = 'activar';
    } else {
      // INVITED -> ACTIVE
      newStatus = 'ACTIVE';
      action = 'activar';
    }
    
    if (confirm(`¿Estás seguro de ${action} al superadmin "${user.displayName}"?`)) {
      try {
        await toggleSuperAdminStatus(user.id, newStatus);
      } catch (error) {
        console.error('Error cambiando estado del superadmin:', error);
        alert(`Error al ${action} el superadmin: ${error.message}`);
      }
    }
  };

  // Render custom actions
  const renderActions = (item) => {
    const isActive = item.status === 'ACTIVE';
    const isSuspended = item.status === 'SUSPENDED';
    
    return (
      <div className={styles.rowActions}>
        <button
          onClick={() => handleEditSuperAdmin(item)}
          className={styles.actionButton}
          title="Editar"
        >
          <Edit size={16} />
        </button>
        <button
          onClick={() => handleToggleStatus(item)}
          className={`${styles.actionButton} ${
            isActive || isSuspended 
              ? (isActive ? styles.deactivateButton : styles.activateButton)
              : styles.activateButton
          }`}
          title={isActive ? 'Suspender' : isSuspended ? 'Activar' : 'Activar'}
        >
          {isActive ? <PowerOff size={16} /> : <Power size={16} />}
        </button>
        <button
          onClick={() => handleDeleteSuperAdmin(item)}
          className={`${styles.actionButton} ${styles.deleteAction}`}
          title="Eliminar"
        >
          <Trash2 size={16} />
        </button>
      </div>
    );
  };

  // Si está mostrando el formulario, renderizarlo
  if (showForm) {
    return (
      <SuperAdminForm
        superAdmin={editingSuperAdmin}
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
          Error al cargar superadmins: {error}
        </div>
      )}

      {/* KPIs Section */}
      <div className={styles.kpisSection}>
        <h2 className={styles.sectionTitle}>Resumen de Superadmins</h2>
        <KPIsSlide kpis={kpis} size="md" loading={loading} />
      </div>

      {/* SuperAdmins Table */}
      <DataTable
        data={superAdmins}
        columns={columns}
        title="Gestión de Superadmins"
        subtitle="Administra todos los superadministradores del sistema"
        filters={filters}
        onAdd={handleAddSuperAdmin}
        addButtonText="Agregar Superadmin"
        renderActions={renderActions}
        enableSearch={true}
        searchPlaceholder="Buscar superadmins por nombre o email..."
        emptyMessage="No hay superadmins registrados en el sistema"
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
        variant="danger"
      />
    </div>
  );
};

export default SuperAdminsList;

