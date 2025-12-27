'use client'

import React, { useState } from 'react'
import { Ticket, AlertCircle, ShoppingCart, TrendingUp } from 'lucide-react'
import { useStampBalance } from '../../../hooks/useStampBalance'
import StampPackagesModal from './StampPackagesModal'
import styles from './StampBalance.module.css'

const StampBalance = () => {
  const { balance, isLoading, error, refresh } = useStampBalance()
  const [showPackagesModal, setShowPackagesModal] = useState(false)

  if (isLoading) {
    return (
      <div className={styles.card}>
        <div className={styles.loading}>Cargando balance de timbres...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className={styles.card}>
        <div className={styles.error}>
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      </div>
    )
  }

  if (!balance) {
    return null
  }

  const { fromPlan, fromPurchased, total } = balance
  const isLow = total > 0 && total <= 10
  const isCritical = total === 0

  const handlePurchaseSuccess = () => {
    setShowPackagesModal(false)
    refresh()
  }

  return (
    <>
      <div className={styles.card}>
        <div className={styles.header}>
          <div className={styles.headerContent}>
            <Ticket size={18} className={styles.headerIcon} />
            <div>
              <h3>Balance de Timbres</h3>
              <p>Timbres disponibles para facturación</p>
            </div>
          </div>
        </div>

        {isCritical && (
          <div className={styles.alertCritical}>
            <AlertCircle size={16} />
            <div>
              <strong>Sin timbres disponibles</strong>
              <p>Compra un paquete para continuar facturando.</p>
            </div>
          </div>
        )}

        {isLow && !isCritical && (
          <div className={styles.alertWarning}>
            <AlertCircle size={16} />
            <div>
              <strong>Timbres bajos</strong>
              <p>Te quedan {total} timbre{total !== 1 ? 's' : ''} disponibles.</p>
            </div>
          </div>
        )}

        <div className={styles.balanceSection}>
          <div className={styles.totalBalance}>
            <div className={styles.balanceNumber}>{total?.toLocaleString() || 0}</div>
            <div className={styles.balanceLabel}>Disponibles</div>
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

        <div className={styles.actions}>
          <button
            className={styles.purchaseButton}
            onClick={() => setShowPackagesModal(true)}
          >
            <ShoppingCart size={16} />
            Comprar Timbres
          </button>
        </div>
      </div>

      {showPackagesModal && (
        <StampPackagesModal
          onClose={() => setShowPackagesModal(false)}
          onSuccess={handlePurchaseSuccess}
        />
      )}
    </>
  )
}

export default StampBalance
