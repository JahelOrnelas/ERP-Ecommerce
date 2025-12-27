'use client';

import React, { useState } from 'react';
import { useUser } from '../../contexts/UserContext';
import PlansDisplay from '../Settings/Subscription/PlansDisplay';
import { useSubscription } from '../../hooks/useSubscription';
import { useToast } from '../../hooks/useToast';
import Toast from '../UI/Toast/Toast';
import styles from './UpgradeModal.module.css';

/**
 * Modal reutilizable para sugerir actualización de plan
 * @param {Object} props
 * @param {boolean} props.isOpen - Si el modal está abierto
 * @param {Function} props.onClose - Función para cerrar el modal
 * @param {string} props.title - Título del modal
 * @param {string} props.message - Mensaje personalizado
 * @param {string} props.featureName - Nombre de la característica bloqueada
 * @param {string} props.limitCode - Código del límite (opcional, para mostrar info específica)
 */
export default function UpgradeModal({
  isOpen,
  onClose,
  title = 'Actualiza tu Plan',
  message,
  featureName,
  limitCode
}) {
  const { user, scope } = useUser();
  const { subscription, refreshSubscription } = useSubscription();
  const { toasts, dismissToast, showSuccess, showError } = useToast();
  const [showPlansModal, setShowPlansModal] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [processingPlanId, setProcessingPlanId] = useState(null);

  // Verificar si el usuario es OWNER del tenant
  const isOwner = scope === 'TENANT' && user?.role === 'OWNER';

  const handleUpgrade = () => {
    setShowPlansModal(true);
    // No cerrar el modal de upgrade, solo mostrar el de planes encima
  };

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
        onClose(); // Cerrar también el modal de upgrade
      } catch (err) {
        console.error('Error changing plan:', err);
        setProcessingPlanId(null);
        showError(err.message || 'Error al cambiar el plan', 'Error');
      }
    } else {
      // Si no tiene suscripción activa, solo mostrar mensaje
      // (el pago se manejaría desde SubscriptionSettings)
      showError('Por favor, suscríbete desde la sección de Mi Suscripción en Configuración', 'Suscripción requerida');
      setShowPlansModal(false);
    }
  };

  if (!isOpen) return null;

  const defaultMessage = featureName
    ? `${featureName} no está disponible en tu plan actual.`
    : 'Esta función no está disponible en tu plan actual.';

  return (
    <>
      {/* Overlay */}
      <div 
        className={styles.overlay} 
        onClick={showPlansModal ? undefined : onClose} 
        style={{ 
          zIndex: showPlansModal ? 9997 : 9999,
          pointerEvents: showPlansModal ? 'none' : 'auto'
        }} 
      />

      {/* Modal */}
      <div className={styles.modal} style={{ zIndex: showPlansModal ? 9998 : 10000 }}>
        <div className={styles.modalHeader}>
          <h2 className={styles.modalTitle}>{title}</h2>
          <button
            onClick={showPlansModal ? undefined : onClose}
            className={styles.closeButton}
            aria-label="Cerrar"
            disabled={showPlansModal}
            style={{ opacity: showPlansModal ? 0.5 : 1, cursor: showPlansModal ? 'not-allowed' : 'pointer' }}
          >
            ×
          </button>
        </div>

        <div className={styles.modalBody}>
          <div className={styles.iconContainer}>
            <svg
              className={styles.icon}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13 10V3L4 14h7v7l9-11h-7z"
              />
            </svg>
            <svg
              className={styles.icon}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
              />
            </svg>
          </div>

          <p className={styles.message}>
            {message || defaultMessage}
          </p>

          <p className={styles.submessage}>
            Actualiza tu plan para desbloquear esta función y muchas más.
          </p>

          {/* Beneficios de actualizar */}
          <div className={styles.benefits}>
            <h3 className={styles.benefitsTitle}>Al actualizar obtendrás:</h3>
            <ul className={styles.benefitsList}>
              <li>✓ Acceso a todas las funcionalidades premium</li>
              <li>✓ Límites más altos para tu negocio</li>
              <li>✓ Soporte prioritario</li>
              <li>✓ Actualizaciones y mejoras continuas</li>
            </ul>
          </div>
        </div>

        <div className={styles.modalFooter}>
          <button
            onClick={showPlansModal ? undefined : onClose}
            className={styles.cancelButton}
            disabled={showPlansModal}
            style={{ opacity: showPlansModal ? 0.5 : 1, cursor: showPlansModal ? 'not-allowed' : 'pointer' }}
          >
            Cancelar
          </button>
          {isOwner && (
            <button
              onClick={handleUpgrade}
              className={styles.upgradeButton}
              disabled={showPlansModal}
              style={{ opacity: showPlansModal ? 0.5 : 1, cursor: showPlansModal ? 'not-allowed' : 'pointer' }}
            >
              Ver Planes
            </button>
          )}
        </div>
      </div>

      {/* Toast Container */}
      <div style={{ position: 'fixed', top: '20px', right: '20px', zIndex: 10003 }}>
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

      {/* Modal de selección de planes */}
      {showPlansModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 10001 }}>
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
        </div>
      )}
    </>
  );
}

