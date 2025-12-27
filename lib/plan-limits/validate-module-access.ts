// Middleware para validar acceso a módulos en el backend
import { checkBooleanLimit } from './check-limits';

/**
 * Validar que el tenant tiene acceso a un módulo específico
 * @throws Error si el tenant no tiene acceso
 */
export async function validateModuleAccess(
  tenantId: string,
  moduleCode: string
): Promise<void> {
  const limitCheck = await checkBooleanLimit(tenantId, moduleCode);

  if (!limitCheck.allowed) {
    throw new Error(limitCheck.error || `Acceso denegado al módulo ${moduleCode}`);
  }
}

/**
 * Verificar si el tenant tiene acceso a un módulo (sin lanzar error)
 */
export async function hasModuleAccess(
  tenantId: string,
  moduleCode: string
): Promise<boolean> {
  const limitCheck = await checkBooleanLimit(tenantId, moduleCode);
  return limitCheck.allowed;
}

/**
 * Validar acceso al catálogo en línea
 */
export async function validateOnlineCatalogAccess(tenantId: string): Promise<void> {
  await validateModuleAccess(tenantId, 'ONLINE_CATALOG_ENABLED');
}

/**
 * Validar acceso a facturación
 */
export async function validateBillingAccess(tenantId: string): Promise<void> {
  await validateModuleAccess(tenantId, 'BILLING_ENABLED');
}

/**
 * Validar acceso a reportes avanzados
 */
export async function validateAdvancedReportsAccess(tenantId: string): Promise<void> {
  await validateModuleAccess(tenantId, 'ADVANCED_REPORTS_ENABLED');
}

/**
 * Validar acceso al módulo de compras
 */
export async function validatePurchasesAccess(tenantId: string): Promise<void> {
  await validateModuleAccess(tenantId, 'PURCHASES_ENABLED');
}

/**
 * Validar acceso al módulo de inventario
 */
export async function validateInventoryAccess(tenantId: string): Promise<void> {
  await validateModuleAccess(tenantId, 'INVENTORY_ENABLED');
}

/**
 * Validar acceso al POS
 */
export async function validatePOSAccess(tenantId: string): Promise<void> {
  await validateModuleAccess(tenantId, 'POS_ENABLED');
}

/**
 * Validar acceso a multi-sucursal
 */
export async function validateMultiBranchAccess(tenantId: string): Promise<void> {
  await validateModuleAccess(tenantId, 'MULTI_BRANCH_ENABLED');
}

