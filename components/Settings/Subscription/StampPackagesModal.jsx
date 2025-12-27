'use client'

import React, { useState, useEffect } from 'react'
import { X, Package } from 'lucide-react'
import StampPurchaseModal from '../../Billing/StampPurchaseModal'
import styles from './StampPackagesModal.module.css'

const StampPackagesModal = ({ onClose, onSuccess }) => {
  const [packages, setPackages] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [showPurchaseModal, setShowPurchaseModal] = useState(false)
  const [selectedPackageId, setSelectedPackageId] = useState(null)

  useEffect(() => {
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
    } finally {
      setIsLoading(false)
    }
  }

  const handlePurchase = (packageId) => {
    setSelectedPackageId(packageId)
    setShowPurchaseModal(true)
  }

  const handlePurchaseSuccess = (creditId, quantity) => {
    setShowPurchaseModal(false)
    setSelectedPackageId(null)
    if (onSuccess) {
      onSuccess(creditId, quantity)
    }
  }

  const handlePurchaseModalClose = () => {
    setShowPurchaseModal(false)
    setSelectedPackageId(null)
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <h3>
            <Package size={20} />
            Comprar Paquetes de Timbres
          </h3>
          <button className={styles.closeButton} onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className={styles.content}>
          {isLoading ? (
            <div className={styles.loading}>Cargando paquetes...</div>
          ) : packages.length === 0 ? (
            <div className={styles.empty}>No hay paquetes disponibles</div>
          ) : (
            <div className={styles.packages}>
              {packages.map((pkg) => (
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
                    ${pkg.pricePerStamp.toFixed(2)} por timbre
                  </div>

                  <button
                    className={styles.purchaseButton}
                    onClick={() => handlePurchase(pkg.id)}
                    disabled={isLoading}
                  >
                    Comprar Paquete
                  </button>
                </div>
              ))}
            </div>
          )}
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
}

export default StampPackagesModal
