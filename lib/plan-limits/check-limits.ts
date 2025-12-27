// Utilidades para validar límites de planes de suscripción
import { prisma } from '@/lib/prisma';
import { LimitType, getLimitByCode } from './plan-limits-config';

export interface PlanLimitResult {
  allowed: boolean;
  limitValue?: number | boolean | string;
  currentValue?: number;
  error?: string;
}

/**
 * Obtener todos los límites del plan activo del tenant
 */
export async function getTenantPlanLimits(tenantId: string) {
  try {
    // Obtener suscripción activa del tenant
    const subscription = await prisma.subscription.findFirst({
      where: {
        tenantId,
        status: 'ACTIVE'
      },
      include: {
        plan: {
          include: {
            limitValues: {
              include: {
                limit: true
              }
            }
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    if (!subscription) {
      console.log(`[PLAN_LIMITS] No active subscription found for tenant ${tenantId}`);
      return null;
    }

    // Convertir a un mapa de código -> valor
    const limitsMap = new Map<string, { value: string; type: LimitType; metadata?: any }>();
    
    subscription.plan.limitValues.forEach(limitValue => {
      limitsMap.set(limitValue.limit.code, {
        value: limitValue.value,
        type: limitValue.limit.type as LimitType,
        metadata: limitValue.limit.metadata
      });
    });

    console.log(`[PLAN_LIMITS] Found ${limitsMap.size} limits for tenant ${tenantId}, plan ${subscription.plan.code}`);
    return limitsMap;
  } catch (error) {
    console.error('Error getting tenant plan limits:', error);
    return null;
  }
}

/**
 * Obtener valor específico de un límite
 */
export async function getLimitValue(
  tenantId: string,
  limitCode: string
): Promise<number | boolean | string | null> {
  try {
    const limits = await getTenantPlanLimits(tenantId);
    if (!limits) return null;

    const limit = limits.get(limitCode);
    if (!limit) return null;

    // Parsear según el tipo
    switch (limit.type) {
      case LimitType.NUMERIC:
        return parseFloat(limit.value);
      case LimitType.BOOLEAN:
        return limit.value === 'true';
      case LimitType.STRING:
        return limit.value;
      default:
        return limit.value;
    }
  } catch (error) {
    console.error(`Error getting limit value for ${limitCode}:`, error);
    return null;
  }
}

/**
 * Validar límites numéricos fijos (usuarios, sucursales, productos, etc.)
 */
export async function checkNumericLimit(
  tenantId: string,
  limitCode: string,
  currentCount: number
): Promise<PlanLimitResult> {
  try {
    // Verificar acceso ilimitado primero (tiene prioridad sobre todo)
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { hasUnlimitedAccess: true, isInTrial: true, trialEndsAt: true }
    });

    // Si tiene acceso ilimitado, permitir todo
    if (tenant?.hasUnlimitedAccess) {
      return { allowed: true };
    }

    // Durante el trial, permitir todo
    if (tenant?.isInTrial && tenant.trialEndsAt && tenant.trialEndsAt > new Date()) {
      return { allowed: true };
    }

    const limitValue = await getLimitValue(tenantId, limitCode);
    
    if (limitValue === null) {
      // Si no hay límite configurado, denegar por seguridad
      return {
        allowed: false,
        error: 'No se pudo verificar el límite de tu plan'
      };
    }

    const limit = Number(limitValue);
    const allowed = currentCount < limit;

    return {
      allowed,
      limitValue: limit,
      currentValue: currentCount,
      error: allowed ? undefined : formatLimitError(limitCode, currentCount, limit)
    };
  } catch (error) {
    console.error(`Error checking numeric limit ${limitCode}:`, error);
    return {
      allowed: false,
      error: 'Error al verificar el límite'
    };
  }
}

/**
 * Validar límites mensuales (ventas, etc.)
 */
export async function checkMonthlyLimit(
  tenantId: string,
  limitCode: string,
  currentMonthCount: number
): Promise<PlanLimitResult> {
  try {
    // Verificar acceso ilimitado primero (tiene prioridad sobre todo)
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { hasUnlimitedAccess: true, isInTrial: true, trialEndsAt: true }
    });

    // Si tiene acceso ilimitado, permitir todo
    if (tenant?.hasUnlimitedAccess) {
      return { allowed: true };
    }

    // Durante el trial, permitir todo
    if (tenant?.isInTrial && tenant.trialEndsAt && tenant.trialEndsAt > new Date()) {
      return { allowed: true };
    }

    const limitValue = await getLimitValue(tenantId, limitCode);
    
    if (limitValue === null) {
      return {
        allowed: false,
        error: 'No se pudo verificar el límite mensual de tu plan'
      };
    }

    const limit = Number(limitValue);
    const allowed = currentMonthCount < limit;

    return {
      allowed,
      limitValue: limit,
      currentValue: currentMonthCount,
      error: allowed ? undefined : formatLimitError(limitCode, currentMonthCount, limit, true)
    };
  } catch (error) {
    console.error(`Error checking monthly limit ${limitCode}:`, error);
    return {
      allowed: false,
      error: 'Error al verificar el límite mensual'
    };
  }
}

/**
 * Validar permisos booleanos (módulos habilitados/deshabilitados)
 */
export async function checkBooleanLimit(
  tenantId: string,
  limitCode: string
): Promise<PlanLimitResult> {
  try {
    // Verificar acceso ilimitado primero (tiene prioridad sobre todo)
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { hasUnlimitedAccess: true, isInTrial: true, trialEndsAt: true, createdAt: true }
    });

    // Si tiene acceso ilimitado, permitir todo
    if (tenant?.hasUnlimitedAccess) {
      return { allowed: true, limitValue: true };
    }

    // Durante el trial, permitir todo
    if (tenant?.isInTrial) {
      // Si tiene trialEndsAt configurado, verificar que no haya expirado
      if (tenant.trialEndsAt) {
        if (tenant.trialEndsAt > new Date()) {
          return { allowed: true, limitValue: true };
        }
      } else {
        // Si no tiene trialEndsAt pero isInTrial es true, calcular basándose en createdAt
        // Esto maneja tenants creados antes de que se implementara la inicialización automática
        const TRIAL_DAYS = 15;
        const trialEndsAt = new Date(tenant.createdAt);
        trialEndsAt.setDate(trialEndsAt.getDate() + TRIAL_DAYS);
        
        if (trialEndsAt > new Date()) {
          // Intentar actualizar el tenant con trialEndsAt calculado (en background, no bloquear)
          prisma.tenant.update({
            where: { id: tenantId },
            data: { trialEndsAt }
          }).catch(err => console.error('Error actualizando trialEndsAt:', err));
          
          return { allowed: true, limitValue: true };
        }
      }
    }

    const limitValue = await getLimitValue(tenantId, limitCode);
    
    if (limitValue === null) {
      console.log(`[PLAN_LIMITS] Limit ${limitCode} not found for tenant ${tenantId} - denying access`);
      return {
        allowed: false,
        limitValue: false,
        error: 'No se pudo verificar el permiso. Asegúrate de tener una suscripción activa.'
      };
    }

    const allowed = Boolean(limitValue);
    console.log(`[PLAN_LIMITS] Limit ${limitCode} for tenant ${tenantId}: ${limitValue} (allowed: ${allowed})`);

    return {
      allowed,
      limitValue: allowed,
      error: allowed ? undefined : formatModuleError(limitCode)
    };
  } catch (error) {
    console.error(`Error checking boolean limit ${limitCode}:`, error);
    return {
      allowed: false,
      limitValue: false,
      error: 'Error al verificar el permiso'
    };
  }
}

/**
 * Generar mensajes de error con sugerencia de upgrade
 */
export function formatLimitError(
  limitCode: string,
  currentValue: number,
  limitValue: number,
  isMonthly: boolean = false
): string {
  const limitConfig = getLimitByCode(limitCode);
  const limitName = limitConfig?.name || 'este recurso';
  const period = isMonthly ? ' este mes' : '';

  return `Has alcanzado el límite de ${limitName.toLowerCase()} de tu plan (${currentValue}/${limitValue}${period}). Actualiza tu plan para continuar.`;
}

/**
 * Generar mensajes de error para módulos deshabilitados
 */
export function formatModuleError(limitCode: string): string {
  const limitConfig = getLimitByCode(limitCode);
  const moduleName = limitConfig?.name || 'este módulo';

  return `${moduleName} no está disponible en tu plan actual. Actualiza tu plan para acceder a esta funcionalidad.`;
}

/**
 * Contar recursos del tenant para validación de límites
 */
export async function countTenantResources(tenantId: string) {
  try {
    const [users, branches, products, categories, monthlySales] = await Promise.all([
      // Contar usuarios activos
      prisma.tenantUser.count({
        where: {
          tenantId,
          status: 'ACTIVE'
        }
      }),
      
      // Contar sucursales
      prisma.branch.count({
        where: {
          tenantId
        }
      }),
      
      // Contar productos activos (no eliminados)
      prisma.product.count({
        where: {
          tenantId,
          deletedAt: null
        }
      }),
      
      // Contar categorías
      prisma.category.count({
        where: {
          tenantId
        }
      }),
      
      // Contar ventas del mes actual
      prisma.sale.count({
        where: {
          tenantId,
          createdAt: {
            gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
            lt: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1)
          }
        }
      })
    ]);

    return {
      users,
      branches,
      products,
      categories,
      monthlySales
    };
  } catch (error) {
    console.error('Error counting tenant resources:', error);
    throw error;
  }
}

/**
 * Calcular uso de almacenamiento del tenant (en MB)
 */
export async function calculateStorageUsage(tenantId: string): Promise<number> {
  try {
    // Obtener todas las imágenes del tenant
    const products = await prisma.product.findMany({
      where: {
        tenantId,
        deletedAt: null,
        imageUrl: {
          not: null
        }
      },
      select: {
        imageUrl: true
      }
    });

    const onlineCatalog = await prisma.onlineCatalog.findUnique({
      where: {
        tenantId
      },
      select: {
        bannerUrl: true,
        logoUrl: true
      }
    });

    // En un sistema real, deberías obtener el tamaño real de los archivos
    // Por ahora, estimamos basándonos en la cantidad de imágenes
    // Esto debería mejorarse para obtener el tamaño real del sistema de archivos
    
    let totalSizeMB = 0;
    
    // Estimar ~500KB por imagen de producto
    totalSizeMB += products.length * 0.5;
    
    // Estimar ~1MB por banner y logo
    if (onlineCatalog?.bannerUrl) totalSizeMB += 1;
    if (onlineCatalog?.logoUrl) totalSizeMB += 0.5;

    return Math.round(totalSizeMB * 100) / 100;
  } catch (error) {
    console.error('Error calculating storage usage:', error);
    return 0;
  }
}

