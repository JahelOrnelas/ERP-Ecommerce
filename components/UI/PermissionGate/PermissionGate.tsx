/**
 * Componente PermissionGate
 * 
 * Controla el renderizado de componentes basándose en permisos del usuario.
 * Solo renderiza sus hijos si el usuario tiene los permisos requeridos.
 * 
 * Ejemplos de uso:
 * 
 * ```tsx
 * // Permiso único
 * <PermissionGate permission="PRODUCTS_CREATE">
 *   <button>Crear Producto</button>
 * </PermissionGate>
 * 
 * // Múltiples permisos (al menos uno)
 * <PermissionGate permission={['PRODUCTS_VIEW', 'PRODUCTS_EDIT']}>
 *   <ProductsList />
 * </PermissionGate>
 * 
 * // Múltiples permisos (todos requeridos)
 * <PermissionGate permission={['PRODUCTS_VIEW', 'PRODUCTS_EDIT']} requireAll>
 *   <ProductsEditor />
 * </PermissionGate>
 * 
 * // Con fallback personalizado
 * <PermissionGate 
 *   permission="PRODUCTS_DELETE"
 *   fallback={<div>No tienes permiso para eliminar productos</div>}
 * >
 *   <button>Eliminar</button>
 * </PermissionGate>
 * ```
 */

'use client'

import React, { ReactNode } from 'react'
import { usePermissions } from '@/hooks/usePermissions'
import styles from './PermissionGate.module.css'

interface PermissionGateProps {
  /** Permiso o permisos requeridos (código o array de códigos) */
  permission: string | string[]
  /** Si se pasan múltiples permisos, requiere que tenga todos (default: false) */
  requireAll?: boolean
  /** Elemento a mostrar si no tiene permiso (default: null) */
  fallback?: ReactNode
  /** Contenido a renderizar si tiene permiso */
  children: ReactNode
  /** Clase CSS adicional para el wrapper */
  className?: string
}

export default function PermissionGate({
  permission,
  requireAll = false,
  fallback = null,
  children,
  className = ''
}: PermissionGateProps) {
  const { hasPermission, hasAnyPermission, hasAllPermissions } = usePermissions()

  // Determinar si el usuario tiene acceso
  let hasAccess = false

  if (typeof permission === 'string') {
    // Permiso único
    hasAccess = hasPermission(permission)
  } else if (Array.isArray(permission)) {
    // Múltiples permisos
    if (requireAll) {
      // Requiere todos los permisos
      hasAccess = hasAllPermissions(permission)
    } else {
      // Requiere al menos uno
      hasAccess = hasAnyPermission(permission)
    }
  }

  // Si no tiene acceso, mostrar fallback
  if (!hasAccess) {
    return fallback ? <div className={className}>{fallback}</div> : null
  }

  // Si tiene acceso, renderizar children
  return <>{children}</>
}

