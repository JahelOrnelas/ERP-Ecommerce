'use client';

import React, { useState, useEffect } from 'react';
import { AlertCircle, CreditCard, Calendar, X } from 'lucide-react';
import { Elements } from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';
import { useSubscription } from '../../hooks/useSubscription';
import { useToast } from '../../hooks/useToast';
import Toast from '../UI/Toast/Toast';
import PlansDisplay from '../Settings/Subscription/PlansDisplay';
import PaymentModal from '../Settings/Subscription/PaymentModal';
import styles from './SubscriptionStatusPage.module.css';

// Inicializar Stripe (usar variable de entorno)
const stripeKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
const stripePromise = stripeKey ? loadStripe(stripeKey) : null;

const SubscriptionStatusPage = () => {
  const {
    subscription,
    trialStatus,
    isLoading,
    error,
    refreshSubscription,
  } = useSubscription();

  const { toasts, dismissToast, showSuccess, showError } = useToast();

  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [accessInfo, setAccessInfo] = useState(null);

  // Obtener información de acceso al cargar
  useEffect(() => {
    const fetchAccessInfo = async () => {
      try {
        const response = await fetch('/api/subscriptions/check-access');
        if (response.ok) {
          const data = await response.json();
          setAccessInfo(data);
          
          // Si ya tiene acceso válido, redirigir a /pos
          if (data.hasAccess) {
            console.log('Acceso válido detectado, redirigiendo a /pos');
            window.location.href = '/pos';
            return;
          }
        }
      } catch (err) {
        console.error('Error obteniendo información de acceso:', err);
      }
    };

    fetchAccessInfo();
  }, []);

  const handleSelectPlan = (plan) => {
    setSelectedPlan(plan);
    setShowPaymentModal(true);
  };

  const handlePaymentSuccess = () => {
    setShowPaymentModal(false);
    setSelectedPlan(null);
    refreshSubscription();
    showSuccess('¡Suscripción activada exitosamente!', 'Éxito');
    // Redirigir a /pos después de un breve delay
    setTimeout(() => {
      window.location.href = '/pos';
    }, 2000);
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

  // Determinar qué mensaje mostrar
  // Prioridad: si tenía suscripción y expiró/canceló, mostrar ese mensaje
  // Si no tenía suscripción y el trial expiró, mostrar mensaje de trial
  // Usar accessInfo.reason si está disponible, de lo contrario inferir del estado
  const subscriptionExpired = accessInfo?.reason === 'subscription_expired' || 
    accessInfo?.reason === 'subscription_canceled' ||
    (subscription?.stripeSubscriptionId && !subscription?.hasActiveSubscription);
  const trialExpired = accessInfo?.reason === 'trial_expired' ||
    (!subscription?.hasActiveSubscription && trialStatus?.hasExpired && !subscriptionExpired);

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
        <h1>Estado de Membresía</h1>
        <p>Tu acceso a Eureka Suite requiere una suscripción activa</p>
      </div>

      {/* Mensaje principal según el estado */}
      {subscriptionExpired ? (
        <div className={styles.statusCard}>
          <div className={styles.statusHeader}>
            <AlertCircle size={32} className={styles.statusIcon} />
            <div>
              <h2>Suscripción Expirada o Cancelada</h2>
              <p className={styles.statusSubtitle}>
                {subscription?.status === 'CANCELED' 
                  ? 'Tu suscripción ha sido cancelada.'
                  : 'Tu suscripción ha expirado.'}
              </p>
            </div>
          </div>
          
          {subscription?.planName && (
            <div className={styles.statusDetails}>
              <div className={styles.detailItem}>
                <span className={styles.detailLabel}>
                  <CreditCard size={16} /> Plan anterior
                </span>
                <span className={styles.detailValue}>
                  {subscription.planName}
                </span>
              </div>
              {subscription.currentPeriodEnd && (
                <div className={styles.detailItem}>
                  <span className={styles.detailLabel}>
                    <Calendar size={16} /> Fecha de expiración
                  </span>
                  <span className={styles.detailValue}>
                    {formatDate(subscription.currentPeriodEnd)}
                  </span>
                </div>
              )}
            </div>
          )}

          <div className={styles.statusMessage}>
            <p>
              Para continuar usando Eureka Suite y acceder a todas las funciones del sistema POS,
              necesitas reactivar tu suscripción. Selecciona un plan a continuación para continuar.
            </p>
          </div>
        </div>
      ) : trialExpired ? (
        <div className={styles.statusCard}>
          <div className={styles.statusHeader}>
            <AlertCircle size={32} className={styles.statusIcon} />
            <div>
              <h2>Período de Prueba Expirado</h2>
              <p className={styles.statusSubtitle}>
                Tu período de prueba de 15 días ha finalizado.
              </p>
            </div>
          </div>

          {trialStatus?.endsAt && (
            <div className={styles.statusDetails}>
              <div className={styles.detailItem}>
                <span className={styles.detailLabel}>
                  <Calendar size={16} /> Fecha de expiración
                </span>
                <span className={styles.detailValue}>
                  {formatDate(trialStatus.endsAt)}
                </span>
              </div>
            </div>
          )}

          <div className={styles.statusMessage}>
            <p>
              Durante tu período de prueba pudiste explorar todas las funciones de Eureka Suite.
              Para continuar usando el sistema y acceder al POS, selecciona un plan que se adapte
              a las necesidades de tu negocio.
            </p>
          </div>
        </div>
      ) : (
        <div className={styles.statusCard}>
          <div className={styles.statusHeader}>
            <AlertCircle size={32} className={styles.statusIcon} />
            <div>
              <h2>Acceso No Disponible</h2>
              <p className={styles.statusSubtitle}>
                No tienes una suscripción activa ni un período de prueba válido.
              </p>
            </div>
          </div>

          <div className={styles.statusMessage}>
            <p>
              Para acceder a Eureka Suite y todas sus funciones, necesitas una suscripción activa.
              Selecciona un plan a continuación para comenzar.
            </p>
          </div>
        </div>
      )}

      {/* Sección de Planes */}
      <div className={styles.plansSection}>
        <h2 className={styles.plansTitle}>Planes Disponibles</h2>
        <p className={styles.plansSubtitle}>
          Elige el plan que mejor se adapte a las necesidades de tu negocio
        </p>
        
        <PlansDisplayInline onSelectPlan={handleSelectPlan} />
      </div>

      {/* Modal de Pago */}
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
};

// Componente inline para mostrar planes (sin modal)
const PlansDisplayInline = ({ onSelectPlan }) => {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [billingCycle, setBillingCycle] = useState('MONTHLY');

  useEffect(() => {
    fetchPlans();
  }, [billingCycle]);

  const fetchPlans = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/plans/active?billingCycle=${billingCycle}`);
      
      if (!response.ok) {
        throw new Error('Error al cargar los planes');
      }

      const data = await response.json();
      setPlans(data.plans || []);
    } catch (err) {
      console.error('Error fetching plans:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const formatPrice = (price) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
    }).format(price);
  };

  const formatCycle = (cycle) => {
    return cycle === 'MONTHLY' ? 'mes' : 'año';
  };

  if (loading) {
    return (
      <div className={styles.plansLoading}>
        <p>Cargando planes...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.plansError}>
        <p>Error: {error}</p>
        <button onClick={fetchPlans}>Reintentar</button>
      </div>
    );
  }

  return (
    <div className={styles.plansContainer}>
      <div className={styles.billingToggle}>
        <button
          className={`${styles.billingOption} ${billingCycle === 'MONTHLY' ? styles.billingOptionActive : ''}`}
          onClick={() => setBillingCycle('MONTHLY')}
        >
          Pago Mensual
        </button>
        <button
          className={`${styles.billingOption} ${billingCycle === 'ANNUAL' ? styles.billingOptionActive : ''}`}
          onClick={() => setBillingCycle('ANNUAL')}
        >
          Pago Anual <span>Ahorra 25%</span>
        </button>
      </div>

      <div className={styles.plansGrid}>
        {plans.map((plan) => {
          const isRecommended = plan.tag === 'RECOMENDADO' || plan.displayOrder === 2;
          
          return (
            <div
              key={plan.id}
              className={`${styles.planCard} ${isRecommended ? styles.planRecommended : ''}`}
            >
              {isRecommended && (
                <span className={styles.planRibbon}>Más popular</span>
              )}

              <div className={styles.planHeader}>
                <span className={styles.planLabel}>Plan</span>
                <h3 className={styles.planName}>{plan.name}</h3>
                <div className={styles.planPrice}>
                  {formatPrice(plan.price)}
                  <span className={styles.planCycle}> / {formatCycle(plan.billingCycle)}</span>
                </div>
                {plan.description && (
                  <p className={styles.planAudience}>{plan.description}</p>
                )}
                {plan.tag && (
                  <span className={styles.planBadge}>{plan.tag}</span>
                )}
              </div>

              <div className={styles.planBody}>
                <div className={styles.planLists}>
                  <div className={styles.planListColumn}>
                    <span className={styles.planSectionTitle}>Incluye</span>
                    <ul className={styles.planFeatureList}>
                      {plan.benefits && Array.isArray(plan.benefits) ? (
                        plan.benefits.map((benefit, index) => (
                          <li key={index}>{benefit}</li>
                        ))
                      ) : plan.benefits && typeof plan.benefits === 'object' ? (
                        Object.values(plan.benefits).map((benefit, index) => (
                          <li key={index}>{benefit}</li>
                        ))
                      ) : plan.features && typeof plan.features === 'object' ? (
                        Object.values(plan.features).map((feature, index) => (
                          <li key={index}>{feature}</li>
                        ))
                      ) : (
                        <li>No hay beneficios especificados</li>
                      )}
                    </ul>
                  </div>

                  <div className={styles.planListColumn}>
                    <span className={styles.planSectionTitle}>Límites</span>
                    <ul className={styles.planFeatureList}>
                      {(() => {
                        const importantLimits = [
                          'MAX_BRANCHES',
                          'MAX_USERS',
                          'BILLING_ENABLED',
                          'MAX_MONTHLY_SALES',
                          'PURCHASES_ENABLED',
                        ];

                        const limitsToShow = [];

                        if (plan.limits) {
                          Object.entries(plan.limits).forEach(([category, limits]) => {
                            limits.forEach((limit) => {
                              if (importantLimits.includes(limit.code)) {
                                limitsToShow.push(limit);
                              }
                            });
                          });
                        }

                        if (limitsToShow.length === 0) {
                          return <li>Sin límites especificados</li>;
                        }

                        return limitsToShow.map((limit) => {
                          let displayText = '';

                          if (limit.code === 'MAX_BRANCHES') {
                            const numValue = parseInt(limit.value);
                            displayText = numValue > 999999 ? 'Sucursales ilimitadas' : `${numValue} sucursal${numValue !== 1 ? 'es' : ''}`;
                          } else if (limit.code === 'MAX_USERS') {
                            const numValue = parseInt(limit.value);
                            displayText = numValue > 999999 ? 'Usuarios ilimitados' : `${numValue} usuario${numValue !== 1 ? 's' : ''}`;
                          } else if (limit.code === 'BILLING_ENABLED') {
                            displayText = limit.value === 'true' ? 'Facturación incluida' : 'Facturación no incluida';
                          } else if (limit.code === 'MAX_MONTHLY_SALES') {
                            const numValue = parseInt(limit.value);
                            displayText = numValue > 999999 ? 'Ventas ilimitadas' : `${numValue} ventas/mes`;
                          } else if (limit.code === 'PURCHASES_ENABLED') {
                            displayText = limit.value === 'true' ? 'Compras habilitadas' : 'Compras no habilitadas';
                          } else {
                            if (limit.type === 'BOOLEAN') {
                              displayText = limit.value === 'true' ? 'Habilitado' : 'No habilitado';
                            } else if (limit.type === 'NUMERIC') {
                              const numValue = parseInt(limit.value);
                              displayText = numValue > 999999 ? 'Ilimitado' : `${numValue}`;
                            } else {
                              displayText = limit.value;
                            }
                            displayText = `${limit.name}: ${displayText}`;
                          }

                          return (
                            <li key={limit.code}>
                              {displayText}
                            </li>
                          );
                        });
                      })()}
                    </ul>
                  </div>
                </div>
              </div>

              <div className={styles.planFooter}>
                <button
                  className={styles.planButton}
                  onClick={() => onSelectPlan(plan)}
                >
                  Seleccionar {plan.name}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default SubscriptionStatusPage;

