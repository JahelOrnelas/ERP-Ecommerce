/**
 * Helpers de Permisos
 * 
 * Funciones puras para verificar permisos fuera de componentes React.
 * Estas funciones NO son hooks y pueden ser usadas en:
 * - Funciones de utilidad
 * - Configuraciones de rutas
 * - Cálculos y lógica fuera de componentes
 * - Server-side code
 * 
 * Ejemplo de uso:
 * 
 * ```ts
 * import { checkPermission, checkModuleAction } from '@/lib/permissions/permission-helpers'
 * 
 * // En una función de configuración
 * function getAvailableRoutes(userPermissions: string[]) {
 *   const routes = []
 *   
 *   if (checkPermission(userPermissions, 'PRODUCTS_VIEW')) {
 *     routes.push({ path: '/products', label: 'Productos' })
 *   }
 *   
 *   if (checkModuleAction(userPermissions, 'SALES', 'VIEW')) {
 *     routes.push({ path: '/sales', label: 'Ventas' })
 *   }
 *   
 *   return routes
 * }
 * 
 * // En un cálculo de datos
 * function filterActionsByPermissions(actions: Action[], userPermissions: string[]) {
 *   return actions.filter(action => 
 *     checkPermission(userPermissions, action.requiredPermission)
 *   )
 * }
 * ```
 */

/**
 * Verifica si un array de permisos contiene un permiso específico
 * 
 * @param permissions - Array de códigos de permisos del usuario
 * @param permissionCode - Código del permiso a verificar
 * @returns true si el usuario tiene el permiso
 * 
 * @example
 * checkPermission(['PRODUCTS_VIEW', 'PRODUCTS_CREATE'], 'PRODUCTS_VIEW') // true
 * checkPermission(['PRODUCTS_VIEW'], 'PRODUCTS_DELETE') // false
 */
export function checkPermission(permissions: string[], permissionCode: string): boolean {
  return permissions.includes(permissionCode)
}

/**
 * Verifica si el usuario tiene al menos uno de los permisos especificados
 * 
 * @param permissions - Array de códigos de permisos del usuario
 * @param permissionCodes - Array de códigos de permisos a verificar
 * @returns true si tiene al menos uno de los permisos
 * 
 * @example
 * const userPerms = ['PRODUCTS_VIEW', 'SALES_VIEW']
 * checkAnyPermission(userPerms, ['PRODUCTS_EDIT', 'PRODUCTS_VIEW']) // true
 * checkAnyPermission(userPerms, ['PRODUCTS_EDIT', 'PRODUCTS_DELETE']) // false
 */
export function checkAnyPermission(permissions: string[], permissionCodes: string[]): boolean {
  if (permissionCodes.length === 0) return false
  return permissionCodes.some(code => permissions.includes(code))
}

/**
 * Verifica si el usuario tiene todos los permisos especificados
 * 
 * @param permissions - Array de códigos de permisos del usuario
 * @param permissionCodes - Array de códigos de permisos a verificar
 * @returns true si tiene todos los permisos
 * 
 * @example
 * const userPerms = ['PRODUCTS_VIEW', 'PRODUCTS_CREATE', 'PRODUCTS_EDIT']
 * checkAllPermissions(userPerms, ['PRODUCTS_VIEW', 'PRODUCTS_CREATE']) // true
 * checkAllPermissions(userPerms, ['PRODUCTS_VIEW', 'PRODUCTS_DELETE']) // false
 */
export function checkAllPermissions(permissions: string[], permissionCodes: string[]): boolean {
  if (permissionCodes.length === 0) return true
  return permissionCodes.every(code => permissions.includes(code))
}

/**
 * Helper para verificar permiso por módulo y acción
 * Construye el código de permiso como: {MODULE}_{ACTION}
 * 
 * @param permissions - Array de códigos de permisos del usuario
 * @param module - Nombre del módulo (ej: 'PRODUCTS', 'SALES', 'USERS')
 * @param action - Acción a verificar (ej: 'CREATE', 'VIEW', 'EDIT', 'DELETE')
 * @returns true si tiene el permiso
 * 
 * @example
 * const userPerms = ['PRODUCTS_VIEW', 'PRODUCTS_CREATE', 'SALES_VIEW']
 * checkModuleAction(userPerms, 'PRODUCTS', 'CREATE') // true
 * checkModuleAction(userPerms, 'PRODUCTS', 'DELETE') // false
 * checkModuleAction(userPerms, 'SALES', 'VIEW') // true
 */
export function checkModuleAction(
  permissions: string[],
  module: string,
  action: string
): boolean {
  const permissionCode = `${module}_${action}`
  return permissions.includes(permissionCode)
}

/**
 * Filtra un array de items basándose en un permiso requerido
 * Útil para filtrar opciones de menú, acciones, etc.
 * 
 * @param items - Array de items a filtrar
 * @param permissions - Array de códigos de permisos del usuario
 * @param getPermission - Función que extrae el código de permiso de cada item
 * @returns Array filtrado con solo los items permitidos
 * 
 * @example
 * const menuItems = [
 *   { label: 'Ver Productos', permission: 'PRODUCTS_VIEW' },
 *   { label: 'Crear Producto', permission: 'PRODUCTS_CREATE' },
 *   { label: 'Ver Ventas', permission: 'SALES_VIEW' }
 * ]
 * const userPerms = ['PRODUCTS_VIEW', 'SALES_VIEW']
 * const allowedItems = filterByPermission(menuItems, userPerms, item => item.permission)
 * // Resultado: [{ label: 'Ver Productos', ... }, { label: 'Ver Ventas', ... }]
 */
export function filterByPermission<T>(
  items: T[],
  permissions: string[],
  getPermission: (item: T) => string | string[] | undefined
): T[] {
  return items.filter(item => {
    const requiredPermission = getPermission(item)

    if (!requiredPermission) {
      // Si no se especifica permiso, el item está disponible para todos
      return true
    }

    if (typeof requiredPermission === 'string') {
      return checkPermission(permissions, requiredPermission)
    }

    if (Array.isArray(requiredPermission)) {
      // Por defecto, requiere al menos uno de los permisos
      return checkAnyPermission(permissions, requiredPermission)
    }

    return false
  })
}

/**
 * Obtiene una lista de módulos a los que el usuario tiene acceso
 * Basándose en si tiene al menos un permiso de cada módulo
 * 
 * @param permissions - Array de códigos de permisos del usuario
 * @returns Array de nombres de módulos únicos
 * 
 * @example
 * const userPerms = ['PRODUCTS_VIEW', 'PRODUCTS_CREATE', 'SALES_VIEW', 'USERS_EDIT']
 * getAccessibleModules(userPerms) // ['PRODUCTS', 'SALES', 'USERS']
 */
export function getAccessibleModules(permissions: string[]): string[] {
  const modules = new Set<string>()

  permissions.forEach(permission => {
    const parts = permission.split('_')
    if (parts.length >= 2) {
      // El módulo es todo excepto la última parte (la acción)
      const module = parts.slice(0, -1).join('_')
      modules.add(module)
    }
  })

  return Array.from(modules)
}

/**
 * Obtiene todas las acciones que el usuario puede realizar en un módulo específico
 * 
 * @param permissions - Array de códigos de permisos del usuario
 * @param module - Nombre del módulo
 * @returns Array de acciones disponibles para ese módulo
 * 
 * @example
 * const userPerms = ['PRODUCTS_VIEW', 'PRODUCTS_CREATE', 'PRODUCTS_EDIT', 'SALES_VIEW']
 * getModuleActions(userPerms, 'PRODUCTS') // ['VIEW', 'CREATE', 'EDIT']
 * getModuleActions(userPerms, 'SALES') // ['VIEW']
 * getModuleActions(userPerms, 'USERS') // []
 */
export function getModuleActions(permissions: string[], module: string): string[] {
  const actions: string[] = []
  const modulePrefix = `${module}_`

  permissions.forEach(permission => {
    if (permission.startsWith(modulePrefix)) {
      const action = permission.substring(modulePrefix.length)
      actions.push(action)
    }
  })

  return actions
}

