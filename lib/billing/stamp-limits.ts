/**
 * Sistema de gestión de límites de timbres
 * Maneja la verificación y consumo de timbres del plan y de paquetes comprados
 */

import { prisma } from '@/lib/prisma'
import { getTenantPlanLimits } from '@/lib/plan-limits/check-limits'

export interface StampAvailability {
  hasStamps: boolean
  fromPlan: number
  fromPurchased: number
  total: number
  limitReached: boolean
  message?: string
}

/**
 * Obtiene la disponibilidad de timbres para un tenant
 */
export async function getStampAvailability(tenantId: string): Promise<StampAvailability> {
  const now = new Date()
  const currentMonth = now.getMonth() + 1
  const currentYear = now.getFullYear()

  // 0. Verificar si el tenant tiene acceso ilimitado
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { hasUnlimitedAccess: true }
  })

  // 1. Obtener límite del plan
  const limits = await getTenantPlanLimits(tenantId)
  // Si no hay suscripción activa, el límite del plan es 0
  let monthlyLimit = 0
  if (limits) {
    const stampLimit = limits.get('MAX_MONTHLY_STAMPS')
    if (stampLimit) {
      monthlyLimit = parseInt(stampLimit.value || '0', 10)
    }
  }

  // Si tiene acceso ilimitado, otorgar mínimo 10 timbres del plan
  const unlimitedDefaultStamps = tenant?.hasUnlimitedAccess ? 10 : 0
  const effectivePlanLimit = Math.max(monthlyLimit, unlimitedDefaultStamps)

  // 2. Contar consumo del mes actual del plan
  const planConsumptions = await prisma.stampConsumption.count({
    where: {
      tenantId,
      periodMonth: currentMonth,
      periodYear: currentYear,
      source: 'PLAN'
    }
  })

  const fromPlan = Math.max(0, effectivePlanLimit - planConsumptions)

  // 3. Sumar timbres disponibles de paquetes comprados
  const credits = await prisma.stampCredit.findMany({
    where: {
      tenantId,
      status: 'ACTIVE'
    },
    select: {
      quantity: true,
      used: true
    }
  })

  const fromPurchased = credits.reduce((acc, credit) => {
    return acc + (credit.quantity - credit.used)
  }, 0)

  const total = fromPlan + fromPurchased
  const hasStamps = total > 0

  return {
    hasStamps,
    fromPlan,
    fromPurchased,
    total,
    limitReached: !hasStamps,
    message: !hasStamps
      ? 'No tienes timbres disponibles. Compra un paquete para continuar.'
      : undefined
  }
}

/**
 * Consume un timbre al timbrar una factura
 * Prioriza: 1) Timbres del plan, 2) Timbres comprados (FIFO)
 */
export async function consumeStamp(
  tenantId: string,
  invoiceId: string
): Promise<{ ok: boolean; error?: string }> {
  return await prisma.$transaction(async (tx) => {
    const now = new Date()
    const currentMonth = now.getMonth() + 1
    const currentYear = now.getFullYear()

    // 0. Verificar si el tenant tiene acceso ilimitado
    const tenant = await tx.tenant.findUnique({
      where: { id: tenantId },
      select: { hasUnlimitedAccess: true }
    })

    // 1. Intentar consumir del plan primero
    const limits = await getTenantPlanLimits(tenantId)
    // Si no hay suscripción activa, el límite del plan es 0
    let monthlyLimit = 0
    if (limits) {
      const stampLimit = limits.get('MAX_MONTHLY_STAMPS')
      if (stampLimit) {
        monthlyLimit = parseInt(stampLimit.value || '0', 10)
      }
    }

    // Si tiene acceso ilimitado, otorgar mínimo 10 timbres del plan
    const unlimitedDefaultStamps = tenant?.hasUnlimitedAccess ? 10 : 0
    const effectivePlanLimit = Math.max(monthlyLimit, unlimitedDefaultStamps)

    const planConsumptions = await tx.stampConsumption.count({
      where: {
        tenantId,
        periodMonth: currentMonth,
        periodYear: currentYear,
        source: 'PLAN'
      }
    })

    if (planConsumptions < effectivePlanLimit) {
      // Consumir del plan
      await tx.stampConsumption.create({
        data: {
          tenantId,
          invoiceId,
          creditId: null,
          periodMonth: currentMonth,
          periodYear: currentYear,
          source: 'PLAN'
        }
      })
      return { ok: true }
    }

    // 2. Si no hay del plan, consumir de paquetes comprados (FIFO)
    const credit = await tx.stampCredit.findFirst({
      where: {
        tenantId,
        status: 'ACTIVE',
        used: { lt: prisma.stampCredit.fields.quantity }
      },
      orderBy: { purchasedAt: 'asc' }
    })

    if (!credit) {
      return {
        ok: false,
        error: 'No tienes timbres disponibles. Compra un paquete para continuar.'
      }
    }

    // Incrementar contador de uso
    const newUsed = credit.used + 1
    const newStatus = newUsed >= credit.quantity ? 'EXHAUSTED' : 'ACTIVE'

    await tx.stampCredit.update({
      where: { id: credit.id },
      data: {
        used: newUsed,
        status: newStatus
      }
    })

    await tx.stampConsumption.create({
      data: {
        tenantId,
        invoiceId,
        creditId: credit.id,
        periodMonth: currentMonth,
        periodYear: currentYear,
        source: 'PURCHASED'
      }
    })

    return { ok: true }
  })
}

/**
 * Obtiene el historial de consumo de timbres
 */
export async function getStampConsumptionHistory(
  tenantId: string,
  options?: {
    month?: number
    year?: number
    limit?: number
    offset?: number
  }
) {
  const where: any = { tenantId }

  if (options?.month) where.periodMonth = options.month
  if (options?.year) where.periodYear = options.year

  const [consumptions, total] = await Promise.all([
    prisma.stampConsumption.findMany({
      where,
      include: {
        invoice: {
          select: {
            id: true,
            uuid: true,
            serie: true,
            folio: true,
            total: true,
            nombreReceptor: true,
            createdAt: true
          }
        },
        credit: {
          select: {
            id: true,
            package: {
              select: {
                name: true
              }
            }
          }
        }
      },
      orderBy: { consumedAt: 'desc' },
      take: options?.limit || 50,
      skip: options?.offset || 0
    }),
    prisma.stampConsumption.count({ where })
  ])

  return { consumptions, total }
}

/**
 * Obtiene el historial de créditos (paquetes comprados)
 */
export async function getStampCreditsHistory(
  tenantId: string,
  options?: {
    limit?: number
    offset?: number
  }
) {
  const [credits, total] = await Promise.all([
    prisma.stampCredit.findMany({
      where: { tenantId },
      include: {
        package: {
          select: {
            id: true,
            name: true,
            quantity: true,
            price: true
          }
        }
      },
      orderBy: { purchasedAt: 'desc' },
      take: options?.limit || 50,
      skip: options?.offset || 0
    }),
    prisma.stampCredit.count({ where: { tenantId } })
  ])

  return { credits, total }
}
