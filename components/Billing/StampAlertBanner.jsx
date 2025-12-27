'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { AlertTriangle, AlertCircle, ShoppingCart, X } from 'lucide-react'
import StampBalanceModal from './StampBalanceModal'
import styles from './StampAlertBanner.module.css'

const StampAlertBanner = () => {
  const [balance, setBalance] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isDismissed, setIsDismissed] = useState(false)
  const [showStampModal, setShowStampModal] = useState(false)

  const fetchBalance = useCallback(async () => {
    try {
      setIsLoading(true)
      const response = await fetch('/api/billing/stamps/balance')
      if (response.ok) {
        const data = await response.json()
        setBalance(data)
      }
    } catch (error) {
      console.error('Error fetching stamp balance:', error)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchBalance()
  }, [fetchBalance])

  // Escuchar eventos de actualización del balance
  useEffect(() => {
    const handleRefresh = () => {
      fetchBalance()
    }

    window.addEventListener('stampBalanceRefresh', handleRefresh)
    return () => {
      window.removeEventListener('stampBalanceRefresh', handleRefresh)
    }
  }, [fetchBalance])

  // Intentar suscribirse al contexto si está disponible
  useEffect(() => {
    let unsubscribe = null

    const setupContext = async () => {
      try {
        const contextModule = await import('@/contexts/StampBalanceContext')
        if (contextModule.useStampBalanceContext) {
          try {
            const context = contextModule.useStampBalanceContext()
            unsubscribe = context.subscribe(fetchBalance)
          } catch {
            // No estamos dentro del provider, usar solo eventos
          }
        }
      } catch {
        // Contexto no disponible, usar solo eventos
      }
    }

    setupContext()

    return () => {
      if (unsubscribe) {
        unsubscribe()
      }
    }
  }, [fetchBalance])

  if (isLoading || !balance || isDismissed) {
    return null
  }

  const { total } = balance

  // No mostrar si tiene suficientes timbres
  if (total > 10) {
    return null
  }

  const isCritical = total === 0
  const isWarning = total > 0 && total <= 10

  const handleOpenStampModal = () => {
    setShowStampModal(true)
  }

  const handleCloseStampModal = () => {
    setShowStampModal(false)
    // Refrescar balance después de cerrar el modal (por si compró timbres)
    fetchBalance()
  }

  const handleDismiss = () => {
    setIsDismissed(true)
  }

  if (isCritical) {
    return (
      <div className={`${styles.banner} ${styles.critical}`}>
        <div className={styles.content}>
          <AlertCircle size={24} />
          <div className={styles.message}>
            <strong>Sin timbres disponibles</strong>
            <p>
              No tienes timbres disponibles para facturar. Compra un paquete de timbres para continuar.
            </p>
          </div>
        </div>
        <div className={styles.actions}>
          <button
            className={styles.actionButton}
            onClick={handleOpenStampModal}
          >
            <ShoppingCart size={16} />
            Comprar Timbres
          </button>
          <button
            className={styles.dismissButton}
            onClick={handleDismiss}
            title="Descartar"
          >
            <X size={16} />
          </button>
        </div>
        {showStampModal && (
          <StampBalanceModal onClose={handleCloseStampModal} />
        )}
      </div>
    )
  }

  if (isWarning) {
    return (
      <div className={`${styles.banner} ${styles.warning}`}>
        <div className={styles.content}>
          <AlertTriangle size={24} />
          <div className={styles.message}>
            <strong>Timbres bajos</strong>
            <p>
              Te quedan solo {total} timbre{total !== 1 ? 's' : ''} disponible{total !== 1 ? 's' : ''}.
              Considera comprar más para evitar interrupciones.
            </p>
          </div>
        </div>
        <div className={styles.actions}>
          <button
            className={styles.actionButton}
            onClick={handleOpenStampModal}
          >
            <ShoppingCart size={16} />
            Comprar Timbres
          </button>
          <button
            className={styles.dismissButton}
            onClick={handleDismiss}
            title="Descartar"
          >
            <X size={16} />
          </button>
        </div>
        {showStampModal && (
          <StampBalanceModal onClose={handleCloseStampModal} />
        )}
      </div>
    )
  }

  return null
}

export default StampAlertBanner
