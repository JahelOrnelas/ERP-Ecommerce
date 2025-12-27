'use client';

import React, { useState, useEffect } from 'react';
import { X, Lock, CreditCard, Plus } from 'lucide-react';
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

const UpdatePaymentForm = ({ subscriptionId, onSuccess, onCancel, savedPaymentMethods = [] }) => {
  const stripe = useStripe();
  const elements = useElements();

  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(null);
  const [showNewCardForm, setShowNewCardForm] = useState(savedPaymentMethods.length === 0);
  const [cardholderName, setCardholderName] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState(null);

  // Actualizar showNewCardForm cuando cambien los métodos guardados
  useEffect(() => {
    if (savedPaymentMethods.length === 0) {
      setShowNewCardForm(true);
    }
  }, [savedPaymentMethods.length]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Si se seleccionó un método guardado, usarlo directamente
    if (selectedPaymentMethod && !showNewCardForm) {
      setProcessing(true);
      setError(null);

      try {
        // Actualizar método de pago usando el método guardado
        const response = await fetch('/api/stripe/update-payment-method', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            subscriptionId,
            paymentMethodId: selectedPaymentMethod,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Error al actualizar el método de pago');
        }

        // Método de pago actualizado exitosamente
        onSuccess();
      } catch (err) {
        console.error('Payment method update error:', err);
        setError(err.message || 'Error al actualizar el método de pago');
        setProcessing(false);
      }
      return;
    }

    // Si es un nuevo método de pago, validar Stripe y campos
    if (!stripe || !elements) {
      setError('Stripe no está disponible. Por favor, recarga la página.');
      return;
    }

    if (!cardholderName.trim()) {
      setError('Por favor ingresa el nombre del titular');
      return;
    }

    if (!postalCode.trim()) {
      setError('Por favor ingresa el código postal');
      return;
    }

    setProcessing(true);
    setError(null);

    try {
      // Crear método de pago
      const cardNumber = elements.getElement(CardNumberElement);

      const { error: pmError, paymentMethod } = await stripe.createPaymentMethod({
        type: 'card',
        card: cardNumber,
        billing_details: {
          name: cardholderName,
          address: {
            postal_code: postalCode,
          },
        },
      });

      if (pmError) {
        throw new Error(pmError.message);
      }

      // Actualizar método de pago en el backend
      const response = await fetch('/api/stripe/update-payment-method', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          subscriptionId,
          paymentMethodId: paymentMethod.id,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al actualizar el método de pago');
      }

      // Método de pago actualizado exitosamente
      onSuccess();
    } catch (err) {
      console.error('Payment method update error:', err);
      setError(err.message || 'Error al actualizar el método de pago');
      setProcessing(false);
    }
  };

  const formatExpiryDate = (expMonth, expYear) => {
    if (!expMonth || !expYear) return '';
    const month = String(expMonth).padStart(2, '0');
    const year = String(expYear).slice(-2);
    return `${month}/${year}`;
  };

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      {error && (
        <div className={styles.error}>
          {error}
        </div>
      )}

      {/* Métodos de pago guardados */}
      {savedPaymentMethods.length > 0 && (
        <div className={styles.savedMethodsSection}>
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
                <div className={styles.radioIndicator}>
                  {selectedPaymentMethod === pm.id && !showNewCardForm && (
                    <div className={styles.radioSelected} />
                  )}
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            className={styles.addNewCardButton}
            onClick={() => {
              setShowNewCardForm(true);
              setSelectedPaymentMethod(null);
              setError(null);
            }}
            disabled={processing}
          >
            <Plus size={16} />
            Agregar nueva tarjeta
          </button>
        </div>
      )}

      {/* Formulario de nueva tarjeta */}
      {showNewCardForm && (
        <>
          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="cardholderName">
              Nombre del titular *
            </label>
            <input
              id="cardholderName"
              type="text"
              className={styles.input}
              placeholder="Como aparece en la tarjeta"
              value={cardholderName}
              onChange={(e) => setCardholderName(e.target.value)}
              disabled={processing}
              required
            />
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
              className={styles.input}
              placeholder="12345"
              value={postalCode}
              onChange={(e) => setPostalCode(e.target.value)}
              disabled={processing}
              required
            />
          </div>
        </>
      )}

      <div className={styles.footer}>
        <button
          type="button"
          className={styles.cancelButton}
          onClick={onCancel}
          disabled={processing}
        >
          Cancelar
        </button>
        <button
          type="submit"
          className={styles.submitButton}
          disabled={!stripe || processing}
        >
          {processing ? (
            <>
              <span className={styles.spinner}></span>
              Actualizando...
            </>
          ) : (
            'Actualizar método de pago'
          )}
        </button>
      </div>

      <div className={styles.securityNote}>
        <Lock size={12} />
        Pago seguro procesado por Stripe
      </div>
    </form>
  );
};

const UpdatePaymentModal = ({ isOpen, subscriptionId, onSuccess, onClose }) => {
  const [stripeError, setStripeError] = useState(null);
  const [savedPaymentMethods, setSavedPaymentMethods] = useState([]);
  const [loadingPaymentMethods, setLoadingPaymentMethods] = useState(false);

  useEffect(() => {
    if (isOpen) {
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

  if (!isOpen || !subscriptionId) return null;

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <h3>Actualizar método de pago</h3>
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
            <UpdatePaymentForm
              subscriptionId={subscriptionId}
              onSuccess={onSuccess}
              onCancel={onClose}
              savedPaymentMethods={savedPaymentMethods}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default UpdatePaymentModal;

