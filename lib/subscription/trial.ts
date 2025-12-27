import { prisma } from '../prisma'

const TRIAL_DAYS = 15

export interface TrialStatus {
  isInTrial: boolean
  trialEndsAt: Date | null
  daysRemaining: number
  hasExpired: boolean
}

export interface SubscriptionStatusResult {
  trial: TrialStatus
  subscription: {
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
  hasStripeCustomerId: boolean
  hasUnlimitedAccess: boolean
}

/**
 * Calcula el estado del trial basado en la fecha de creación del tenant
 */
export function calculateTrialStatus(tenant: {
  createdAt: Date
  trialEndsAt: Date | null
  isInTrial: boolean
}): TrialStatus {
  const now = new Date()

  // Si ya no está en trial, retornar estado expirado
  if (!tenant.isInTrial) {
    return {
      isInTrial: false,
      trialEndsAt: tenant.trialEndsAt,
      daysRemaining: 0,
      hasExpired: true,
    }
  }

  // Calcular fecha de fin del trial
  const trialEnd = tenant.trialEndsAt || new Date(tenant.createdAt)
  if (!tenant.trialEndsAt) {
    trialEnd.setDate(trialEnd.getDate() + TRIAL_DAYS)
  }

  // Calcular días restantes
  const diffTime = trialEnd.getTime() - now.getTime()
  const daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

  const hasExpired = daysRemaining <= 0

  return {
    isInTrial: !hasExpired,
    trialEndsAt: trialEnd,
    daysRemaining: Math.max(0, daysRemaining),
    hasExpired,
  }
}

/**
 * Actualiza el estado isInTrial a false si el trial expiró
 */
export async function updateTrialStatusIfExpired(tenantId: string): Promise<boolean> {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: {
      id: true,
      createdAt: true,
      trialEndsAt: true,
      isInTrial: true,
      hasUnlimitedAccess: true,
    },
  })

  if (!tenant) {
    throw new Error(`Tenant ${tenantId} not found`)
  }

  // Si tiene acceso ilimitado, no actualizar el estado del trial
  if (tenant.hasUnlimitedAccess) {
    return false
  }

  // Si ya no está en trial, no hacer nada
  if (!tenant.isInTrial) {
    return false
  }

  const trialStatus = calculateTrialStatus(tenant)

  // Si el trial expiró, actualizar el campo
  if (trialStatus.hasExpired) {
    await prisma.tenant.update({
      where: { id: tenantId },
      data: { isInTrial: false },
    })
    return true
  }

  return false
}

/**
 * Obtiene el estado completo de trial y suscripción de un tenant
 */
export async function getTenantSubscriptionStatus(
  tenantId: string
): Promise<SubscriptionStatusResult> {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: {
      id: true,
      createdAt: true,
      trialEndsAt: true,
      isInTrial: true,
      hasUnlimitedAccess: true,
      ownerUserId: true,
      subscriptions: {
        where: {
          status: 'ACTIVE',
        },
        include: {
          plan: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
        take: 1,
      },
    },
  })

  if (!tenant) {
    throw new Error(`Tenant ${tenantId} not found`)
  }

  // Obtener información del owner para stripe customer
  let hasStripeCustomerId = false
  if (tenant.ownerUserId) {
    const owner = await prisma.user.findUnique({
      where: { id: tenant.ownerUserId },
      select: { stripeCustomerId: true },
    })
    hasStripeCustomerId = !!owner?.stripeCustomerId
  }

  // Calcular estado del trial
  const trialStatus = calculateTrialStatus(tenant)

  // Obtener suscripción activa
  const activeSubscription = tenant.subscriptions[0] || null

  return {
    trial: trialStatus,
    subscription: {
      hasActiveSubscription: !!activeSubscription,
      planId: activeSubscription?.planId || null,
      planName: activeSubscription?.plan?.name || null,
      status: activeSubscription?.status || null,
      currentPeriodEnd: activeSubscription?.currentPeriodEnd || null,
      stripeSubscriptionId: activeSubscription?.stripeSubscriptionId || null,
      stripeCustomerId: activeSubscription?.stripeCustomerId || null,
      paymentMethodLast4: activeSubscription?.paymentMethodLast4 || null,
      cancelAtPeriodEnd: activeSubscription?.cancelAtPeriodEnd || null,
    },
    hasStripeCustomerId,
    hasUnlimitedAccess: tenant.hasUnlimitedAccess,
  }
}

/**
 * Verifica los límites del plan para un tenant
 * Si tiene acceso ilimitado, retorna sin límites inmediatamente
 * Durante el trial, retorna sin límites (valores muy altos)
 * Si tiene suscripción, retorna los límites del plan
 */
export async function checkPlanLimits(
  tenantId: string,
  limitCode: string
): Promise<{ value: any; hasLimit: boolean; isInTrial: boolean }> {
  // Verificar acceso ilimitado PRIMERO (prioridad absoluta)
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { hasUnlimitedAccess: true },
  })

  if (tenant?.hasUnlimitedAccess) {
    return {
      value: null,
      hasLimit: false,
      isInTrial: false,
    }
  }

  const status = await getTenantSubscriptionStatus(tenantId)

  // Durante el trial, no hay límites
  if (status.trial.isInTrial) {
    return {
      value: null,
      hasLimit: false,
      isInTrial: true,
    }
  }

  // Si no tiene suscripción activa y el trial expiró, retornar límites muy restrictivos
  if (!status.subscription.hasActiveSubscription) {
    return {
      value: 0,
      hasLimit: true,
      isInTrial: false,
    }
  }

  // Obtener el límite del plan actual
  const limitValue = await prisma.planLimitValue.findFirst({
    where: {
      planId: status.subscription.planId!,
      limit: {
        code: limitCode,
      },
    },
    include: {
      limit: true,
    },
  })

  if (!limitValue) {
    // Si no se encuentra el límite, asumir sin límite
    return {
      value: null,
      hasLimit: false,
      isInTrial: false,
    }
  }

  // Parsear el valor según el tipo
  let parsedValue: any = limitValue.value
  if (limitValue.limit.type === 'NUMERIC') {
    parsedValue = parseFloat(limitValue.value)
  } else if (limitValue.limit.type === 'BOOLEAN') {
    parsedValue = limitValue.value === 'true'
  }

  return {
    value: parsedValue,
    hasLimit: true,
    isInTrial: false,
  }
}

/**
 * Verifica si un tenant puede usar una característica específica
 * Si tiene acceso ilimitado, siempre retorna true
 */
export async function canUseFeature(
  tenantId: string,
  limitCode: string
): Promise<boolean> {
  // Verificar acceso ilimitado PRIMERO (prioridad absoluta)
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { hasUnlimitedAccess: true },
  })

  if (tenant?.hasUnlimitedAccess) {
    return true
  }

  const limit = await checkPlanLimits(tenantId, limitCode)

  // Durante el trial, todo está permitido
  if (limit.isInTrial) {
    return true
  }

  // Sin límite, está permitido
  if (!limit.hasLimit) {
    return true
  }

  // Si es booleano, retornar directamente
  if (typeof limit.value === 'boolean') {
    return limit.value
  }

  // Si es numérico y mayor a 0, está permitido
  if (typeof limit.value === 'number') {
    return limit.value > 0
  }

  return false
}

/**
 * Inicializa el trial para un nuevo tenant
 */
export async function initializeTrial(tenantId: string): Promise<void> {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { createdAt: true, trialEndsAt: true },
  })

  if (!tenant) {
    throw new Error(`Tenant ${tenantId} not found`)
  }

  // Si ya tiene trialEndsAt configurado, no hacer nada
  if (tenant.trialEndsAt) {
    return
  }

  // Calcular fecha de fin del trial
  const trialEndsAt = new Date(tenant.createdAt)
  trialEndsAt.setDate(trialEndsAt.getDate() + TRIAL_DAYS)

  // Actualizar tenant
  await prisma.tenant.update({
    where: { id: tenantId },
    data: {
      trialEndsAt,
      isInTrial: true,
    },
  })
}

