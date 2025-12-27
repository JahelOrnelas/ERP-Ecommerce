'use client';

import React, { useState, useEffect, useRef } from 'react';
import { X, Lock, CreditCard, Plus, AlertCircle, Trash2 } from 'lucide-react';
import {
  CardNumberElement,
  CardExpiryElement,
  CardCvcElement,
  useStripe,
  useElements,
} from '@stripe/react-stripe-js';
import styles from './PaymentModal.module.css';

// Función para obtener las opciones de Stripe Elements que se adapten al tema
const getCardElementOptions = () => {
  if (typeof window === 'undefined') {
    // SSR fallback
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
    };
  }

  // Obtener colores calculados del sistema de diseño
  const computedStyle = getComputedStyle(document.documentElement);
  const textPrimary = computedStyle.getPropertyValue('--md-text-primary').trim() || 'rgba(0, 0, 0, 0.87)';
  const textDisabled = computedStyle.getPropertyValue('--md-text-disabled').trim() || 'rgba(0, 0, 0, 0.38)';
  const errorColor = computedStyle.getPropertyValue('--md-error-600').trim() || '#e53935';
  const successColor = computedStyle.getPropertyValue('--md-success-600').trim() || '#43a047';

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
  };
};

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

const PaymentForm = ({ plan, onSuccess, onCancel, savedPaymentMethods = [], on3DSChange, onPaymentMethodsChange, onProcessingChange, onDisabledChange }) => {
  const stripe = useStripe();
  const elements = useElements();

  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(null);
  const [showNewCardForm, setShowNewCardForm] = useState(savedPaymentMethods.length === 0);
  const [showSavedMethods, setShowSavedMethods] = useState(savedPaymentMethods.length > 0);
  const [cardholderName, setCardholderName] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [processing, setProcessing] = useState(false);
  const [requires3DS, setRequires3DS] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  const errorRef = useRef(null);
  const newCardFormRef = useRef(null);
  const formRef = useRef(null);

  // Notificar cambios en el estado de 3DS al componente padre
  useEffect(() => {
    if (on3DSChange) {
      on3DSChange(requires3DS);
    }
  }, [requires3DS, on3DSChange]);

  // Notificar cambios en el estado de procesamiento
  useEffect(() => {
    if (onProcessingChange) {
      onProcessingChange(processing);
    }
  }, [processing, onProcessingChange]);

  // Notificar cambios en el estado de deshabilitado
  useEffect(() => {
    if (onDisabledChange) {
      onDisabledChange(!stripe || processing || requires3DS);
    }
  }, [stripe, processing, requires3DS, onDisabledChange]);

  // Actualizar showNewCardForm cuando cambien los métodos guardados
  useEffect(() => {
    if (savedPaymentMethods.length === 0) {
      setShowNewCardForm(true);
      setShowSavedMethods(false);
    } else {
      // Si hay métodos guardados, mostrarlos y seleccionar el primero por defecto
      setShowSavedMethods(true);
      setSelectedPaymentMethod(savedPaymentMethods[0].id);
      setShowNewCardForm(false);
    }
  }, [savedPaymentMethods]);

  const validateFields = () => {
    const errors = {};

    if (!cardholderName.trim()) {
      errors.cardholderName = 'El nombre del titular es requerido';
    } else if (!validateCardholderName(cardholderName)) {
      errors.cardholderName = 'Ingresa tu nombre completo (mínimo 2 palabras, sin números)';
    }

    if (!postalCode.trim()) {
      errors.postalCode = 'El código postal es requerido';
    } else if (!validatePostalCode(postalCode)) {
      errors.postalCode = 'Ingresa un código postal válido (5 dígitos)';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Si se seleccionó un método guardado, usarlo directamente
    if (selectedPaymentMethod && !showNewCardForm) {
      setProcessing(true);
      setError(null);
      setRequires3DS(false);

      try {
        // Crear suscripción usando el método de pago guardado
        const createResponse = await fetch('/api/stripe/create-subscription', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            planId: plan.id,
            paymentMethodId: selectedPaymentMethod,
          }),
        });

        if (!createResponse.ok) {
          const errorData = await createResponse.json();
          throw new Error(errorData.error || 'Error al crear la suscripción');
        }

        const subscriptionData = await createResponse.json();

        // Si hay un clientSecret y requiere acción, confirmar con 3DS
        if (subscriptionData.clientSecret && subscriptionData.paymentIntentStatus === 'requires_action') {
          setRequires3DS(true);

          const { error: confirmError, paymentIntent } = await stripe.confirmCardPayment(
            subscriptionData.clientSecret,
            {
              payment_method: selectedPaymentMethod
            }
          );

          setRequires3DS(false);

          if (confirmError) {
            throw new Error(getStripeErrorMessage(confirmError));
          }

          if (paymentIntent.status !== 'succeeded') {
            throw new Error('El pago no pudo ser completado');
          }
        }

        // Confirmar el pago en el backend
        const confirmResponse = await fetch('/api/stripe/confirm-payment', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            subscriptionId: subscriptionData.subscriptionId,
          }),
        });

        if (!confirmResponse.ok) {
          const errorData = await confirmResponse.json();
          throw new Error(errorData.error || 'Error al confirmar el pago');
        }

        const confirmData = await confirmResponse.json();

        if (confirmData.success) {
          onSuccess();
        } else if (confirmData.pending) {
          await pollSubscriptionStatus();
        } else {
          throw new Error('El pago no pudo ser procesado');
        }
      } catch (err) {
        console.error('Payment error:', err);
        setError(err.message || 'Error al procesar el pago');
        setProcessing(false);
        setRequires3DS(false);
      }
      return;
    }

    // Si es un nuevo método de pago, validar Stripe y campos
    if (!stripe || !elements) {
      setError('Stripe no está disponible. Por favor, recarga la página.');
      return;
    }

    // Validar campos
    if (!validateFields()) {
      setError('Por favor, corrige los errores en el formulario');
      return;
    }

    setProcessing(true);
    setError(null);
    setRequires3DS(false);

    try {
      // Crear método de pago
      const cardNumber = elements.getElement(CardNumberElement);

      const { error: pmError, paymentMethod } = await stripe.createPaymentMethod({
        type: 'card',
        card: cardNumber,
        billing_details: {
          name: cardholderName.trim(),
          address: {
            postal_code: postalCode.trim(),
          },
        },
      });

      if (pmError) {
        throw new Error(getStripeErrorMessage(pmError));
      }

      // Crear suscripción en el backend
      const createResponse = await fetch('/api/stripe/create-subscription', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          planId: plan.id,
          paymentMethodId: paymentMethod.id,
        }),
      });

      if (!createResponse.ok) {
        const errorData = await createResponse.json();
        throw new Error(errorData.error || 'Error al crear la suscripción');
      }

      const subscriptionData = await createResponse.json();

      // Si hay un clientSecret y el PaymentIntent requiere acción, confirmar con 3DS
      if (subscriptionData.clientSecret && subscriptionData.paymentIntentStatus === 'requires_action') {
        setRequires3DS(true);

        // Confirmar el PaymentIntent con 3DS
        const { error: confirmError, paymentIntent } = await stripe.confirmCardPayment(
          subscriptionData.clientSecret,
          {
            payment_method: paymentMethod.id
          }
        );

        setRequires3DS(false);

        if (confirmError) {
          throw new Error(getStripeErrorMessage(confirmError));
        }

        // Si el PaymentIntent se completó, confirmar en el backend
        if (paymentIntent.status === 'succeeded') {
          const confirmResponse = await fetch('/api/stripe/confirm-payment', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              subscriptionId: subscriptionData.subscriptionId,
            }),
          });

          if (!confirmResponse.ok) {
            const errorData = await confirmResponse.json();
            throw new Error(errorData.error || 'Error al confirmar el pago');
          }

          const confirmData = await confirmResponse.json();

          if (confirmData.success) {
            onSuccess();
          } else if (confirmData.pending) {
            await pollSubscriptionStatus();
          } else {
            throw new Error('El pago no pudo ser procesado');
          }
        } else {
          throw new Error('El pago no pudo ser completado');
        }
      } else {
        // No requiere 3DS o ya está procesado, confirmar directamente
        const confirmResponse = await fetch('/api/stripe/confirm-payment', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            subscriptionId: subscriptionData.subscriptionId,
          }),
        });

        if (!confirmResponse.ok) {
          const errorData = await confirmResponse.json();
          throw new Error(errorData.error || 'Error al confirmar el pago');
        }

        const confirmData = await confirmResponse.json();

        if (confirmData.success) {
          onSuccess();
        } else if (confirmData.pending) {
          await pollSubscriptionStatus();
        } else {
          throw new Error('El pago no pudo ser procesado');
        }
      }
    } catch (err) {
      console.error('Payment error:', err);
      setError(err.message || 'Error al procesar el pago');
      setProcessing(false);
      setRequires3DS(false);

      // Scroll hacia arriba para mostrar el error
      setTimeout(() => {
        if (errorRef.current) {
          errorRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 100);
    }
  };

  const pollSubscriptionStatus = async () => {
    const maxAttempts = 15; // 30 segundos (15 intentos x 2 segundos)
    let attempts = 0;

    const poll = async () => {
      attempts++;

      try {
        const response = await fetch('/api/subscriptions/me');

        if (response.ok) {
          const data = await response.json();

          if (data.subscription?.hasActiveSubscription) {
            onSuccess();
            return;
          }
        }

        if (attempts < maxAttempts) {
          setTimeout(poll, 2000);
        } else {
          throw new Error('Tiempo de espera excedido. Por favor verifica tu suscripción más tarde.');
        }
      } catch (err) {
        setError(err.message);
        setProcessing(false);
      }
    };

    poll();
  };

  const getCardBrandIcon = (brand) => {
    const brandLower = brand?.toLowerCase() || 'card';
    return brandLower;
  };

  const formatExpiryDate = (expMonth, expYear) => {
    if (!expMonth || !expYear) return '';
    const month = String(expMonth).padStart(2, '0');
    const year = String(expYear).slice(-2);
    return `${month}/${year}`;
  };

  const handleCardholderNameChange = (e) => {
    setCardholderName(e.target.value);
    if (fieldErrors.cardholderName) {
      setFieldErrors(prev => ({ ...prev, cardholderName: null }));
    }
  }

  const handlePostalCodeChange = (e) => {
    const value = e.target.value.replace(/\D/g, ''); // Solo números
    setPostalCode(value);
    if (fieldErrors.postalCode) {
      setFieldErrors(prev => ({ ...prev, postalCode: null }));
    }
  }

  const handleDeletePaymentMethod = async (paymentMethodId, e) => {
    e.stopPropagation()

    if (!confirm('¿Estás seguro de que deseas eliminar este método de pago?')) {
      return
    }

    try {
      const response = await fetch(`/api/stripe/payment-methods/${paymentMethodId}`, {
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

  const formatPrice = (price) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
    }).format(price)
  }

  const formatCycle = (cycle) => {
    return cycle === 'MONTHLY' ? 'mes' : 'año'
  }

  const handleAddNewCard = () => {
    setShowNewCardForm(true);
    setShowSavedMethods(false);
    setSelectedPaymentMethod(null);
    setError(null);

    // Scroll hacia abajo después de un pequeño delay para que la animación se complete
    setTimeout(() => {
      if (newCardFormRef.current) {
        newCardFormRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 300);
  };

  const handleShowSavedMethods = () => {
    setShowSavedMethods(true);
    setShowNewCardForm(false);
    setSelectedPaymentMethod(null);
  };

  // Scroll hacia arriba cuando aparece un error
  useEffect(() => {
    if (error && errorRef.current) {
      setTimeout(() => {
        errorRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  }, [error]);

  return (
    <form id="payment-form" ref={formRef} onSubmit={handleSubmit} className={styles.form}>
      {/* Plan Summary - Similar al de timbres */}
      <div className={styles.planSummary}>
        <div className={styles.summaryRow}>
          <span>Plan:</span>
          <span>{plan.name}</span>
        </div>
        <div className={styles.summaryRow}>
          <span>Frecuencia:</span>
          <span>{formatCycle(plan.billingCycle)}</span>
        </div>
        <div className={styles.summaryRowTotal}>
          <span>Total:</span>
          <span className={styles.totalAmount}>
            {formatPrice(plan.price)} / {formatCycle(plan.billingCycle)}
          </span>
        </div>
      </div>

      {error && (
        <div ref={errorRef} className={styles.errorBanner}>
          <AlertCircle size={18} />
          <span>{error}</span>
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
                  setSelectedPaymentMethod(pm.id);
                  setShowNewCardForm(false);
                  setError(null);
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
            disabled={processing}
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
            disabled={processing}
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
            <div className={styles.stripeElement}>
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

    </form>
  );
};

const PaymentModal = ({ isOpen, plan, onSuccess, onClose }) => {
  const [stripeError, setStripeError] = useState(null);
  const [savedPaymentMethods, setSavedPaymentMethods] = useState([]);
  const [loadingPaymentMethods, setLoadingPaymentMethods] = useState(false);
  const [requires3DS, setRequires3DS] = useState(false);
  const [formProcessing, setFormProcessing] = useState(false);
  const [formDisabled, setFormDisabled] = useState(false);

  useEffect(() => {
    if (isOpen) {
      // Verificar que Stripe esté disponible
      const checkStripe = async () => {
        try {
          const stripeKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
          if (!stripeKey) {
            setStripeError('Stripe no está configurado. Por favor, verifica las variables de entorno.');
            return;
          }
          setStripeError(null);
        } catch (error) {
          setStripeError('Error al inicializar Stripe. Por favor, recarga la página.');
        }
      };
      checkStripe();

      // Cargar métodos de pago guardados
      loadSavedPaymentMethods();
    }
  }, [isOpen]);

  const loadSavedPaymentMethods = async () => {
    try {
      setLoadingPaymentMethods(true);
      const response = await fetch('/api/stripe/payment-methods/saved');

      if (response.ok) {
        const data = await response.json();
        setSavedPaymentMethods(data.paymentMethods || []);
      } else {
        // Si hay error, simplemente no mostrar métodos guardados
        setSavedPaymentMethods([]);
      }
    } catch (error) {
      console.error('Error loading saved payment methods:', error);
      setSavedPaymentMethods([]);
    } finally {
      setLoadingPaymentMethods(false);
    }
  };

  if (!isOpen || !plan) return null;

  const formatPrice = (price) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
    }).format(price);
  };

  const formatCycle = (cycle) => {
    return cycle === 'MONTHLY' ? 'mes' : 'año';
  };

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <h3>Información de pago</h3>
          <button
            className={styles.closeButton}
            onClick={onClose}
            aria-label="Cerrar"
          >
            <X size={24} />
          </button>
        </div>

        <div className={styles.content}>
          {stripeError && (
            <div className={styles.error}>
              {stripeError}
              <br />
              <small>
                Si tienes un bloqueador de anuncios, por favor desactívalo para esta página.
              </small>
            </div>
          )}

          {!stripeError && (
            <PaymentForm
              plan={plan}
              onSuccess={onSuccess}
              onCancel={onClose}
              savedPaymentMethods={savedPaymentMethods}
              on3DSChange={setRequires3DS}
              onPaymentMethodsChange={setSavedPaymentMethods}
              onProcessingChange={setFormProcessing}
              onDisabledChange={setFormDisabled}
            />
          )}
        </div>

        {/* Footer fijo con botones y leyenda */}
        {!stripeError && (
          <div className={styles.footer}>
            <div className={styles.footerActions}>
              <button
                type="button"
                className={styles.cancelButton}
                onClick={onClose}
                disabled={formProcessing || requires3DS}
              >
                Cancelar
              </button>
              <button
                type="submit"
                form="payment-form"
                className={styles.submitButton}
                disabled={formDisabled || formProcessing || requires3DS}
              >
                {formProcessing || requires3DS ? (
                  <>
                    <span className={styles.spinner}></span>
                    {requires3DS ? 'Verificando...' : 'Procesando...'}
                  </>
                ) : (
                  `Suscribirse por ${formatPrice(plan.price)}`
                )}
              </button>
            </div>
            <div className={styles.securityNote}>
              <Lock size={12} />
              <span>Pago seguro procesado por Stripe</span>
            </div>
          </div>
        )}

        {/* Overlay de 3DS fuera del form, cubriendo todo el modal */}
        {requires3DS && (
          <div className={styles.threeDSOverlay}>
            <div className={styles.threeDSMessage}>
              <Lock size={24} />
              <p>Verificando tu identidad...</p>
              <p className={styles.threeDSSubtext}>Completa la verificación en la ventana que aparece</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PaymentModal;

