'use client';

import React, { useState } from 'react';
import { CreditCard, Calendar, Check, AlertCircle } from 'lucide-react';
import { Elements } from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';
import { useSubscription } from '../../../hooks/useSubscription';
import { useToast } from '../../../hooks/useToast';
import Toast from '../../UI/Toast/Toast';
import PlansDisplay from './PlansDisplay';
import PaymentModal from './PaymentModal';
import UpdatePaymentModal from './UpdatePaymentModal';
import CancelSubscriptionModal from './CancelSubscriptionModal';
import PlanLimitsDisplay from './PlanLimitsDisplay';
import PlanUsage from './PlanUsage';
import StampBalance from './StampBalance';
import styles from './SubscriptionSettings.module.css';

// Inicializar Stripe (usar variable de entorno)
const stripeKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
const stripePromise = stripeKey ? loadStripe(stripeKey) : null;

const SubscriptionSettings = () => {
  const {
    subscription,
    trialStatus,
    planLimits,
    isLoading,
    error,
    refreshSubscription,
    cancelSubscription,
    updatePaymentMethod,
  } = useSubscription();

  const { toasts, dismissToast, showSuccess, showError } = useToast();

  const [showPlansModal, setShowPlansModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showUpdatePaymentModal, setShowUpdatePaymentModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [processingPlanId, setProcessingPlanId] = useState(null);

  const handleSelectPlan = async (plan) => {
    // Si ya tiene una suscripción activa, cambiar el plan directamente
    if (subscription?.hasActiveSubscription && subscription?.stripeSubscriptionId) {
      // Verificar si el plan seleccionado es diferente al actual
      if (subscription.planId === plan.id) {
        showError('Ya estás suscrito a este plan', 'Plan actual');
        setShowPlansModal(false);
        return;
      }

      // Establecer el plan que se está procesando
      setProcessingPlanId(plan.id);

      try {
        // Usar el stripeSubscriptionId para cambiar el plan
        // El endpoint acepta tanto ID de BD como stripeSubscriptionId
        const changePlanResponse = await fetch(`/api/subscriptions/${subscription.stripeSubscriptionId}/change-plan`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            planId: plan.id,
          }),
        });

        if (!changePlanResponse.ok) {
          const errorData = await changePlanResponse.json();
          throw new Error(errorData.error || 'Error al cambiar el plan');
        }

        setShowPlansModal(false);
        setProcessingPlanId(null);
        refreshSubscription();
        showSuccess('¡Plan actualizado exitosamente!', 'Éxito');
      } catch (err) {
        console.error('Error changing plan:', err);
        setProcessingPlanId(null);
        showError(err.message || 'Error al cambiar el plan', 'Error');
      }
    } else {
      // Si no tiene suscripción activa, crear una nueva
      setSelectedPlan(plan);
      setShowPlansModal(false);
      setShowPaymentModal(true);
    }
  };

  const handlePaymentSuccess = () => {
    setShowPaymentModal(false);
    setSelectedPlan(null);
    refreshSubscription();
    showSuccess('¡Suscripción activada exitosamente!', 'Éxito');
  };

  const handleUpdatePaymentSuccess = () => {
    setShowUpdatePaymentModal(false);
    refreshSubscription();
    showSuccess('¡Método de pago actualizado exitosamente!', 'Éxito');
  };

  const handleCancelSuccess = (data) => {
    setShowCancelModal(false);
    refreshSubscription();
    showSuccess(data.message || 'Suscripción cancelada exitosamente', 'Suscripción cancelada');
  };

  const handleClosePaymentModal = () => {
    setShowPaymentModal(false);
    setSelectedPlan(null);
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('es-MX', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(date);
  };

  if (isLoading) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>
          Cargando información de suscripción...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.container}>
        <div className={styles.error}>
          <AlertCircle size={20} />
          <span>{error}</span>
        </div>
      </div>
    );
  }

  // Trial activo
  if (trialStatus?.isActive) {
    const progressPercentage = ((15 - trialStatus.daysRemaining) / 15) * 100;

    return (
      <div className={styles.container}>
        {/* Toast Container */}
        <div className={styles.toastContainer}>
          {toasts.map((toast) => (
            <Toast
              key={toast.id}
              id={toast.id}
              type={toast.type}
              title={toast.title}
              message={toast.message}
              autoClose={true}
              autoCloseMs={4000}
              onClose={dismissToast}
            />
          ))}
        </div>

        <div className={styles.header}>
          <h2>Mi Suscripción</h2>
          <p>Gestiona tu plan y facturación</p>
        </div>

        <div className={styles.trialSection}>
          <div className={styles.trialHeader}>
            <h3 className={styles.trialTitle}>Período de Prueba</h3>
            <span className={styles.trialBadge}>
              <Check size={16} /> Activo
            </span>
          </div>

          <div className={styles.progressContainer}>
            <div className={styles.progressBar}>
              <div
                className={styles.progressFill}
                style={{ width: `${progressPercentage}%` }}
              />
            </div>
          </div>

          <p className={styles.daysRemaining}>
            Te quedan <strong>{trialStatus.daysRemaining}</strong> días de prueba
          </p>
          <p className={styles.trialMessage}>
            Durante este período tienes acceso sin límites a todas las funciones.
            ¡Aprovecha para explorar todo lo que Eureka Suite puede hacer por tu negocio!
          </p>

          <div className={styles.trialActions}>
            <button
              className={styles.primaryButton}
              onClick={() => setShowPlansModal(true)}
            >
              Ver planes y suscribirme
            </button>
          </div>
        </div>

        <PlansDisplay
          isOpen={showPlansModal}
          onClose={() => {
            setShowPlansModal(false);
            setProcessingPlanId(null);
          }}
          onSelectPlan={handleSelectPlan}
          currentPlanId={subscription?.planId || null}
          processingPlanId={processingPlanId}
        />

        {stripePromise ? (
          <Elements stripe={stripePromise}>
            <PaymentModal
              isOpen={showPaymentModal}
              plan={selectedPlan}
              onSuccess={handlePaymentSuccess}
              onClose={handleClosePaymentModal}
            />
          </Elements>
        ) : (
          showPaymentModal && (
            <div className={styles.overlay} onClick={handleClosePaymentModal}>
              <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
                <div className={styles.error}>
                  <h3>Error de configuración</h3>
                  <p>
                    Stripe no está configurado correctamente. Por favor, verifica que la variable
                    de entorno <code>NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY</code> esté configurada.
                  </p>
                </div>
              </div>
            </div>
          )
        )}
      </div>
    );
  }

  // Suscripción activa
  if (subscription?.hasActiveSubscription) {
    return (
      <div className={styles.container}>
        {/* Toast Container */}
        <div className={styles.toastContainer}>
          {toasts.map((toast) => (
            <Toast
              key={toast.id}
              id={toast.id}
              type={toast.type}
              title={toast.title}
              message={toast.message}
              autoClose={true}
              autoCloseMs={4000}
              onClose={dismissToast}
            />
          ))}
        </div>

        <div className={styles.header}>
          <h2>Mi Suscripción</h2>
          <p>Gestiona tu plan y facturación</p>
        </div>

        <div className={styles.subscriptionRow}>
          <div className={styles.subscriptionCard}>
            <div className={styles.subscriptionHeader}>
              <div className={styles.planInfo}>
                <h3>Plan {subscription.planName}</h3>
                <p className={styles.planPrice}>Suscripción activa</p>
              </div>
              <span
                className={`${styles.statusBadge} ${subscription.status === 'ACTIVE'
                  ? styles.active
                  : styles.pastDue
                  }`}
              >
                {subscription.status === 'ACTIVE' ? 'Activo' : 'Pago pendiente'}
              </span>
            </div>

            <div className={styles.subscriptionDetails}>
              <div className={styles.detailItem}>
                <span className={styles.detailLabel}>
                  <Calendar size={16} /> Próxima renovación
                </span>
                <span className={styles.detailValue}>
                  {formatDate(subscription.currentPeriodEnd)}
                </span>
              </div>

              <div className={styles.detailItem}>
                <span className={styles.detailLabel}>
                  <CreditCard size={16} /> Método de pago
                </span>
                <span className={styles.detailValue}>
                  {subscription.paymentMethodLast4
                    ? `Tarjeta •••• ${subscription.paymentMethodLast4}`
                    : 'Tarjeta •••• (configurado en Stripe)'}
                </span>
              </div>
            </div>

            <div className={styles.subscriptionActions}>
              <button
                className={styles.primaryButton}
                onClick={() => setShowPlansModal(true)}
              >
                Cambiar plan
              </button>
              <button
                className={styles.secondaryButton}
                onClick={() => setShowUpdatePaymentModal(true)}
                disabled={!subscription?.stripeSubscriptionId}
              >
                Actualizar método de pago
              </button>
              <button
                className={styles.dangerButton}
                onClick={() => setShowCancelModal(true)}
                disabled={!subscription?.stripeSubscriptionId}
              >
                Cancelar suscripción
              </button>
            </div>
          </div>

          {/* Balance de Timbres - Compact */}
          <StampBalance />
        </div>

        {/* Mostrar uso del plan */}
        <PlanUsage />

        {/* Mostrar límites del plan */}
        {planLimits && Object.keys(planLimits).length > 0 && (
          <PlanLimitsDisplay planLimits={planLimits} />
        )}

        <PlansDisplay
          isOpen={showPlansModal}
          onClose={() => {
            setShowPlansModal(false);
            setProcessingPlanId(null);
          }}
          onSelectPlan={handleSelectPlan}
          currentPlanId={subscription?.planId || null}
          processingPlanId={processingPlanId}
        />

        {stripePromise ? (
          <Elements stripe={stripePromise}>
            <PaymentModal
              isOpen={showPaymentModal}
              plan={selectedPlan}
              onSuccess={handlePaymentSuccess}
              onClose={handleClosePaymentModal}
            />
            <UpdatePaymentModal
              isOpen={showUpdatePaymentModal}
              subscriptionId={subscription?.stripeSubscriptionId || null}
              onSuccess={handleUpdatePaymentSuccess}
              onClose={() => setShowUpdatePaymentModal(false)}
            />
          </Elements>
        ) : (
          showPaymentModal && (
            <div className={styles.overlay} onClick={handleClosePaymentModal}>
              <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
                <div className={styles.error}>
                  <h3>Error de configuración</h3>
                  <p>
                    Stripe no está configurado correctamente. Por favor, verifica que la variable
                    de entorno <code>NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY</code> esté configurada.
                  </p>
                </div>
              </div>
            </div>
          )
        )}

        <CancelSubscriptionModal
          isOpen={showCancelModal}
          subscription={subscription}
          onCancel={handleCancelSuccess}
          onClose={() => setShowCancelModal(false)}
        />
      </div>
    );
  }

  // Trial expirado sin suscripción
  return (
    <div className={styles.container}>
      {/* Toast Container */}
      <div className={styles.toastContainer}>
        {toasts.map((toast) => (
          <Toast
            key={toast.id}
            id={toast.id}
            type={toast.type}
            title={toast.title}
            message={toast.message}
            autoClose={true}
            autoCloseMs={4000}
            onClose={dismissToast}
          />
        ))}
      </div>

      <div className={styles.header}>
        <h2>Mi Suscripción</h2>
        <p>Gestiona tu plan y facturación</p>
      </div>

      <div className={styles.expiredSection}>
        <h3>Tu período de prueba ha expirado</h3>
        <p>
          Para continuar usando Eureka Suite y todas sus funciones, selecciona un plan
          que se adapte a las necesidades de tu negocio.
        </p>
        <div className={styles.trialActions}>
          <button
            className={styles.primaryButton}
            onClick={() => setShowPlansModal(true)}
          >
            Ver planes y suscribirme ahora
          </button>
        </div>
      </div>

      <PlansDisplay
        isOpen={showPlansModal}
        onClose={() => {
          setShowPlansModal(false);
          setProcessingPlanId(null);
        }}
        onSelectPlan={handleSelectPlan}
        currentPlanId={subscription?.planId || null}
        processingPlanId={processingPlanId}
      />

      <Elements stripe={stripePromise}>
        <PaymentModal
          isOpen={showPaymentModal}
          plan={selectedPlan}
          onSuccess={handlePaymentSuccess}
          onClose={handleClosePaymentModal}
        />
      </Elements>
    </div>
  );
};

export default SubscriptionSettings;

