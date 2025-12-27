'use client'

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react'

interface User {
  id: string
  email: string
  displayName: string
  isSuperAdmin?: boolean
  role?: string
}

interface Tenant {
  id: string
  name: string
  status?: string
}

interface Branch {
  id: string
  name: string
  code: string
  status: 'ACTIVE' | 'INACTIVE'
  isDefault: boolean
}

interface UserContextType {
  user: User | null
  tenant: Tenant | null
  scope: 'PLATFORM' | 'TENANT' | null
  activeBranch: Branch | null
  allowedBranches: Branch[]
  permissions: string[]
  isLoading: boolean
  error: string | null
  fetchUser: () => Promise<void>
  logout: () => Promise<void>
  refreshUser: () => Promise<void>
  switchBranch: (branchId: string) => Promise<boolean>
  refreshBranches: () => Promise<void>
}

const UserContext = createContext<UserContextType | undefined>(undefined)

interface UserProviderProps {
  children: ReactNode
}

export function UserProvider({ children }: UserProviderProps) {
  const [user, setUser] = useState<User | null>(null)
  const [tenant, setTenant] = useState<Tenant | null>(null)
  const [scope, setScope] = useState<'PLATFORM' | 'TENANT' | null>(null)
  const [activeBranch, setActiveBranch] = useState<Branch | null>(null)
  const [allowedBranches, setAllowedBranches] = useState<Branch[]>([])
  const [permissions, setPermissions] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchUser = async () => {
    try {
      setIsLoading(true)
      setError(null)

      const response = await fetch('/api/auth/me')

      if (response.ok) {
        const data = await response.json()

        if (data.scope === 'PLATFORM') {
          setUser({
            id: data.user.id,
            email: data.user.email,
            displayName: data.user.displayName,
            isSuperAdmin: data.user.isSuperAdmin,
            role: data.user.isSuperAdmin ? 'Super Admin' : 'Owner'
          })
          setTenant(data.tenant || null)
          setActiveBranch(data.activeBranch || null)
          setAllowedBranches(data.allowedBranches || [])
          setPermissions(data.permissions || [])
          setScope('PLATFORM')
        } else if (data.scope === 'TENANT') {
          setUser({
            id: data.tenantUser.id,
            email: data.tenantUser.email,
            displayName: data.tenantUser.displayName,
            role: data.tenantUser.role || 'Usuario'
          })
          setTenant({
            id: data.tenantUser.tenantId,
            name: data.tenant.name,
            status: data.tenant.status
          })
          setActiveBranch(data.activeBranch || null)
          setAllowedBranches(data.allowedBranches || [])
          setPermissions(data.permissions || [])
          setScope('TENANT')
        }
      } else if (response.status === 401) {
        // No autenticado, limpiar estado
        setUser(null)
        setTenant(null)
        setActiveBranch(null)
        setAllowedBranches([])
        setPermissions([])
        setScope(null)
      } else {
        throw new Error(`Error ${response.status}: ${response.statusText}`)
      }
    } catch (err) {
      console.error('Error fetching user:', err)
      setError(err instanceof Error ? err.message : 'Error desconocido')
      setUser(null)
      setTenant(null)
      setActiveBranch(null)
      setAllowedBranches([])
      setPermissions([])
      setScope(null)
    } finally {
      setIsLoading(false)
    }
  }

  const logout = async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      })
    } catch (error) {
      console.error('Error during logout:', error)
    } finally {
      // Limpiar estado local
      setUser(null)
      setTenant(null)
      setActiveBranch(null)
      setAllowedBranches([])
      setPermissions([])
      setScope(null)
      setError(null)

      // Limpiar localStorage
      localStorage.removeItem('eureka_saved_sessions')

      // Redirigir a login
      window.location.href = '/login'
    }
  }

  const refreshUser = async () => {
    await fetchUser()
  }

  const switchBranch = async (branchId: string): Promise<boolean> => {
    try {
      const response = await fetch('/api/branches/switch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ branchId })
      })

      if (response.ok) {
        const data = await response.json()

        // Actualizar el estado local
        setActiveBranch(data.activeBranch)

        // Disparar evento personalizado para notificar el cambio
        window.dispatchEvent(new CustomEvent('branchChanged', {
          detail: { activeBranch: data.activeBranch }
        }))

        return true
      } else {
        const errorData = await response.json()
        console.error('Error switching branch:', errorData.error)
        setError(errorData.error || 'Error al cambiar sucursal')
        return false
      }
    } catch (error) {
      console.error('Error switching branch:', error)
      setError('Error de conexión al cambiar sucursal')
      return false
    }
  }

  const refreshBranches = async () => {
    await fetchUser()
  }

  // Cargar usuario al montar el componente
  useEffect(() => {
    fetchUser()
  }, [])

  const value: UserContextType = {
    user,
    tenant,
    scope,
    activeBranch,
    allowedBranches,
    permissions,
    isLoading,
    error,
    fetchUser,
    logout,
    refreshUser,
    switchBranch,
    refreshBranches
  }

  return (
    <UserContext.Provider value={value}>
      {children}
    </UserContext.Provider>
  )
}

export function useUser() {
  const context = useContext(UserContext)
  if (context === undefined) {
    throw new Error('useUser must be used within a UserProvider')
  }
  return context
}

// Hook para obtener el tenantId actual
export function useTenantId(): string | null {
  const { tenant, scope } = useUser()

  if (scope === 'TENANT' && tenant) {
    return tenant.id
  }

  if (scope === 'PLATFORM' && tenant) {
    return tenant.id
  }

  return null
}

