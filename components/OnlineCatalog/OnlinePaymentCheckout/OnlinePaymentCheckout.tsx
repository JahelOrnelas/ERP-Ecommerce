'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  CardNumberElement,
  CardExpiryElement,
  CardCvcElement,
  useStripe,
  useElements,
  Elements,
} from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';
import { Lock, AlertCircle, Loader2, CreditCard, CheckCircle } from 'lucide-react';
import styles from './OnlinePaymentCheckout.module.css';

// Inicializar Stripe
const stripePromise = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
  ? loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY)
  : null;

interface PaymentBreakdown {
  subtotal: number;
  tax: number;
  productTotal: number;
  shippingCost: number;
  stripeFee: number;
  platformFee: number;
  totalFees: number;
  amountToCharge: number;
  grandTotal: number;
}

interface OnlinePaymentCheckoutProps {
  subdomain: string;
  orderId?: string; // Opcional: si no existe, se creará el pedido
  orderData?: any; // Datos del pedido para crear si no existe orderId
  subtotal: number;
  tax: number;
  shippingCost?: number;
  selectedShippingRates?: Array<{
    idRate: number;
    carrier: string;
    product: string;
    cost: number;
  }>;
  customerName?: string;
  customerEmail?: string;
  primaryColor?: string;
  onSuccess: (orderNumber: string) => void;
  onCancel: () => void;
}

// Función para obtener las opciones de Stripe Elements
// Usa valores fijos para light mode (el catálogo online no tiene dark mode)
const getCardElementOptions = () => {
  return {
    style: {
      base: {
        fontSize: '16px',
        color: '#111827', // Texto oscuro para light mode
        fontFamily: 'system-ui, -apple-system, sans-serif',
        backgroundColor: '#ffffff', // Fondo blanco
        '::placeholder': {
          color: '#9ca3af', // Placeholder gris
        },
      },
      invalid: {
        color: '#dc2626', // Rojo para errores
        iconColor: '#dc2626',
      },
      complete: {
        color: '#43a047', // Verde para completado
        iconColor: '#43a047',
      },
    },
  };
};

// Validaciones
const validatePostalCode = (cp: string) => /^\d{5}$/.test(cp);
const validateCardholderName = (name: string) => {
  const trimmed = name.trim();
  if (trimmed.length < 3) return false;
  const words = trimmed.split(/\s+/);
  if (words.length < 2) return false;
  if (/\d/.test(trimmed)) return false;
  return true;
};

// Mapeo de errores de Stripe
const getStripeErrorMessage = (error: any) => {
  const errorMap: Record<string, string> = {
    'card_declined': 'Tu tarjeta fue rechazada. Por favor, intenta con otra tarjeta.',
    'insufficient_funds': 'Fondos insuficientes. Por favor, verifica tu saldo.',
    'expired_card': 'Tu tarjeta ha expirado. Por favor, actualiza tu información.',
    'processing_error': 'Error al procesar el pago. Por favor, intenta de nuevo.',
    'authentication_required': 'Se requiere autenticación adicional.',
    'incorrect_cvc': 'El código de seguridad (CVV) es incorrecto.',
    'incorrect_number': 'El número de tarjeta es incorrecto.',
    'invalid_expiry_month': 'El mes de expiración no es válido.',
    'invalid_expiry_year': 'El año de expiración no es válido.',
  };

  if (error.code && errorMap[error.code]) {
    return errorMap[error.code];
  }

  return error.message || 'Error al procesar el pago. Por favor, intenta de nuevo.';
};

// Componente del formulario de pago
const PaymentForm: React.FC<OnlinePaymentCheckoutProps & { breakdown: PaymentBreakdown }> = ({
  subdomain,
  orderId,
  orderData,
  subtotal,
  tax,
  shippingCost = 0,
  selectedShippingRates,
  customerName,
  customerEmail,
  primaryColor,
  breakdown,
  onSuccess,
  onCancel,
}) => {
  const stripe = useStripe();
  const elements = useElements();

  const [cardholderName, setCardholderName] = useState(customerName || '');
  const [postalCode, setPostalCode] = useState('');
  const [processing, setProcessing] = useState(false);
  const [requires3DS, setRequires3DS] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const errorRef = useRef<HTMLDivElement>(null);

  const validateFields = () => {
    const errors: Record<string, string> = {};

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
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!stripe || !elements) {
      setError('Stripe no está disponible. Por favor, recarga la página.');
      return;
    }

    if (!validateFields()) {
      setError('Por favor, corrige los errores en el formulario');
      return;
    }

    setProcessing(true);
    setError(null);
    setRequires3DS(false);

    try {
      // 1. Crear PaymentMethod
      const cardNumber = elements.getElement(CardNumberElement);

      const { error: pmError, paymentMethod } = await stripe.createPaymentMethod({
        type: 'card',
        card: cardNumber!,
        billing_details: {
          name: cardholderName.trim(),
          email: customerEmail,
          address: {
            postal_code: postalCode.trim(),
          },
        },
      });

      if (pmError) {
        throw new Error(getStripeErrorMessage(pmError));
      }

      // 2. Crear PaymentIntent en el backend (NO crear el pedido todavía)
      // El pedido se creará SOLO cuando el pago sea exitoso
      const intentResponse = await fetch('/api/online-payments/create-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subdomain,
          orderId: orderId || undefined, // Opcional: solo si ya existe un pedido
          orderData: orderData || undefined, // Datos del pedido si no existe orderId
          subtotal,
          tax,
          shippingCost,
          customerEmail,
          customerName: cardholderName.trim(),
        }),
      });

      if (!intentResponse.ok) {
        const errorData = await intentResponse.json();
        throw new Error(errorData.error || 'Error al crear el pago');
      }

      const { clientSecret, paymentIntentId } = await intentResponse.json();

      // 4. Confirmar pago con Stripe (maneja 3DS automáticamente)
      setRequires3DS(true);

      const { error: confirmError, paymentIntent } = await stripe.confirmCardPayment(
        clientSecret,
        {
          payment_method: paymentMethod!.id,
        }
      );

      setRequires3DS(false);

      if (confirmError) {
        throw new Error(getStripeErrorMessage(confirmError));
      }

      if (paymentIntent?.status !== 'succeeded') {
        throw new Error('El pago no pudo ser completado. Por favor, intenta de nuevo.');
      }

      // 5. Confirmar en backend (esto creará el pedido, venta y el pago)
      const confirmResponse = await fetch('/api/online-payments/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentIntentId,
          orderId: orderId || undefined, // Opcional: solo si ya existe
          orderData: orderData || undefined, // Datos del pedido si no existe orderId
          subdomain,
          selectedShippingRates: selectedShippingRates || undefined,
        }),
      });

      if (!confirmResponse.ok) {
        const errorData = await confirmResponse.json();
        throw new Error(errorData.error || 'Error al confirmar el pago');
      }

      const confirmData = await confirmResponse.json();

      if (confirmData.success) {
        onSuccess(confirmData.orderNumber);
      } else {
        throw new Error('El pago no pudo ser confirmado');
      }
    } catch (err) {
      console.error('Payment error:', err);
      setError(err instanceof Error ? err.message : 'Error al procesar el pago');
      setProcessing(false);
      setRequires3DS(false);

      setTimeout(() => {
        errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  };

  const formatPrice = (amount: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
    }).format(amount);
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <Lock size={20} />
        <h2>Pago seguro</h2>
      </div>

      {/* Desglose de pago */}
      <div className={styles.breakdown}>
        <div className={styles.breakdownRow}>
          <span>Subtotal</span>
          <span>{formatPrice(breakdown.subtotal)}</span>
        </div>
        <div className={styles.breakdownRow}>
          <span>IVA (16%)</span>
          <span>{formatPrice(breakdown.tax)}</span>
        </div>
        <div className={styles.breakdownDivider} />
        <div className={styles.breakdownRow}>
          <span>Total productos</span>
          <span>{formatPrice(breakdown.productTotal)}</span>
        </div>
        {breakdown.shippingCost > 0 && (
          <div className={styles.breakdownRow}>
            <span>Envío</span>
            <span>{formatPrice(breakdown.shippingCost)}</span>
          </div>
        )}
        <div className={styles.breakdownRow}>
          <span className={styles.feeLabel}>
            Comisión de servicio
            <span className={styles.feeTooltip} title="Incluye procesamiento de pago con tarjeta">ⓘ</span>
          </span>
          <span>{formatPrice(breakdown.totalFees)}</span>
        </div>
        <div className={`${styles.breakdownRow} ${styles.breakdownTotal}`}>
          <span>Total a pagar</span>
          <span>{formatPrice(breakdown.grandTotal)}</span>
        </div>
      </div>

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

      <form onSubmit={handleSubmit} className={styles.form}>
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
            onChange={(e) => {
              setCardholderName(e.target.value);
              if (fieldErrors.cardholderName) {
                setFieldErrors((prev) => ({ ...prev, cardholderName: '' }));
              }
            }}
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
            onChange={(e) => {
              const value = e.target.value.replace(/\D/g, '');
              setPostalCode(value);
              if (fieldErrors.postalCode) {
                setFieldErrors((prev) => ({ ...prev, postalCode: '' }));
              }
            }}
            maxLength={5}
            disabled={processing || requires3DS}
            required
          />
          {fieldErrors.postalCode && (
            <span className={styles.fieldError}>{fieldErrors.postalCode}</span>
          )}
        </div>

        <div className={styles.actions}>
          <button
            type="button"
            onClick={onCancel}
            disabled={processing || requires3DS}
            className={styles.cancelButton}
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!stripe || processing || requires3DS}
            className={styles.submitButton}
            style={primaryColor ? { backgroundColor: primaryColor } : undefined}
          >
            {processing || requires3DS ? (
              <>
                <Loader2 className={styles.spinner} size={18} />
                {requires3DS ? 'Verificando...' : 'Procesando...'}
              </>
            ) : (
              <>
                <CreditCard size={18} />
                Pagar {formatPrice(breakdown.grandTotal)}
              </>
            )}
          </button>
        </div>

        <div className={styles.securityNote}>
          <Lock size={14} />
          <span>Pago seguro procesado con encriptación SSL</span>
        </div>
      </form>
    </div>
  );
};

// Componente wrapper con Elements provider
const OnlinePaymentCheckout: React.FC<OnlinePaymentCheckoutProps> = (props) => {
  const [breakdown, setBreakdown] = useState<PaymentBreakdown | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchBreakdown = async () => {
      try {
        setLoading(true);
        const params = new URLSearchParams({
          subtotal: props.subtotal.toString(),
          tax: props.tax.toString(),
          shippingCost: (props.shippingCost || 0).toString(),
        });

        const response = await fetch(`/api/online-payments/create-intent?${params}`);
        
        if (!response.ok) {
          throw new Error('Error al calcular el total');
        }

        const data = await response.json();
        setBreakdown(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error desconocido');
      } finally {
        setLoading(false);
      }
    };

    fetchBreakdown();
  }, [props.subtotal, props.tax, props.shippingCost]);

  if (!stripePromise) {
    return (
      <div className={styles.errorState}>
        <AlertCircle size={24} />
        <p>El sistema de pagos no está configurado correctamente.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className={styles.loadingState}>
        <Loader2 className={styles.spinner} size={24} />
        <span>Preparando el pago...</span>
      </div>
    );
  }

  if (error || !breakdown) {
    return (
      <div className={styles.errorState}>
        <AlertCircle size={24} />
        <p>{error || 'Error al preparar el pago'}</p>
        <button onClick={props.onCancel} className={styles.cancelButton}>
          Volver
        </button>
      </div>
    );
  }

  return (
    <Elements stripe={stripePromise}>
      <PaymentForm {...props} breakdown={breakdown} />
    </Elements>
  );
};

export default OnlinePaymentCheckout;

