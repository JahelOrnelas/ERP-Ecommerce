import { useState, useEffect, useCallback } from 'react'

export interface TrialStatus {
  isActive: boolean
  endsAt: Date | null
  daysRemaining: number
  hasExpired: boolean
}

export interface SubscriptionData {
  hasActiveSubscription: boolean
  planId: string | null
  planName: string | null
  status: string | null
  currentPeriodEnd: Date | null
  stripeSubscriptionId: string | null
  stripeCustomerId: string | null
  paymentMethodLast4: string | null
  cancelAtPeriodEnd: boolean | null
}

export interface PlanLimits {
  [category: string]: Array<{
    code: string
    name: string
    description: string | null
    type: string
    value: string
    metadata: any
  }>
}

export interface UseSubscriptionResult {
  subscription: SubscriptionData | null
  trialStatus: TrialStatus | null
  hasStripeCustomerId: boolean
  hasUnlimitedAccess: boolean
  planLimits: PlanLimits | null
  isLoading: boolean
  error: string | null
  refreshSubscription: () => Promise<void>
  canUseFeature: (limitCode: string) => boolean
  cancelSubscription: (subscriptionId: string, cancelAtPeriodEnd?: boolean) => Promise<{ success: boolean; message: string }>
  updatePaymentMethod: (subscriptionId: string, paymentMethodId: string) => Promise<{ success: boolean; message: string }>
}

export function useSubscription(): UseSubscriptionResult {
  const [subscription, setSubscription] = useState<SubscriptionData | null>(null)
  const [trialStatus, setTrialStatus] = useState<TrialStatus | null>(null)
  const [hasStripeCustomerId, setHasStripeCustomerId] = useState(false)
  const [hasUnlimitedAccess, setHasUnlimitedAccess] = useState(false)
  const [planLimits, setPlanLimits] = useState<PlanLimits | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchSubscription = useCallback(async () => {
    try {
      setIsLoading(true)
      setError(null)

      const response = await fetch('/api/subscriptions/me')

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('No autorizado')
        }
        throw new Error('Error al obtener información de suscripción')
      }

      const data = await response.json()

      setTrialStatus(data.trial)
      setSubscription(data.subscription)
      setHasStripeCustomerId(data.hasStripeCustomerId)
      setHasUnlimitedAccess(data.hasUnlimitedAccess || false)
      setPlanLimits(data.planLimits || null)
    } catch (err) {
      console.error('Error fetching subscription:', err)
      setError(err instanceof Error ? err.message : 'Error desconocido')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchSubscription()
  }, [fetchSubscription])

  const refreshSubscription = useCallback(async () => {
    await fetchSubscription()
  }, [fetchSubscription])

  const canUseFeature = useCallback((limitCode: string): boolean => {
    // Verificar acceso ilimitado PRIMERO (prioridad absoluta)
    if (hasUnlimitedAccess) {
      return true
    }

    // Durante el trial, todo está permitido
    if (trialStatus?.isActive) {
      return true
    }

    // Si no hay suscripción activa y el trial expiró, no permitir
    if (!subscription?.hasActiveSubscription && trialStatus?.hasExpired) {
      return false
    }

    // Si tiene suscripción activa, permitir (la verificación de límites específicos se hace en backend)
    return subscription?.hasActiveSubscription || false
  }, [hasUnlimitedAccess, trialStatus, subscription])

  const cancelSubscription = useCallback(async (
    subscriptionId: string,
    cancelAtPeriodEnd: boolean = false
  ): Promise<{ success: boolean; message: string }> => {
    try {
      const response = await fetch('/api/stripe/cancel-subscription', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          subscriptionId,
          cancelAtPeriodEnd,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Error al cancelar la suscripción')
      }

      const data = await response.json()

      // Refrescar información de suscripción después de cancelar
      await refreshSubscription()

      return {
        success: true,
        message: data.message || 'Suscripción cancelada exitosamente',
      }
    } catch (err) {
      console.error('Error canceling subscription:', err)
      throw err
    }
  }, [refreshSubscription])

  const updatePaymentMethod = useCallback(async (
    subscriptionId: string,
    paymentMethodId: string
  ): Promise<{ success: boolean; message: string }> => {
    try {
      const response = await fetch('/api/stripe/update-payment-method', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          subscriptionId,
          paymentMethodId,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Error al actualizar el método de pago')
      }

      const data = await response.json()

      // Refrescar información de suscripción después de actualizar
      await refreshSubscription()

      return {
        success: true,
        message: data.message || 'Método de pago actualizado exitosamente',
      }
    } catch (err) {
      console.error('Error updating payment method:', err)
      throw err
    }
  }, [refreshSubscription])

  return {
    subscription,
    trialStatus,
    hasStripeCustomerId,
    hasUnlimitedAccess,
    planLimits,
    isLoading,
    error,
    refreshSubscription,
    canUseFeature,
    cancelSubscription,
    updatePaymentMethod,
  }
}

