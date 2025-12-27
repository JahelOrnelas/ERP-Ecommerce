'use client';

import React, { useState } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import styles from './CancelSubscriptionModal.module.css';

const CancelSubscriptionModal = ({ isOpen, subscription, onCancel, onClose }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [cancelAtPeriodEnd, setCancelAtPeriodEnd] = useState(true);

  if (!isOpen || !subscription || !subscription.stripeSubscriptionId) return null;

  const handleCancelSubscription = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch('/api/stripe/cancel-subscription', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          subscriptionId: subscription.stripeSubscriptionId,
          cancelAtPeriodEnd,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al cancelar la suscripción');
      }

      const data = await response.json();
      onCancel(data);
    } catch (err) {
      console.error('Error canceling subscription:', err);
      setError(err.message || 'Error al cancelar la suscripción');
    } finally {
      setLoading(false);
    }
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

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <h3>Cancelar suscripción</h3>
          <button
            className={styles.closeButton}
            onClick={onClose}
            aria-label="Cerrar"
          >
            <X size={24} />
          </button>
        </div>

        <div className={styles.content}>
          {error && (
            <div className={styles.error}>
              {error}
            </div>
          )}

          <div className={styles.warningBox}>
            <div className={styles.warningHeader}>
              <AlertTriangle size={24} />
              <h4>¿Estás seguro de cancelar tu suscripción?</h4>
            </div>
            <p>
              Al cancelar tu suscripción, perderás acceso a todas las funciones premium
              al finalizar el período actual.
            </p>
          </div>

          <div className={styles.subscriptionInfo}>
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Plan actual:</span>
              <span className={styles.infoValue}>{subscription.planName}</span>
            </div>
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Próxima renovación:</span>
              <span className={styles.infoValue}>
                {formatDate(subscription.currentPeriodEnd)}
              </span>
            </div>
          </div>

          <div className={styles.cancelOptions}>
            <label className={styles.radioLabel}>
              <input
                type="radio"
                name="cancelType"
                checked={cancelAtPeriodEnd}
                onChange={() => setCancelAtPeriodEnd(true)}
                disabled={loading}
              />
              <div className={styles.radioContent}>
                <strong>Cancelar al final del período</strong>
                <p>
                  Tu suscripción seguirá activa hasta el {formatDate(subscription.currentPeriodEnd)}.
                  Podrás usar todas las funciones hasta entonces.
                </p>
              </div>
            </label>

            <label className={styles.radioLabel}>
              <input
                type="radio"
                name="cancelType"
                checked={!cancelAtPeriodEnd}
                onChange={() => setCancelAtPeriodEnd(false)}
                disabled={loading}
              />
              <div className={styles.radioContent}>
                <strong>Cancelar inmediatamente</strong>
                <p>
                  Tu suscripción se cancelará ahora y perderás acceso inmediatamente.
                  No se realizará ningún reembolso.
                </p>
              </div>
            </label>
          </div>

          <div className={styles.footer}>
            <button
              type="button"
              className={styles.cancelButton}
              onClick={onClose}
              disabled={loading}
            >
              Mantener suscripción
            </button>
            <button
              type="button"
              className={styles.confirmButton}
              onClick={handleCancelSubscription}
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className={styles.spinner}></span>
                  Cancelando...
                </>
              ) : (
                'Confirmar cancelación'
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CancelSubscriptionModal;

