/**
 * Middleware de validación de acceso a timbrado
 */

import { validateBillingAccess } from '@/lib/plan-limits/validate-module-access'
import { getStampAvailability } from './stamp-limits'

/**
 * Valida que el tenant tiene acceso al módulo de facturación
 * y que tiene timbres disponibles
 * @throws Error si no tiene acceso o no tiene timbres
 */
export async function validateStampAccess(tenantId: string): Promise<void> {
  // 1. Verificar que BILLING_ENABLED esté activo
  await validateBillingAccess(tenantId)

  // 2. Verificar disponibilidad de timbres
  const availability = await getStampAvailability(tenantId)
  if (!availability.hasStamps) {
    throw new Error(availability.message || 'No hay timbres disponibles')
  }
}

/**
 * Verifica si el tenant tiene timbres disponibles sin lanzar error
 */
export async function hasStampsAvailable(tenantId: string): Promise<boolean> {
  try {
    const availability = await getStampAvailability(tenantId)
    return availability.hasStamps
  } catch (error) {
    console.error('Error checking stamps availability:', error)
    return false
  }
}
