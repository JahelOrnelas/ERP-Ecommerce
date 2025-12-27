'use client'

import React, { useState } from 'react'
import { createPortal } from 'react-dom'
import { X, Ticket, AlertCircle, ShoppingCart, TrendingUp, Package, Check, Loader } from 'lucide-react'
import { useStampBalance } from '../../hooks/useStampBalance'
import Alert from '../UI/Alert/Alert'
import { useGlobalToast } from '../../contexts/ToastContext'
import StampPurchaseModal from './StampPurchaseModal'
import styles from './StampBalanceModal.module.css'

const StampBalanceModal = ({ onClose }) => {
  const { balance, isLoading, error, refresh } = useStampBalance()
  const [packages, setPackages] = useState([])
  const [isLoadingPackages, setIsLoadingPackages] = useState(true)
  const [showPurchaseModal, setShowPurchaseModal] = useState(false)
  const [selectedPackageId, setSelectedPackageId] = useState(null)
  const { showSuccess, showError } = useGlobalToast()

  React.useEffect(() => {
    fetchPackages()
  }, [])

  const fetchPackages = async () => {
    try {
      const response = await fetch('/api/billing/stamp-packages')
      if (!response.ok) throw new Error('Error al cargar paquetes')
      const data = await response.json()
      setPackages(data.packages || [])
    } catch (error) {
      console.error('Error fetching packages:', error)
      showError('Error al cargar los paquetes disponibles')
    } finally {
      setIsLoadingPackages(false)
    }
  }

  const handlePurchase = (packageId) => {
    setSelectedPackageId(packageId)
    setShowPurchaseModal(true)
  }

  const handlePurchaseSuccess = (creditId, quantity) => {
    setShowPurchaseModal(false)
    setSelectedPackageId(null)
    refresh()
    showSuccess(`Se agregaron ${quantity.toLocaleString()} timbres a tu cuenta`)
  }

  const handlePurchaseModalClose = () => {
    setShowPurchaseModal(false)
    setSelectedPackageId(null)
  }

  if (isLoading) {
    return (
      <div className={styles.overlay} onClick={onClose}>
        <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
          <div className={styles.header}>
            <h2>
              <Ticket size={24} />
              Timbres Disponibles
            </h2>
            <button className={styles.closeButton} onClick={onClose}>
              <X size={20} />
            </button>
          </div>
          <div className={styles.content}>
            <div className={styles.loading}>Cargando información...</div>
          </div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className={styles.overlay} onClick={onClose}>
        <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
          <div className={styles.header}>
            <h2>
              <Ticket size={24} />
              Timbres Disponibles
            </h2>
            <button className={styles.closeButton} onClick={onClose}>
              <X size={20} />
            </button>
          </div>
          <div className={styles.content}>
            <Alert type="error" message={error} />
          </div>
        </div>
      </div>
    )
  }

  const { fromPlan, fromPurchased, total } = balance || {}
  const isLow = total > 0 && total <= 10
  const isCritical = total === 0

  const modalContent = (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <h2>
            <Ticket size={24} />
            Timbres Disponibles
          </h2>
          <button className={styles.closeButton} onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className={styles.content}>
          {/* Balance Section - Compact */}
          <div className={styles.balanceCard}>
            <div className={styles.balanceHeader}>
              <h3>Balance Actual</h3>
            </div>

            {isCritical && (
              <Alert
                type="error"
                message="No tienes timbres disponibles. Compra un paquete para continuar facturando."
                className={styles.alert}
              />
            )}

            {isLow && !isCritical && (
              <Alert
                type="warning"
                message={`Te quedan solo ${total} timbre${total !== 1 ? 's' : ''} disponibles. Considera comprar más.`}
                className={styles.alert}
              />
            )}

            <div className={styles.balanceSection}>
              <div className={styles.totalBalance}>
                <div className={styles.balanceNumber}>{total?.toLocaleString() || 0}</div>
                <div className={styles.balanceLabel}>Timbres disponibles</div>
              </div>

              <div className={styles.breakdown}>
                <div className={styles.breakdownItem}>
                  <div className={styles.breakdownLabel}>
                    <TrendingUp size={14} />
                    Del plan
                  </div>
                  <div className={styles.breakdownValue}>{fromPlan?.toLocaleString() || 0}</div>
                </div>

                <div className={styles.breakdownItem}>
                  <div className={styles.breakdownLabel}>
                    <ShoppingCart size={14} />
                    Comprados
                  </div>
                  <div className={styles.breakdownValue}>{fromPurchased?.toLocaleString() || 0}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Packages Section */}
          <div className={styles.packagesSection}>
            <h3 className={styles.sectionTitle}>
              <Package size={20} />
              Paquetes Disponibles
            </h3>

            {isLoadingPackages ? (
              <div className={styles.loading}>Cargando paquetes...</div>
            ) : packages.length === 0 ? (
              <div className={styles.empty}>
                <Package size={48} className={styles.emptyIcon} />
                <p>No hay paquetes disponibles en este momento</p>
              </div>
            ) : (
              <div className={styles.packages}>
                {packages.map((pkg) => {
                  const pricePerStamp = Number(pkg.price) / pkg.quantity
                  return (
                    <div key={pkg.id} className={styles.packageCard}>
                      <div className={styles.packageHeader}>
                        <h4>{pkg.name}</h4>
                        <div className={styles.packageQuantity}>
                          {pkg.quantity.toLocaleString()} timbres
                        </div>
                      </div>

                      <div className={styles.packagePrice}>
                        <span className={styles.priceAmount}>
                          ${Number(pkg.price).toLocaleString('es-MX', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2
                          })}
                        </span>
                        <span className={styles.priceCurrency}>MXN</span>
                      </div>

                      <div className={styles.pricePerStamp}>
                        ${pricePerStamp.toFixed(2)} por timbre
                      </div>

                      <button
                        className={styles.purchaseButton}
                        onClick={() => handlePurchase(pkg.id)}
                        disabled={isLoadingPackages}
                      >
                        Comprar Paquete
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>

      </div>

      <StampPurchaseModal
        isOpen={showPurchaseModal}
        onClose={handlePurchaseModalClose}
        onSuccess={handlePurchaseSuccess}
        selectedPackageId={selectedPackageId}
      />
    </div>
  )

  // Renderizar el modal usando portal directamente en el body
  if (typeof window !== 'undefined') {
    return createPortal(modalContent, document.body)
  }

  return modalContent
}

export default StampBalanceModal
