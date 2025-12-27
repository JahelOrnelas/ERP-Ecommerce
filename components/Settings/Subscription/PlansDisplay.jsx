'use client';

import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import styles from './PlansDisplay.module.css';

const PlansDisplay = ({ isOpen, onClose, onSelectPlan, currentPlanId = null, processingPlanId = null }) => {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [billingCycle, setBillingCycle] = useState('MONTHLY');

  useEffect(() => {
    if (isOpen) {
      fetchPlans();
    }
  }, [isOpen, billingCycle]);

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

  const handleSelectPlan = (plan) => {
    onSelectPlan(plan);
  };

  if (!isOpen) return null;

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <div>
            <h2>Elige tu plan</h2>
            <p>Selecciona el plan que mejor se adapte a las necesidades de tu negocio</p>
          </div>
          <button
            className={styles.closeButton}
            onClick={onClose}
            aria-label="Cerrar"
          >
            <X size={24} />
          </button>
        </div>

        <div className={styles.content}>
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

          {loading && (
            <div className={styles.loading}>
              <p>Cargando planes...</p>
            </div>
          )}

          {error && (
            <div className={styles.error}>
              <p>Error: {error}</p>
              <button onClick={fetchPlans}>Reintentar</button>
            </div>
          )}

          {!loading && !error && (
            <div className={styles.plansGrid}>
              {plans.map((plan) => {
                const isRecommended = plan.tag === 'RECOMENDADO' || plan.displayOrder === 2;
                const isCurrentPlan = currentPlanId === plan.id;
                const isProcessing = processingPlanId === plan.id;
                
                return (
                  <div
                    key={plan.id}
                    className={`${styles.planCard} ${
                      isRecommended ? styles.planRecommended : ''
                    } ${
                      isCurrentPlan ? styles.planCurrent : ''
                    } ${
                      isProcessing ? styles.planProcessing : ''
                    }`}
                  >
                    {isRecommended && (
                      <span className={styles.planRibbon}>Más popular</span>
                    )}
                    {isCurrentPlan && (
                      <span className={styles.planCurrentBadge}>Plan actual</span>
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
                        {/* Columna izquierda: Incluye */}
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

                        {/* Columna derecha: Límites importantes */}
                        <div className={styles.planListColumn}>
                          <span className={styles.planSectionTitle}>Límites</span>
                          <ul className={styles.planFeatureList}>
                            {(() => {
                              // Filtrar solo límites importantes
                              const importantLimits = [
                                'MAX_BRANCHES',
                                'MAX_USERS',
                                'BILLING_ENABLED',
                                'MAX_MONTHLY_SALES',
                                'PURCHASES_ENABLED',
                              ];

                              const limitsToShow = [];

                              // Buscar límites importantes en todas las categorías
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
                                let displayValue = limit.value;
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
                                  // Para otros límites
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
                        onClick={() => handleSelectPlan(plan)}
                        disabled={isCurrentPlan || isProcessing}
                      >
                        {isProcessing ? (
                          <>
                            <span className={styles.spinner}></span>
                            Cambiando plan...
                          </>
                        ) : isCurrentPlan ? (
                          'Plan actual'
                        ) : (
                          `Seleccionar ${plan.name}`
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PlansDisplay;

