import { useMemo, useCallback } from 'react';
import { useSubscription } from './useSubscription';

export interface ModulePermissions {
  onlineCatalog: boolean;
  billing: boolean;
  advancedReports: boolean;
  inventory: boolean;
  multiBranch: boolean;
  pos: boolean;
  purchases: boolean;
  stockAlerts: boolean;
  batchTracking: boolean;
  discounts: boolean;
}

export interface UsePlanPermissionsResult {
  permissions: ModulePermissions;
  hasModuleAccess: (moduleCode: string) => boolean;
  getLimitValue: (limitCode: string) => string | number | boolean | null;
  isLoading: boolean;
}

/**
 * Hook para obtener permisos de módulos basados en el plan de suscripción
 */
export function usePlanPermissions(): UsePlanPermissionsResult {
  const { planLimits, trialStatus, hasUnlimitedAccess, isLoading } = useSubscription();

  // Función helper para obtener valor de un límite
  const getLimitValue = useCallback((limitCode: string): string | number | boolean | null => {
    // Verificar acceso ilimitado PRIMERO (prioridad absoluta)
    if (hasUnlimitedAccess) {
      // Para límites booleanos, retornar true
      if (limitCode.includes('ENABLED')) {
        return true;
      }
      // Para límites numéricos, retornar un valor muy alto
      return 999999;
    }

    if (!planLimits) return null;

    // Durante el trial, todos los permisos están habilitados
    if (trialStatus?.isActive) {
      // Para límites booleanos durante trial, retornar true
      if (limitCode.includes('ENABLED')) {
        return true;
      }
    }

    // Buscar en todas las categorías
    for (const category of Object.values(planLimits)) {
      const limit = category.find((l: any) => l.code === limitCode);
      if (limit) {
        // Parsear según el tipo
        switch (limit.type) {
          case 'NUMERIC':
            return parseFloat(limit.value);
          case 'BOOLEAN':
            return limit.value === 'true';
          case 'STRING':
            return limit.value;
          default:
            return limit.value;
        }
      }
    }

    return null;
  }, [hasUnlimitedAccess, planLimits, trialStatus]);

  // Calcular permisos de módulos
  const permissions = useMemo<ModulePermissions>(() => {
    // Verificar acceso ilimitado PRIMERO (prioridad absoluta)
    if (hasUnlimitedAccess) {
      return {
        onlineCatalog: true,
        billing: true,
        advancedReports: true,
        inventory: true,
        multiBranch: true,
        pos: true,
        purchases: true,
        stockAlerts: true,
        batchTracking: true,
        discounts: true,
      };
    }

    // Durante el trial, todos los permisos están habilitados
    if (trialStatus?.isActive) {
      return {
        onlineCatalog: true,
        billing: true,
        advancedReports: true,
        inventory: true,
        multiBranch: true,
        pos: true,
        purchases: true,
        stockAlerts: true,
        batchTracking: true,
        discounts: true,
      };
    }

    // Si no hay límites, denegar todo por seguridad
    if (!planLimits) {
      return {
        onlineCatalog: false,
        billing: false,
        advancedReports: false,
        inventory: false,
        multiBranch: false,
        pos: false,
        purchases: false,
        stockAlerts: false,
        batchTracking: false,
        discounts: false,
      };
    }

    return {
      onlineCatalog: Boolean(getLimitValue('ONLINE_CATALOG_ENABLED')),
      billing: Boolean(getLimitValue('BILLING_ENABLED')),
      advancedReports: Boolean(getLimitValue('ADVANCED_REPORTS_ENABLED')),
      inventory: Boolean(getLimitValue('INVENTORY_ENABLED')),
      multiBranch: Boolean(getLimitValue('MULTI_BRANCH_ENABLED')),
      pos: Boolean(getLimitValue('POS_ENABLED')),
      purchases: Boolean(getLimitValue('PURCHASES_ENABLED')),
      stockAlerts: Boolean(getLimitValue('STOCK_ALERTS_ENABLED')),
      batchTracking: Boolean(getLimitValue('BATCH_TRACKING_ENABLED')),
      discounts: Boolean(getLimitValue('DISCOUNT_ENABLED')),
    };
  }, [planLimits, trialStatus, hasUnlimitedAccess, getLimitValue]);

  // Función para verificar acceso a un módulo específico
  const hasModuleAccess = (moduleCode: string): boolean => {
    // Verificar acceso ilimitado PRIMERO (prioridad absoluta)
    if (hasUnlimitedAccess) {
      return true;
    }

    // Durante el trial, permitir todo
    if (trialStatus?.isActive) {
      return true;
    }

    const value = getLimitValue(moduleCode);
    return Boolean(value);
  };

  return {
    permissions,
    hasModuleAccess,
    getLimitValue,
    isLoading,
  };
}

