# Ejemplos de Uso - Sistema de Permisos

## Ejemplo Completo: Módulo de Productos

Este ejemplo muestra cómo implementar un módulo completo con control de permisos en diferentes niveles.

### 1. Página Principal de Productos

```tsx
// app/products/page.tsx
'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { usePermissions } from '@/hooks/usePermissions'
import PermissionGate from '@/components/UI/PermissionGate'
import ProductsList from '@/components/Products/ProductsList'
import ProductFilters from '@/components/Products/ProductFilters'

export default function ProductsPage() {
  const { hasPermission, canAccess } = usePermissions()
  const router = useRouter()

  // Proteger la página completa
  useEffect(() => {
    if (!hasPermission('PRODUCTS_VIEW')) {
      router.push('/unauthorized')
    }
  }, [hasPermission, router])

  if (!hasPermission('PRODUCTS_VIEW')) {
    return <div>Cargando...</div>
  }

  return (
    <div className="products-page">
      <div className="page-header">
        <h1>Productos</h1>
        
        {/* Botón de crear solo si tiene permiso */}
        <PermissionGate permission="PRODUCTS_CREATE">
          <button onClick={() => router.push('/products/new')}>
            Crear Producto
          </button>
        </PermissionGate>
      </div>

      <ProductFilters />
      
      <ProductsList />

      {/* Sección de importación masiva - requiere permisos especiales */}
      <PermissionGate 
        permission={['PRODUCTS_CREATE', 'SETTINGS_VIEW']}
        requireAll
      >
        <div className="import-section">
          <h2>Importación Masiva</h2>
          <button>Importar desde Excel</button>
        </div>
      </PermissionGate>
    </div>
  )
}
```

### 2. Componente de Lista de Productos

```tsx
// components/Products/ProductsList.tsx
'use client'

import { useState, useEffect } from 'react'
import { usePermissions } from '@/hooks/usePermissions'
import PermissionGate from '@/components/UI/PermissionGate'

interface Product {
  id: string
  name: string
  price: number
  status: 'active' | 'inactive'
}

export default function ProductsList() {
  const [products, setProducts] = useState<Product[]>([])
  const { canAccess } = usePermissions()

  useEffect(() => {
    // Cargar productos
    fetch('/api/products')
      .then(res => res.json())
      .then(setProducts)
  }, [])

  const handleEdit = (productId: string) => {
    window.location.href = `/products/${productId}/edit`
  }

  const handleDelete = async (productId: string) => {
    if (confirm('¿Estás seguro?')) {
      await fetch(`/api/products/${productId}`, { method: 'DELETE' })
      setProducts(products.filter(p => p.id !== productId))
    }
  }

  return (
    <table className="products-table">
      <thead>
        <tr>
          <th>Nombre</th>
          <th>Precio</th>
          <th>Estado</th>
          <th>Acciones</th>
        </tr>
      </thead>
      <tbody>
        {products.map(product => (
          <tr key={product.id}>
            <td>{product.name}</td>
            <td>${product.price}</td>
            <td>{product.status}</td>
            <td className="actions">
              <button onClick={() => window.location.href = `/products/${product.id}`}>
                Ver
              </button>

              {/* Botón editar solo si tiene permiso */}
              {canAccess('PRODUCTS', 'EDIT') && (
                <button onClick={() => handleEdit(product.id)}>
                  Editar
                </button>
              )}

              {/* Botón eliminar con PermissionGate */}
              <PermissionGate permission="PRODUCTS_DELETE">
                <button 
                  onClick={() => handleDelete(product.id)}
                  className="danger"
                >
                  Eliminar
                </button>
              </PermissionGate>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
```

### 3. Formulario de Producto con Campos Condicionales

```tsx
// components/Products/ProductForm.tsx
'use client'

import { useState } from 'react'
import { usePermissions } from '@/hooks/usePermissions'
import PermissionGate from '@/components/UI/PermissionGate'

interface ProductFormProps {
  initialData?: {
    name: string
    description: string
    price: number
    cost?: number
    taxRate?: number
  }
  onSubmit: (data: any) => void
}

export default function ProductForm({ initialData, onSubmit }: ProductFormProps) {
  const { hasPermission, hasAllPermissions } = usePermissions()
  const [formData, setFormData] = useState(initialData || {
    name: '',
    description: '',
    price: 0,
    cost: 0,
    taxRate: 0
  })

  // Determinar qué campos puede ver/editar
  const canEditCost = hasPermission('PRODUCTS_EDIT_COST')
  const canEditTaxes = hasPermission('SETTINGS_EDIT')
  const isFullAdmin = hasAllPermissions([
    'PRODUCTS_EDIT',
    'SETTINGS_EDIT'
  ])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    
    // Filtrar datos según permisos antes de enviar
    const dataToSubmit = { ...formData }
    if (!canEditCost) delete dataToSubmit.cost
    if (!canEditTaxes) delete dataToSubmit.taxRate
    
    onSubmit(dataToSubmit)
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="form-group">
        <label>Nombre del Producto *</label>
        <input
          type="text"
          value={formData.name}
          onChange={e => setFormData({ ...formData, name: e.target.value })}
          required
        />
      </div>

      <div className="form-group">
        <label>Descripción</label>
        <textarea
          value={formData.description}
          onChange={e => setFormData({ ...formData, description: e.target.value })}
        />
      </div>

      <div className="form-group">
        <label>Precio de Venta *</label>
        <input
          type="number"
          value={formData.price}
          onChange={e => setFormData({ ...formData, price: parseFloat(e.target.value) })}
          required
        />
      </div>

      {/* Campo de Costo - Solo para usuarios con permiso */}
      <PermissionGate 
        permission="PRODUCTS_EDIT_COST"
        fallback={
          <div className="info-message">
            No tienes permiso para ver/editar el costo del producto
          </div>
        }
      >
        <div className="form-group">
          <label>Costo</label>
          <input
            type="number"
            value={formData.cost}
            onChange={e => setFormData({ ...formData, cost: parseFloat(e.target.value) })}
          />
        </div>
      </PermissionGate>

      {/* Configuración Fiscal - Solo para administradores */}
      <PermissionGate permission="SETTINGS_EDIT">
        <fieldset className="form-section">
          <legend>Configuración Fiscal</legend>
          
          <div className="form-group">
            <label>Tasa de Impuesto (%)</label>
            <input
              type="number"
              step="0.01"
              value={formData.taxRate}
              onChange={e => setFormData({ ...formData, taxRate: parseFloat(e.target.value) })}
            />
          </div>
        </fieldset>
      </PermissionGate>

      {/* Mostrar badge si es admin completo */}
      {isFullAdmin && (
        <div className="admin-badge">
          ⚡ Modo Administrador Completo
        </div>
      )}

      <div className="form-actions">
        <button type="button" onClick={() => window.history.back()}>
          Cancelar
        </button>
        <button type="submit">
          Guardar Producto
        </button>
      </div>
    </form>
  )
}
```

### 4. Hook Personalizado para Lógica de Productos

```tsx
// hooks/useProductPermissions.ts
import { usePermissions } from '@/hooks/usePermissions'

export function useProductPermissions() {
  const { 
    hasPermission, 
    hasAnyPermission, 
    hasAllPermissions, 
    canAccess 
  } = usePermissions()

  // Permisos básicos
  const canViewProducts = hasPermission('PRODUCTS_VIEW')
  const canCreateProduct = canAccess('PRODUCTS', 'CREATE')
  const canEditProduct = canAccess('PRODUCTS', 'EDIT')
  const canDeleteProduct = canAccess('PRODUCTS', 'DELETE')

  // Permisos especiales
  const canEditCost = hasPermission('PRODUCTS_EDIT_COST')
  const canImportProducts = hasAllPermissions([
    'PRODUCTS_CREATE',
    'SETTINGS_VIEW'
  ])
  const canExportProducts = hasAnyPermission([
    'PRODUCTS_VIEW',
    'REPORTS_EXPORT'
  ])

  // Nivel de acceso
  const hasReadOnlyAccess = canViewProducts && !canEditProduct && !canDeleteProduct
  const hasFullAccess = hasAllPermissions([
    'PRODUCTS_VIEW',
    'PRODUCTS_CREATE',
    'PRODUCTS_EDIT',
    'PRODUCTS_DELETE'
  ])

  // Helper para obtener acciones disponibles
  const getAvailableActions = () => {
    const actions = []
    if (canViewProducts) actions.push('view')
    if (canCreateProduct) actions.push('create')
    if (canEditProduct) actions.push('edit')
    if (canDeleteProduct) actions.push('delete')
    if (canImportProducts) actions.push('import')
    if (canExportProducts) actions.push('export')
    return actions
  }

  // Helper para verificar si puede realizar una acción específica
  const canPerformAction = (action: string): boolean => {
    const actionMap: Record<string, boolean> = {
      view: canViewProducts,
      create: canCreateProduct,
      edit: canEditProduct,
      delete: canDeleteProduct,
      import: canImportProducts,
      export: canExportProducts,
      editCost: canEditCost
    }
    return actionMap[action] || false
  }

  return {
    // Permisos básicos
    canViewProducts,
    canCreateProduct,
    canEditProduct,
    canDeleteProduct,
    
    // Permisos especiales
    canEditCost,
    canImportProducts,
    canExportProducts,
    
    // Nivel de acceso
    hasReadOnlyAccess,
    hasFullAccess,
    
    // Helpers
    getAvailableActions,
    canPerformAction
  }
}

// Uso del hook:
function ProductsToolbar() {
  const { 
    canCreateProduct, 
    canImportProducts, 
    canExportProducts,
    hasReadOnlyAccess 
  } = useProductPermissions()

  return (
    <div className="toolbar">
      {hasReadOnlyAccess && (
        <div className="info-badge">Modo Solo Lectura</div>
      )}
      
      {canCreateProduct && (
        <button>Crear Producto</button>
      )}
      
      {canImportProducts && (
        <button>Importar</button>
      )}
      
      {canExportProducts && (
        <button>Exportar</button>
      )}
    </div>
  )
}
```

### 5. Menú de Navegación Dinámico

```tsx
// components/Navigation/MainMenu.tsx
'use client'

import { useMemo } from 'react'
import { usePermissions } from '@/hooks/usePermissions'
import { filterByPermission } from '@/lib/permissions/permission-helpers'

interface MenuItem {
  label: string
  path: string
  icon?: string
  permission?: string | string[]
  children?: MenuItem[]
}

export default function MainMenu() {
  const { permissions, hasAnyPermission } = usePermissions()

  // Definir estructura completa del menú
  const allMenuItems: MenuItem[] = [
    {
      label: 'Dashboard',
      path: '/dashboard',
      icon: '📊'
      // Sin permission = accesible para todos
    },
    {
      label: 'Productos',
      path: '/products',
      icon: '📦',
      permission: 'PRODUCTS_VIEW',
      children: [
        { label: 'Lista', path: '/products', permission: 'PRODUCTS_VIEW' },
        { label: 'Crear', path: '/products/new', permission: 'PRODUCTS_CREATE' },
        { label: 'Categorías', path: '/products/categories', permission: 'PRODUCTS_VIEW' }
      ]
    },
    {
      label: 'Ventas',
      path: '/sales',
      icon: '💰',
      permission: 'SALES_VIEW',
      children: [
        { label: 'Lista', path: '/sales', permission: 'SALES_VIEW' },
        { label: 'Nueva Venta', path: '/pos', permission: 'SALES_CREATE' }
      ]
    },
    {
      label: 'Clientes',
      path: '/customers',
      icon: '👥',
      permission: 'CUSTOMERS_VIEW'
    },
    {
      label: 'Reportes',
      path: '/reports',
      icon: '📈',
      permission: 'REPORTS_VIEW'
    },
    {
      label: 'Configuración',
      path: '/settings',
      icon: '⚙️',
      permission: ['SETTINGS_VIEW', 'USERS_VIEW', 'ROLES_VIEW'],
      children: [
        { label: 'Usuarios', path: '/settings/users', permission: 'USERS_VIEW' },
        { label: 'Roles', path: '/settings/roles', permission: 'ROLES_VIEW' },
        { label: 'Sucursales', path: '/settings/branches', permission: 'BRANCHES_VIEW' },
        { label: 'General', path: '/settings/general', permission: 'SETTINGS_VIEW' }
      ]
    }
  ]

  // Filtrar menú según permisos
  const filteredMenu = useMemo(() => {
    return filterByPermission(
      allMenuItems,
      permissions,
      item => item.permission
    ).map(item => {
      // Filtrar también los children si existen
      if (item.children) {
        return {
          ...item,
          children: filterByPermission(
            item.children,
            permissions,
            child => child.permission
          )
        }
      }
      return item
    })
  }, [permissions])

  return (
    <nav className="main-menu">
      {filteredMenu.map(item => (
        <div key={item.path} className="menu-item">
          <a href={item.path} className="menu-link">
            {item.icon && <span className="icon">{item.icon}</span>}
            <span>{item.label}</span>
          </a>
          
          {item.children && item.children.length > 0 && (
            <div className="submenu">
              {item.children.map(child => (
                <a key={child.path} href={child.path} className="submenu-link">
                  {child.label}
                </a>
              ))}
            </div>
          )}
        </div>
      ))}
    </nav>
  )
}
```

### 6. Página de Configuración con Tabs Condicionales

```tsx
// app/settings/page.tsx
'use client'

import { useState } from 'react'
import { usePermissions } from '@/hooks/usePermissions'
import PermissionGate from '@/components/UI/PermissionGate'
import UsersSettings from '@/components/Settings/Users/UsersSettings'
import RolesSettings from '@/components/Settings/Roles/RolesSettings'
import BranchesSettings from '@/components/Settings/Branches/BranchesSettings'
import GeneralSettings from '@/components/Settings/GeneralSettings'

type Tab = 'users' | 'roles' | 'branches' | 'general'

export default function SettingsPage() {
  const { hasPermission } = usePermissions()
  const [activeTab, setActiveTab] = useState<Tab>('general')

  // Determinar el tab por defecto basado en permisos
  useState(() => {
    if (hasPermission('USERS_VIEW')) setActiveTab('users')
    else if (hasPermission('ROLES_VIEW')) setActiveTab('roles')
    else if (hasPermission('BRANCHES_VIEW')) setActiveTab('branches')
    else if (hasPermission('SETTINGS_VIEW')) setActiveTab('general')
  }, [])

  return (
    <div className="settings-page">
      <h1>Configuración</h1>
      
      <div className="tabs">
        {/* Tabs solo visibles si tiene el permiso */}
        <PermissionGate permission="USERS_VIEW">
          <button 
            className={activeTab === 'users' ? 'active' : ''}
            onClick={() => setActiveTab('users')}
          >
            Usuarios
          </button>
        </PermissionGate>

        <PermissionGate permission="ROLES_VIEW">
          <button 
            className={activeTab === 'roles' ? 'active' : ''}
            onClick={() => setActiveTab('roles')}
          >
            Roles
          </button>
        </PermissionGate>

        <PermissionGate permission="BRANCHES_VIEW">
          <button 
            className={activeTab === 'branches' ? 'active' : ''}
            onClick={() => setActiveTab('branches')}
          >
            Sucursales
          </button>
        </PermissionGate>

        <PermissionGate permission="SETTINGS_VIEW">
          <button 
            className={activeTab === 'general' ? 'active' : ''}
            onClick={() => setActiveTab('general')}
          >
            General
          </button>
        </PermissionGate>
      </div>

      <div className="tab-content">
        {activeTab === 'users' && (
          <PermissionGate permission="USERS_VIEW">
            <UsersSettings />
          </PermissionGate>
        )}

        {activeTab === 'roles' && (
          <PermissionGate permission="ROLES_VIEW">
            <RolesSettings />
          </PermissionGate>
        )}

        {activeTab === 'branches' && (
          <PermissionGate permission="BRANCHES_VIEW">
            <BranchesSettings />
          </PermissionGate>
        )}

        {activeTab === 'general' && (
          <PermissionGate permission="SETTINGS_VIEW">
            <GeneralSettings />
          </PermissionGate>
        )}
      </div>
    </div>
  )
}
```

## Resumen

Este ejemplo muestra:

1. ✅ Protección de páginas completas
2. ✅ Control de acciones individuales (botones, menús)
3. ✅ Campos de formulario condicionales
4. ✅ Hooks personalizados para lógica de negocio
5. ✅ Menús dinámicos basados en permisos
6. ✅ Tabs condicionales en páginas de configuración
7. ✅ Uso de ambos: hook `usePermissions()` y componente `<PermissionGate>`
8. ✅ Helpers para filtrado de datos

El sistema es flexible y puede adaptarse a cualquier caso de uso en tu aplicación.

