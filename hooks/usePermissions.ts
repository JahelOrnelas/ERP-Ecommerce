/**
 * Hook de Permisos
 * 
 * Proporciona funciones para verificar permisos del usuario autenticado.
 * 
 * Ejemplo de uso:
 * 
 * ```tsx
 * import { usePermissions } from '@/hooks/usePermissions'
 * 
 * function ProductsPage() {
 *   const { hasPermission, canAccess, hasAllPermissions } = usePermissions()
 * 
 *   if (!hasPermission('PRODUCTS_VIEW')) {
 *     return <div>No tienes permiso para ver productos</div>
 *   }
 * 
 *   return (
 *     <div>
 *       <h1>Productos</h1>
 *       {canAccess('PRODUCTS', 'CREATE') && (
 *         <button>Crear Producto</button>
 *       )}
 *     </div>
 *   )
 * }
 * ```
 */

import { useUser } from '@/contexts/UserContext'

export function usePermissions() {
  const { permissions } = useUser()

  /**
   * Verifica si el usuario tiene un permiso específico
   * @param permissionCode - Código del permiso a verificar (ej: 'PRODUCTS_VIEW')
   * @returns true si el usuario tiene el permiso, false en caso contrario
   * 
   * @example
   * hasPermission('PRODUCTS_CREATE') // true si tiene el permiso
   */
  const hasPermission = (permissionCode: string): boolean => {
    return permissions.includes(permissionCode)
  }

  /**
   * Verifica si el usuario tiene al menos uno de los permisos especificados
   * @param permissionCodes - Array de códigos de permisos
   * @returns true si tiene al menos uno de los permisos
   * 
   * @example
   * hasAnyPermission(['PRODUCTS_VIEW', 'PRODUCTS_EDIT']) // true si tiene alguno
   */
  const hasAnyPermission = (permissionCodes: string[]): boolean => {
    if (permissionCodes.length === 0) return false
    return permissionCodes.some(code => permissions.includes(code))
  }

  /**
   * Verifica si el usuario tiene todos los permisos especificados
   * @param permissionCodes - Array de códigos de permisos
   * @returns true si tiene todos los permisos
   * 
   * @example
   * hasAllPermissions(['PRODUCTS_VIEW', 'PRODUCTS_EDIT']) // true solo si tiene ambos
   */
  const hasAllPermissions = (permissionCodes: string[]): boolean => {
    if (permissionCodes.length === 0) return true
    return permissionCodes.every(code => permissions.includes(code))
  }

  /**
   * Helper para verificar permiso por módulo y acción
   * Construye el código de permiso como: {MODULE}_{ACTION}
   * 
   * @param module - Nombre del módulo (ej: 'PRODUCTS')
   * @param action - Acción a verificar (ej: 'CREATE', 'VIEW', 'EDIT', 'DELETE')
   * @returns true si tiene el permiso
   * 
   * @example
   * canAccess('PRODUCTS', 'CREATE') // verifica 'PRODUCTS_CREATE'
   * canAccess('SALES', 'VIEW') // verifica 'SALES_VIEW'
   */
  const canAccess = (module: string, action: string): boolean => {
    const permissionCode = `${module}_${action}`
    return permissions.includes(permissionCode)
  }

  /**
   * Obtiene el array completo de permisos del usuario
   * @returns Array de códigos de permisos
   * 
   * @example
   * getAllPermissions() // ['PRODUCTS_VIEW', 'PRODUCTS_CREATE', ...]
   */
  const getAllPermissions = (): string[] => {
    return [...permissions]
  }

  return {
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    canAccess,
    getAllPermissions,
    permissions
  }
}

