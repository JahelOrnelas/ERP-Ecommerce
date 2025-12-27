'use client'

import React, { useState, useEffect, useRef } from 'react'
import {
  CardNumberElement,
  CardExpiryElement,
  CardCvcElement,
  useStripe,
  useElements,
} from '@stripe/react-stripe-js'
import { Lock, AlertCircle, CheckCircle, CreditCard, Plus, Trash2 } from 'lucide-react'
import styles from './StampPurchaseModal.module.css'

// Función para obtener las opciones de Stripe Elements que se adapten al tema
const getCardElementOptions = () => {
  if (typeof window === 'undefined') {
    return {
      style: {
        base: {
          fontSize: '16px',
          color: 'rgba(0, 0, 0, 0.87)',
          fontFamily: 'system-ui, -apple-system, sans-serif',
          '::placeholder': {
            color: 'rgba(0, 0, 0, 0.38)',
          },
        },
        invalid: {
          color: '#ef5350',
        },
      },
    }
  }

  const computedStyle = getComputedStyle(document.documentElement)
  const textPrimary = computedStyle.getPropertyValue('--md-text-primary').trim() || 'rgba(0, 0, 0, 0.87)'
  const textDisabled = computedStyle.getPropertyValue('--md-text-disabled').trim() || 'rgba(0, 0, 0, 0.38)'
  const errorColor = computedStyle.getPropertyValue('--md-error-600').trim() || '#e53935'
  const successColor = computedStyle.getPropertyValue('--md-success-600').trim() || '#43a047'

  return {
    style: {
      base: {
        fontSize: '16px',
        color: textPrimary,
        fontFamily: 'system-ui, -apple-system, sans-serif',
        '::placeholder': {
          color: textDisabled,
        },
      },
      invalid: {
        color: errorColor,
        iconColor: errorColor,
      },
      complete: {
        color: successColor,
        iconColor: successColor,
      },
    },
  }
}

// Validación de código postal mexicano
const validatePostalCode = (cp) => {
  const postalCodeRegex = /^\d{5}$/
  return postalCodeRegex.test(cp)
}

// Validación de nombre del titular
const validateCardholderName = (name) => {
  const trimmed = name.trim()
  if (trimmed.length < 3) return false
  const words = trimmed.split(/\s+/)
  if (words.length < 2) return false
  // No debe contener números
  if (/\d/.test(trimmed)) return false
  return true
}

// Mapeo de errores de Stripe a mensajes amigables
const getStripeErrorMessage = (error) => {
  const errorMap = {
    'card_declined': 'Tu tarjeta fue rechazada. Por favor, intenta con otra tarjeta.',
    'insufficient_funds': 'Fondos insuficientes. Por favor, verifica tu saldo.',
    'expired_card': 'Tu tarjeta ha expirado. Por favor, actualiza tu información.',
    'processing_error': 'Error al procesar el pago. Por favor, intenta de nuevo.',
    'authentication_required': 'Se requiere autenticación adicional. Por favor, completa la verificación.',
    'incorrect_cvc': 'El código de seguridad (CVV) es incorrecto.',
    'incorrect_number': 'El número de tarjeta es incorrecto.',
    'invalid_expiry_month': 'El mes de expiración no es válido.',
    'invalid_expiry_year': 'El año de expiración no es válido.',
  }

  if (error.code && errorMap[error.code]) {
    return errorMap[error.code]
  }

  return error.message || 'Error al procesar el pago. Por favor, intenta de nuevo.'
}

const StampPaymentForm = ({ packageData, amount, onSuccess, onCancel, onError, savedPaymentMethods = [], onPaymentMethodsChange, onProcessingChange, onDisabledChange, on3DSChange }) => {
  const stripe = useStripe()
  const elements = useElements()

  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(null)
  const [showNewCardForm, setShowNewCardForm] = useState(savedPaymentMethods.length === 0)
  const [showSavedMethods, setShowSavedMethods] = useState(savedPaymentMethods.length > 0)
  const [cardholderName, setCardholderName] = useState('')
  const [postalCode, setPostalCode] = useState('')
  const [processing, setProcessing] = useState(false)
  const [requires3DS, setRequires3DS] = useState(false)
  const [error, setError] = useState(null)
  const [fieldErrors, setFieldErrors] = useState({})

  const errorRef = useRef(null)
  const newCardFormRef = useRef(null)
  const formRef = useRef(null)

  // Actualizar showNewCardForm cuando cambien los métodos guardados
  useEffect(() => {
    if (savedPaymentMethods.length === 0) {
      setShowNewCardForm(true)
      setShowSavedMethods(false)
    } else {
      // Si hay métodos guardados, mostrarlos y seleccionar el primero por defecto
      setShowSavedMethods(true)
      setSelectedPaymentMethod(savedPaymentMethods[0].id)
      setShowNewCardForm(false)
    }
  }, [savedPaymentMethods])

  const validateFields = () => {
    const errors = {}

    if (!cardholderName.trim()) {
      errors.cardholderName = 'El nombre del titular es requerido'
    } else if (!validateCardholderName(cardholderName)) {
      errors.cardholderName = 'Ingresa tu nombre completo (mínimo 2 palabras, sin números)'
    }

    if (!postalCode.trim()) {
      errors.postalCode = 'El código postal es requerido'
    } else if (!validatePostalCode(postalCode)) {
      errors.postalCode = 'Ingresa un código postal válido (5 dígitos)'
    }

    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const formatExpiryDate = (expMonth, expYear) => {
    if (!expMonth || !expYear) return ''
    const month = String(expMonth).padStart(2, '0')
    const year = String(expYear).slice(-2)
    return `${month}/${year}`
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    // Si se seleccionó un método guardado, usarlo directamente
    if (selectedPaymentMethod && !showNewCardForm) {
      setProcessing(true)
      setError(null)
      setRequires3DS(false)

      try {
        // 1. Obtener clientSecret del backend
        const purchaseResponse = await fetch(`/api/billing/stamp-packages/${packageData.id}/purchase-embedded`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
        })

        if (!purchaseResponse.ok) {
          const errorData = await purchaseResponse.json()
          throw new Error(errorData.error || 'Error al crear la sesión de pago')
        }

        const { clientSecret } = await purchaseResponse.json()

        // 2. Confirmar pago con método guardado (Stripe maneja 3DS automáticamente si es necesario)
        setRequires3DS(true)

        const { error: confirmError, paymentIntent } = await stripe.confirmCardPayment(
          clientSecret,
          {
            payment_method: selectedPaymentMethod
          }
        )

        setRequires3DS(false)

        if (confirmError) {
          throw new Error(getStripeErrorMessage(confirmError))
        }

        // Verificar el estado del PaymentIntent
        if (paymentIntent.status === 'requires_action' || paymentIntent.status === 'processing') {
          setError('El pago está siendo procesado. Por favor, espera un momento.')
          return
        }

        if (paymentIntent.status !== 'succeeded') {
          throw new Error('El pago no pudo ser completado. Por favor, intenta de nuevo.')
        }

        // 3. Confirmar en backend y crear crédito
        const confirmResponse = await fetch(`/api/billing/stamp-packages/${packageData.id}/confirm`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            paymentIntentId: paymentIntent.id,
          }),
        })

        if (!confirmResponse.ok) {
          const errorData = await confirmResponse.json()
          throw new Error(errorData.error || 'Error al confirmar el pago')
        }

        const confirmData = await confirmResponse.json()

        if (confirmData.success) {
          // Éxito
          onSuccess(confirmData.creditId, confirmData.quantity)
        } else {
          throw new Error('El pago no pudo ser confirmado')
        }
      } catch (err) {
        console.error('Payment error:', err)
        setError(err.message || 'Error al procesar el pago')
        setProcessing(false)
        setRequires3DS(false)

        // Scroll hacia arriba para mostrar el error
        setTimeout(() => {
          if (errorRef.current) {
            errorRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }
        }, 100)

        if (onError) {
          onError(err)
        }
      }
      return
    }

    // Si es un nuevo método de pago, validar Stripe y campos
    if (!stripe || !elements) {
      setError('Stripe no está disponible. Por favor, recarga la página.')
      return
    }

    // Validar campos
    if (!validateFields()) {
      setError('Por favor, corrige los errores en el formulario')
      return
    }

    setProcessing(true)
    setError(null)
    setRequires3DS(false)

    try {
      // 1. Crear PaymentMethod
      const cardNumber = elements.getElement(CardNumberElement)

      const { error: pmError, paymentMethod } = await stripe.createPaymentMethod({
        type: 'card',
        card: cardNumber,
        billing_details: {
          name: cardholderName.trim(),
          address: {
            postal_code: postalCode.trim(),
          },
        },
      })

      if (pmError) {
        throw new Error(getStripeErrorMessage(pmError))
      }

      // 2. Obtener clientSecret del backend
      const purchaseResponse = await fetch(`/api/billing/stamp-packages/${packageData.id}/purchase-embedded`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      if (!purchaseResponse.ok) {
        const errorData = await purchaseResponse.json()
        throw new Error(errorData.error || 'Error al crear la sesión de pago')
      }

      const { clientSecret } = await purchaseResponse.json()

      // 3. Confirmar pago (Stripe maneja 3DS automáticamente si es necesario)
      setRequires3DS(true)

      const { error: confirmError, paymentIntent } = await stripe.confirmCardPayment(
        clientSecret,
        {
          payment_method: paymentMethod.id
        }
      )

      setRequires3DS(false)

      if (confirmError) {
        throw new Error(getStripeErrorMessage(confirmError))
      }

      // Verificar el estado del PaymentIntent
      if (paymentIntent.status === 'requires_action' || paymentIntent.status === 'processing') {
        // Esperar a que se complete (esto no debería pasar si confirmCardPayment funcionó correctamente)
        setError('El pago está siendo procesado. Por favor, espera un momento.')
        return
      }

      if (paymentIntent.status !== 'succeeded') {
        throw new Error('El pago no pudo ser completado. Por favor, intenta de nuevo.')
      }

      // 4. Confirmar en backend y crear crédito
      const confirmResponse = await fetch(`/api/billing/stamp-packages/${packageData.id}/confirm`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          paymentIntentId: paymentIntent.id,
        }),
      })

      if (!confirmResponse.ok) {
        const errorData = await confirmResponse.json()
        throw new Error(errorData.error || 'Error al confirmar el pago')
      }

      const confirmData = await confirmResponse.json()

      if (confirmData.success) {
        // Éxito
        onSuccess(confirmData.creditId, confirmData.quantity)
      } else {
        throw new Error('El pago no pudo ser confirmado')
      }
    } catch (err) {
      console.error('Payment error:', err)
      setError(err.message || 'Error al procesar el pago')
      setProcessing(false)
      setRequires3DS(false)

      // Scroll hacia arriba para mostrar el error
      setTimeout(() => {
        if (errorRef.current) {
          errorRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
      }, 100)

      if (onError) {
        onError(err)
      }
    }
  }

  const handleAddNewCard = () => {
    setShowNewCardForm(true)
    setShowSavedMethods(false)
    setSelectedPaymentMethod(null)
    setError(null)

    // Scroll hacia abajo después de un pequeño delay para que la animación se complete
    setTimeout(() => {
      if (newCardFormRef.current) {
        newCardFormRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    }, 300)
  }

  const handleShowSavedMethods = () => {
    setShowSavedMethods(true)
    setShowNewCardForm(false)
    setSelectedPaymentMethod(null)
  }

  // Notificar cambios en el estado de 3DS
  useEffect(() => {
    if (on3DSChange) {
      on3DSChange(requires3DS)
    }
  }, [requires3DS, on3DSChange])

  // Notificar cambios en el estado de procesamiento
  useEffect(() => {
    if (onProcessingChange) {
      onProcessingChange(processing)
    }
  }, [processing, onProcessingChange])

  // Notificar cambios en el estado de deshabilitado
  useEffect(() => {
    if (onDisabledChange) {
      onDisabledChange(!stripe || processing || requires3DS)
    }
  }, [stripe, processing, requires3DS, onDisabledChange])

  // Scroll hacia arriba cuando aparece un error
  useEffect(() => {
    if (error && errorRef.current) {
      setTimeout(() => {
        errorRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 100)
    }
  }, [error])

  const handleCardholderNameChange = (e) => {
    setCardholderName(e.target.value)
    if (fieldErrors.cardholderName) {
      setFieldErrors(prev => ({ ...prev, cardholderName: null }))
    }
  }

  const handlePostalCodeChange = (e) => {
    const value = e.target.value.replace(/\D/g, '') // Solo números
    setPostalCode(value)
    if (fieldErrors.postalCode) {
      setFieldErrors(prev => ({ ...prev, postalCode: null }))
    }
  }

  const handleDeletePaymentMethod = async (paymentMethodId, e) => {
    e.stopPropagation()

    if (!confirm('¿Estás seguro de que deseas eliminar este método de pago?')) {
      return
    }

    try {
      const response = await fetch(`/api/billing/stamp-packages/payment-methods/${paymentMethodId}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Error al eliminar el método de pago')
      }

      // Actualizar la lista de métodos de pago
      const updatedMethods = savedPaymentMethods.filter(pm => pm.id !== paymentMethodId)
      if (onPaymentMethodsChange) {
        onPaymentMethodsChange(updatedMethods)
      }

      // Si el método eliminado estaba seleccionado, limpiar la selección
      if (selectedPaymentMethod === paymentMethodId) {
        setSelectedPaymentMethod(null)
        setShowNewCardForm(true)
      }
    } catch (err) {
      console.error('Error deleting payment method:', err)
      setError(err.message || 'Error al eliminar el método de pago')
    }
  }

  return (
    <form id="stamp-payment-form" ref={formRef} onSubmit={handleSubmit} className={styles.paymentForm}>
      {error && (
        <div ref={errorRef} className={styles.errorBanner}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {requires3DS && (
        <div className={styles.threeDSOverlay}>
          <div className={styles.threeDSMessage}>
            <Lock size={24} />
            <p>Verificando tu identidad...</p>
            <p className={styles.threeDSSubtext}>Completa la verificación en la ventana que aparece</p>
          </div>
        </div>
      )}

      {/* Métodos de pago guardados */}
      {savedPaymentMethods.length > 0 && showSavedMethods && (
        <div className={`${styles.savedMethodsSection} ${styles.savedMethodsSectionVisible}`}>
          <label className={styles.label}>Métodos de pago guardados</label>
          <div className={styles.savedMethodsList}>
            {savedPaymentMethods.map((pm) => (
              <div
                key={pm.id}
                className={`${styles.savedMethodCard} ${selectedPaymentMethod === pm.id && !showNewCardForm
                  ? styles.savedMethodCardSelected
                  : ''
                  }`}
                onClick={() => {
                  setSelectedPaymentMethod(pm.id)
                  setShowNewCardForm(false)
                  setError(null)
                }}
              >
                <div className={styles.savedMethodInfo}>
                  <CreditCard size={20} className={styles.cardIcon} />
                  <div className={styles.savedMethodDetails}>
                    <div className={styles.cardBrand}>
                      {pm.card?.brand ? (
                        <span className={styles.cardBrandName}>
                          {pm.card.brand.charAt(0).toUpperCase() + pm.card.brand.slice(1)}
                        </span>
                      ) : (
                        'Tarjeta'
                      )}
                    </div>
                    <div className={styles.cardNumber}>
                      •••• •••• •••• {pm.card?.last4 || '****'}
                    </div>
                    {pm.card?.expMonth && pm.card?.expYear && (
                      <div className={styles.cardExpiry}>
                        Expira {formatExpiryDate(pm.card.expMonth, pm.card.expYear)}
                      </div>
                    )}
                  </div>
                </div>
                <div className={styles.savedMethodActions}>
                  <div className={styles.radioIndicator}>
                    {selectedPaymentMethod === pm.id && !showNewCardForm && (
                      <div className={styles.radioSelected} />
                    )}
                  </div>
                  <button
                    type="button"
                    className={styles.deleteButton}
                    onClick={(e) => handleDeletePaymentMethod(pm.id, e)}
                    title="Eliminar método de pago"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            className={styles.addNewCardButton}
            onClick={handleAddNewCard}
            disabled={processing || requires3DS}
          >
            <Plus size={16} />
            Agregar nueva tarjeta
          </button>
        </div>
      )}

      {/* Botón para mostrar métodos guardados cuando están ocultos */}
      {savedPaymentMethods.length > 0 && !showSavedMethods && (
        <div className={styles.showSavedMethodsButton}>
          <button
            type="button"
            className={styles.showSavedMethodsBtn}
            onClick={handleShowSavedMethods}
            disabled={processing || requires3DS}
          >
            <CreditCard size={16} />
            Escoger un método guardado
          </button>
        </div>
      )}

      {/* Formulario de nueva tarjeta */}
      {showNewCardForm && (
        <div ref={newCardFormRef} className={styles.newCardForm}>
          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="cardholderName">
              Nombre del titular *
            </label>
            <input
              id="cardholderName"
              type="text"
              className={`${styles.input} ${fieldErrors.cardholderName ? styles.inputError : ''}`}
              placeholder="Como aparece en la tarjeta"
              value={cardholderName}
              onChange={handleCardholderNameChange}
              disabled={processing || requires3DS}
              required
            />
            {fieldErrors.cardholderName && (
              <span className={styles.fieldError}>{fieldErrors.cardholderName}</span>
            )}
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>
              Número de tarjeta *
            </label>
            <div className={`${styles.stripeElement} ${fieldErrors.cardNumber ? styles.stripeElementError : ''}`}>
              <CardNumberElement options={getCardElementOptions()} />
            </div>
          </div>

          <div className={styles.cardRow}>
            <div className={styles.formGroup}>
              <label className={styles.label}>
                Fecha de expiración *
              </label>
              <div className={styles.stripeElement}>
                <CardExpiryElement options={getCardElementOptions()} />
              </div>
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label}>
                CVV *
              </label>
              <div className={styles.stripeElement}>
                <CardCvcElement options={getCardElementOptions()} />
              </div>
            </div>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="postalCode">
              Código postal *
            </label>
            <input
              id="postalCode"
              type="text"
              className={`${styles.input} ${fieldErrors.postalCode ? styles.inputError : ''}`}
              placeholder="12345"
              value={postalCode}
              onChange={handlePostalCodeChange}
              maxLength={5}
              disabled={processing || requires3DS}
              required
            />
            {fieldErrors.postalCode && (
              <span className={styles.fieldError}>{fieldErrors.postalCode}</span>
            )}
          </div>
        </div>
      )}

      <div className={styles.paymentSummary}>
        <div className={styles.summaryRow}>
          <span>Paquete:</span>
          <span>{packageData.name}</span>
        </div>
        <div className={styles.summaryRow}>
          <span>Timbres:</span>
          <span>{packageData.quantity.toLocaleString()}</span>
        </div>
        <div className={styles.summaryRowTotal}>
          <span>Total:</span>
          <span className={styles.totalAmount}>
            {new Intl.NumberFormat('es-MX', {
              style: 'currency',
              currency: 'MXN',
            }).format(amount)}
          </span>
        </div>
      </div>

    </form>
  )
}

export default StampPaymentForm
