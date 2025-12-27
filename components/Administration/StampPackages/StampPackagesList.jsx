'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { Package, TrendingUp, DollarSign, ShoppingCart, Edit, Trash2, Plus, CheckCircle, XCircle, CreditCard, RefreshCw } from 'lucide-react'
import KPIsSlide from '../../UI/KPIsSlide/KPIsSlide'
import DataTable from '../../Tabla/DataTable'
import Avatar from '../../UI/Avatar/Avatar'
import ConfirmDialog from '../../UI/ConfirmDialog/ConfirmDialog'
import StampPackageForm from './StampPackageForm'
import styles from './StampPackagesList.module.css'

const StampPackagesList = () => {
  const [packages, setPackages] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [selectedPackage, setSelectedPackage] = useState(null)
  const [clearSelection, setClearSelection] = useState(false)
  const [confirmDialog, setConfirmDialog] = useState({
    open: false,
    title: '',
    message: '',
    type: null,
    items: null,
    action: null
  })
  const [syncing, setSyncing] = useState(null)
  const [confirmDialogLoading, setConfirmDialogLoading] = useState(false)
  const [successMessage, setSuccessMessage] = useState(null)
  const [errorMessage, setErrorMessage] = useState(null)

  const fetchPackages = async () => {
    try {
      setIsLoading(true)
      setError(null)
      const response = await fetch('/api/admin/stamp-packages')

      if (!response.ok) {
        throw new Error('Error al cargar los paquetes')
      }

      const data = await response.json()
      setPackages(data.packages || [])
    } catch (err) {
      console.error('Error fetching packages:', err)
      setError(err.message || 'Error al cargar los paquetes')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchPackages()
  }, [])

  // Calcular KPIs
  const kpis = useMemo(() => {
    const totalPackages = packages.length
    const activePackages = packages.filter(p => p.isActive).length
    const totalStamps = packages.reduce((sum, pkg) => sum + pkg.quantity, 0)

    // Calcular total de paquetes comprados
    const totalPurchases = packages.reduce((sum, pkg) => {
      return sum + (pkg._count?.credits || 0)
    }, 0)

    // Calcular ingresos potenciales (suma de precios de paquetes activos)
    const totalRevenue = packages
      .filter(p => p.isActive)
      .reduce((sum, pkg) => {
        const purchases = pkg._count?.credits || 0
        return sum + (Number(pkg.price) * purchases)
      }, 0)

    // Calcular paquetes nuevos del mes actual
    const now = new Date()
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const newPackagesThisMonth = packages.filter(p => {
      const createdAt = new Date(p.createdAt)
      return createdAt >= startOfMonth
    }).length

    return [
      {
        label: 'Total de Paquetes',
        value: totalPackages,
        icon: <Package size={28} />,
        color: 'primary',
        subtitle: `${activePackages} activos`
      },
      {
        label: 'Timbres Disponibles',
        value: totalStamps.toLocaleString(),
        icon: <TrendingUp size={28} />,
        color: 'info',
        subtitle: 'En todos los paquetes'
      },
      {
        label: 'Compras Totales',
        value: totalPurchases,
        icon: <ShoppingCart size={28} />,
        color: 'success',
        subtitle: 'Paquetes vendidos'
      },
      {
        label: 'Ingresos Generados',
        value: `$${totalRevenue.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        icon: <DollarSign size={28} />,
        color: 'success',
        subtitle: 'Por paquetes'
      },
      {
        label: 'Nuevos Este Mes',
        value: newPackagesThisMonth,
        icon: <CheckCircle size={28} />,
        color: 'info',
        subtitle: 'Paquetes creados'
      }
    ]
  }, [packages])

  // Configuración de columnas
  const columns = [
    {
      key: 'package',
      label: 'Paquete',
      accessor: 'name',
      sortable: true,
      width: '25%',
      render: (value) => (
        <div className={styles.packageCell}>
          <Avatar
            src={null}
            name={value}
            size="md"
            variant="rounded"
          />
          <span className={styles.packageName}>{value}</span>
        </div>
      )
    },
    {
      key: 'quantity',
      label: 'Cantidad',
      accessor: 'quantity',
      sortable: true,
      align: 'center',
      width: '12%',
      render: (value) => (
        <span className={styles.quantity}>
          {value.toLocaleString()} timbres
        </span>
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
        const price = Number(value)
        const pricePerStamp = price / item.quantity
        return (
          <div className={styles.priceCell}>
            <span className={styles.price}>
              ${price.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <span className={styles.pricePerStamp}>
              ${pricePerStamp.toFixed(2)} por timbre
            </span>
          </div>
        )
      }
    },
    {
      key: 'status',
      label: 'Estado',
      accessor: 'isActive',
      sortable: true,
      align: 'left',
      width: '15%',
      render: (value) => {
        const isActive = value !== undefined ? value : true
        return (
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
        )
      }
    },
    {
      key: 'stripe',
      label: 'Stripe',
      accessor: 'stripePriceId',
      sortable: false,
      align: 'center',
      width: '12%',
      render: (value) => {
        const isSynced = !!value
        return (
          <span className={`${styles.statusBadge} ${isSynced ? styles.statusStripe : styles.statusUnsynced}`}>
            {isSynced ? (
              <>
                <CreditCard size={14} />
                <span>Sincronizado</span>
              </>
            ) : (
              <span>No sincronizado</span>
            )}
          </span>
        )
      }
    },
    {
      key: 'purchases',
      label: 'Compras',
      accessor: '_count',
      sortable: false,
      align: 'center',
      width: '10%',
      render: (value) => {
        const count = value?.credits || 0
        return (
          <div className={styles.purchasesCell}>
            <ShoppingCart size={16} className={styles.purchaseIcon} />
            <span className={styles.purchaseCount}>{count}</span>
          </div>
        )
      }
    }
  ]

  const handleAdd = () => {
    setSelectedPackage(null)
    setShowForm(true)
  }

  const handleEdit = (pkg) => {
    setSelectedPackage(pkg)
    setShowForm(true)
  }

  const handleDelete = (pkg) => {
    setConfirmDialog({
      open: true,
      title: 'Desactivar Paquete',
      message: `¿Estás seguro de desactivar el paquete "${pkg.name}"? Los paquetes ya comprados seguirán activos.`,
      type: 'single',
      items: [pkg],
      action: null
    })
  }

  const handleConfirmDelete = async () => {
    if (confirmDialogLoading) return

    setConfirmDialogLoading(true)
    try {
      const { items } = confirmDialog

      if (items && items.length > 0) {
        const response = await fetch(`/api/admin/stamp-packages/${items[0].id}`, {
          method: 'DELETE'
        })

        if (!response.ok) {
          throw new Error('Error al desactivar el paquete')
        }

        setSuccessMessage(`Paquete "${items[0].name}" desactivado exitosamente`)
        setTimeout(() => setSuccessMessage(null), 5000)
        fetchPackages()
      }

      setConfirmDialog({
        open: false,
        title: '',
        message: '',
        type: null,
        items: null,
        action: null
      })
    } catch (err) {
      console.error('Error deleting package:', err)
      setErrorMessage(err.message || 'Error al desactivar el paquete')
      setTimeout(() => setErrorMessage(null), 5000)
      setConfirmDialog({
        open: false,
        title: '',
        message: '',
        type: null,
        items: null,
        action: null
      })
    } finally {
      setConfirmDialogLoading(false)
    }
  }

  const handleCancelDelete = () => {
    if (confirmDialogLoading) return

    setConfirmDialog({
      open: false,
      title: '',
      message: '',
      type: null,
      items: null,
      action: null
    })
    setSyncing(null)
    setConfirmDialogLoading(false)
  }

  const handleSyncStripe = (pkg) => {
    setSyncing(pkg.id)
    setConfirmDialog({
      open: true,
      title: 'Sincronizar Paquete con Stripe',
      message: `¿Estás seguro de sincronizar el paquete "${pkg.name}" con Stripe?\n\nEsta acción creará el producto y precio en Stripe para permitir compras.`,
      type: 'sync',
      items: [pkg],
      action: async () => {
        try {
          const response = await fetch(`/api/admin/stamp-packages/${pkg.id}/sync-stripe`, {
            method: 'POST'
          })

          if (!response.ok) {
            const data = await response.json()
            throw new Error(data.error || 'Error al sincronizar con Stripe')
          }

          setSuccessMessage(`Paquete "${pkg.name}" sincronizado exitosamente con Stripe`)
          setTimeout(() => setSuccessMessage(null), 5000)
          fetchPackages()

          // Cerrar el dialog después de éxito
          setConfirmDialog({
            open: false,
            title: '',
            message: '',
            type: null,
            items: null,
            action: null
          })
        } catch (err) {
          console.error('Error syncing with Stripe:', err)
          setErrorMessage(err.message || 'Error al sincronizar con Stripe')
          setTimeout(() => setErrorMessage(null), 5000)

          // Cerrar el dialog también en caso de error
          setConfirmDialog({
            open: false,
            title: '',
            message: '',
            type: null,
            items: null,
            action: null
          })
        } finally {
          setSyncing(null)
        }
      }
    })
  }

  const handleFormBack = () => {
    setShowForm(false)
    setSelectedPackage(null)
    fetchPackages()
  }

  // Render custom actions
  const renderActions = (item) => {
    const isSyncing = syncing === item.id
    const isActive = item.isActive !== undefined ? item.isActive : true

    return (
      <div className={styles.rowActions}>
        <button
          onClick={() => handleEdit(item)}
          className={styles.actionButton}
          title="Editar"
        >
          <Edit size={16} />
        </button>
        {!item.stripePriceId && (
          <button
            onClick={() => handleSyncStripe(item)}
            className={`${styles.actionButton} ${styles.syncButton}`}
            title="Sincronizar con Stripe"
            disabled={isSyncing || isLoading}
          >
            <RefreshCw size={16} className={isSyncing ? styles.spinning : ''} />
          </button>
        )}
        {isActive && (
          <button
            onClick={() => handleDelete(item)}
            className={`${styles.actionButton} ${styles.deleteAction}`}
            title="Desactivar"
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>
    )
  }

  // Si está mostrando el formulario, renderizarlo
  if (showForm) {
    return (
      <StampPackageForm
        packageData={selectedPackage}
        onSuccess={handleFormBack}
        onCancel={handleFormBack}
      />
    )
  }

  return (
    <div className={styles.container}>
      {/* Mostrar error si existe */}
      {error && (
        <div className={styles.errorBanner}>
          {error}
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
        <h2 className={styles.sectionTitle}>Resumen de Paquetes de Timbres</h2>
        <KPIsSlide kpis={kpis} size="md" loading={isLoading} />
      </div>

      {/* Packages Table */}
      <DataTable
        data={packages}
        columns={columns}
        title="Gestión de Paquetes de Timbres"
        subtitle="Administra los paquetes de timbres disponibles para compra"
        onAdd={handleAdd}
        addButtonText="Agregar Paquete"
        renderActions={renderActions}
        enableSearch={true}
        searchPlaceholder="Buscar paquetes por nombre..."
        emptyMessage="No hay paquetes configurados"
        loading={isLoading}
        infiniteScroll={true}
        itemKey="id"
        enableSelection={false}
        clearSelection={clearSelection}
      />

      <ConfirmDialog
        open={confirmDialog.open}
        title={confirmDialog.title}
        message={confirmDialog.message}
        onConfirm={confirmDialog.type === 'sync' ? confirmDialog.action : handleConfirmDelete}
        onCancel={handleCancelDelete}
        loading={confirmDialogLoading}
        variant={
          confirmDialog.type === 'sync'
            ? 'warning'
            : 'danger'
        }
      />
    </div>
  )
}

export default StampPackagesList
