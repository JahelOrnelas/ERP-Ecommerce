'use client'

import React, { useState, useEffect } from 'react'
import { X, Package, CheckCircle, ArrowLeft, Loader, Lock } from 'lucide-react'
import { Elements } from '@stripe/react-stripe-js'
import { loadStripe } from '@stripe/stripe-js'
import StampPaymentForm from './StampPaymentForm'
import styles from './StampPurchaseModal.module.css'

// Inicializar Stripe
const stripeKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
const stripePromise = stripeKey ? loadStripe(stripeKey) : null

const StampPurchaseModal = ({ isOpen, onClose, onSuccess, selectedPackageId = null }) => {
  const [packages, setPackages] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [selectedPackage, setSelectedPackage] = useState(null)
  const [step, setStep] = useState('select') // 'select' | 'payment' | 'success'
  const [creditId, setCreditId] = useState(null)
  const [creditQuantity, setCreditQuantity] = useState(null)
  const [savedPaymentMethods, setSavedPaymentMethods] = useState([])
  const [loadingPaymentMethods, setLoadingPaymentMethods] = useState(false)
  const [formProcessing, setFormProcessing] = useState(false)
  const [formDisabled, setFormDisabled] = useState(false)
  const [formRequires3DS, setFormRequires3DS] = useState(false)

  useEffect(() => {
    if (isOpen) {
      fetchPackages()
      loadSavedPaymentMethods()
      setStep('select')
      setSelectedPackage(null)
      setCreditId(null)
      setCreditQuantity(null)
    }
  }, [isOpen])

  useEffect(() => {
    if (selectedPackageId && packages.length > 0) {
      const pkg = packages.find(p => p.id === selectedPackageId)
      if (pkg) {
        setSelectedPackage(pkg)
        setStep('payment')
      }
    }
  }, [selectedPackageId, packages])

  const fetchPackages = async () => {
    try {
      setIsLoading(true)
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

  const loadSavedPaymentMethods = async () => {
    try {
      setLoadingPaymentMethods(true)
      const response = await fetch('/api/billing/stamp-packages/payment-methods')

      if (response.ok) {
        const data = await response.json()
        setSavedPaymentMethods(data.paymentMethods || [])
      } else {
        // Si hay error, simplemente no mostrar métodos guardados
        setSavedPaymentMethods([])
      }
    } catch (error) {
      console.error('Error loading saved payment methods:', error)
      setSavedPaymentMethods([])
    } finally {
      setLoadingPaymentMethods(false)
    }
  }

  const handleSelectPackage = (pkg) => {
    setSelectedPackage(pkg)
    setStep('payment')
  }

  const handlePaymentSuccess = (newCreditId, quantity) => {
    setCreditId(newCreditId)
    setCreditQuantity(quantity)
    setStep('success')

    // Cerrar automáticamente después de 2 segundos
    setTimeout(() => {
      if (onSuccess) {
        onSuccess(newCreditId, quantity)
      }
      handleClose()
    }, 2000)
  }

  const handleBack = () => {
    setStep('select')
    setSelectedPackage(null)
  }

  const handleClose = () => {
    setStep('select')
    setSelectedPackage(null)
    setCreditId(null)
    setCreditQuantity(null)
    onClose()
  }

  if (!isOpen) return null

  return (
    <div className={styles.overlay} onClick={handleClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <div className={styles.headerContent}>
            {step === 'payment' && (
              <button
                className={styles.backButton}
                onClick={handleBack}
                aria-label="Volver"
              >
                <ArrowLeft size={20} />
              </button>
            )}
            <h3>
              {step === 'select' && (
                <>
                  <Package size={20} />
                  Comprar Paquetes de Timbres
                </>
              )}
              {step === 'payment' && 'Información de pago'}
              {step === 'success' && (
                <>
                  <CheckCircle size={20} />
                  Pago exitoso
                </>
              )}
            </h3>
          </div>
          <button
            className={styles.closeButton}
            onClick={handleClose}
            aria-label="Cerrar"
          >
            <X size={24} />
          </button>
        </div>

        <div className={styles.content}>
          {step === 'select' && (
            <>
              {isLoading ? (
                <div className={styles.loading}>
                  <Loader size={32} className={styles.spinner} />
                  <p>Cargando paquetes...</p>
                </div>
              ) : packages.length === 0 ? (
                <div className={styles.empty}>
                  <Package size={48} />
                  <p>No hay paquetes disponibles</p>
                </div>
              ) : (
                <div className={styles.packages}>
                  {packages.map((pkg) => (
                    <div
                      key={pkg.id}
                      className={styles.packageCard}
                      onClick={() => handleSelectPackage(pkg)}
                    >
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
                        className={styles.selectButton}
                        onClick={(e) => {
                          e.stopPropagation()
                          handleSelectPackage(pkg)
                        }}
                      >
                        Seleccionar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {step === 'payment' && selectedPackage && stripePromise && (
            <Elements stripe={stripePromise}>
              <StampPaymentForm
                packageData={selectedPackage}
                amount={Number(selectedPackage.price)}
                onSuccess={handlePaymentSuccess}
                onCancel={handleBack}
                onError={(error) => {
                  console.error('Payment error:', error)
                }}
                savedPaymentMethods={savedPaymentMethods}
                onPaymentMethodsChange={setSavedPaymentMethods}
                onProcessingChange={setFormProcessing}
                onDisabledChange={setFormDisabled}
                on3DSChange={setFormRequires3DS}
              />
            </Elements>
          )}

          {step === 'payment' && !stripePromise && (
            <div className={styles.error}>
              <p>Stripe no está configurado. Por favor, verifica las variables de entorno.</p>
            </div>
          )}

          {step === 'success' && (
            <div className={styles.success}>
              <div className={styles.successIcon}>
                <CheckCircle size={64} />
              </div>
              <h4>¡Pago completado exitosamente!</h4>
              <p className={styles.successMessage}>
                Se han agregado <strong>{creditQuantity?.toLocaleString()}</strong> timbres a tu cuenta.
              </p>
              <p className={styles.successSubtext}>
                Redirigiendo...
              </p>
            </div>
          )}
        </div>

        {/* Footer fijo con botones y leyenda - Solo en step payment */}
        {step === 'payment' && selectedPackage && stripePromise && (
          <div className={styles.footer}>
            <div className={styles.footerActions}>
              <button
                type="button"
                className={styles.cancelButton}
                onClick={handleBack}
                disabled={formProcessing || formRequires3DS}
              >
                Cancelar
              </button>
              <button
                type="submit"
                form="stamp-payment-form"
                className={styles.submitButton}
                disabled={formDisabled || formProcessing || formRequires3DS}
              >
                {formProcessing || formRequires3DS ? (
                  <>
                    <span className={styles.spinner}></span>
                    {formRequires3DS ? 'Verificando...' : 'Procesando...'}
                  </>
                ) : (
                  `Pagar ${new Intl.NumberFormat('es-MX', {
                    style: 'currency',
                    currency: 'MXN',
                  }).format(Number(selectedPackage.price))}`
                )}
              </button>
            </div>
            <div className={styles.securityNote}>
              <Lock size={12} />
              <span>Pago seguro procesado por Stripe</span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default StampPurchaseModal
