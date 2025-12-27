# Sistema de Permisos de Usuario

Este sistema permite gestionar los permisos de usuarios autenticados en la aplicación, controlando el acceso a diferentes módulos y acciones.

## Arquitectura

### 1. Backend: Endpoint `/api/auth/me`

El endpoint `/api/auth/me` ahora incluye un campo `permissions` en la respuesta:

```json
{
  "scope": "TENANT",
  "tenantUser": { ... },
  "tenant": { ... },
  "permissions": [
    "PRODUCTS_VIEW",
    "PRODUCTS_CREATE",
    "SALES_VIEW",
    "CUSTOMERS_VIEW"
  ]
}
```

**Usuarios PLATFORM (owners/superadmins):** Reciben automáticamente todos los permisos del sistema.

**Usuarios TENANT:** Reciben permisos basados en sus roles asignados. Si un usuario tiene múltiples roles, los permisos se consolidan (sin duplicados).

### 2. Frontend: UserContext

El `UserContext` almacena los permisos del usuario autenticado y los proporciona a toda la aplicación:

```tsx
const { user, permissions } = useUser()
// permissions: ['PRODUCTS_VIEW', 'PRODUCTS_CREATE', ...]
```

## Uso en Componentes React

### Hook `usePermissions()`

El hook principal para verificar permisos en componentes:

```tsx
import { usePermissions } from '@/hooks/usePermissions'

function ProductsPage() {
  const { hasPermission, canAccess, hasAllPermissions } = usePermissions()

  // Verificar un permiso específico
  if (!hasPermission('PRODUCTS_VIEW')) {
    return <div>No tienes permiso para ver productos</div>
  }

  return (
    <div>
      <h1>Productos</h1>
      
      {/* Mostrar botón solo si tiene permiso */}
      {canAccess('PRODUCTS', 'CREATE') && (
        <button>Crear Producto</button>
      )}
      
      {/* Verificar múltiples permisos */}
      {hasAllPermissions(['PRODUCTS_EDIT', 'PRODUCTS_DELETE']) && (
        <button>Acciones Avanzadas</button>
      )}
    </div>
  )
}
```

#### Funciones disponibles:

- **`hasPermission(code: string)`**: Verifica si tiene un permiso específico
- **`hasAnyPermission(codes: string[])`**: Verifica si tiene al menos uno de los permisos
- **`hasAllPermissions(codes: string[])`**: Verifica si tiene todos los permisos
- **`canAccess(module: string, action: string)`**: Helper para verificar `MODULE_ACTION`
- **`getAllPermissions()`**: Retorna el array completo de permisos

### Componente `<PermissionGate>`

Componente para renderizado condicional basado en permisos:

```tsx
import PermissionGate from '@/components/UI/PermissionGate'

function Dashboard() {
  return (
    <div>
      {/* Permiso único */}
      <PermissionGate permission="PRODUCTS_VIEW">
        <ProductsSection />
      </PermissionGate>

      {/* Múltiples permisos - al menos uno */}
      <PermissionGate permission={['SALES_VIEW', 'SALES_CREATE']}>
        <SalesSection />
      </PermissionGate>

      {/* Múltiples permisos - todos requeridos */}
      <PermissionGate 
        permission={['USERS_VIEW', 'USERS_EDIT']} 
        requireAll
      >
        <UsersManagement />
      </PermissionGate>

      {/* Con fallback personalizado */}
      <PermissionGate 
        permission="REPORTS_VIEW"
        fallback={<div>No tienes acceso a reportes</div>}
      >
        <ReportsSection />
      </PermissionGate>
    </div>
  )
}
```

#### Props:

- **`permission`**: string | string[] - Permiso(s) requerido(s)
- **`requireAll`**: boolean - Si hay múltiples permisos, requiere todos (default: false)
- **`fallback`**: ReactNode - Qué mostrar si no tiene permiso (default: null)
- **`children`**: ReactNode - Contenido a mostrar si tiene permiso

## Uso Fuera de Componentes React

### Helpers Exportables

Para usar en funciones de utilidad, configuraciones, etc:

```ts
import {
  checkPermission,
  checkAnyPermission,
  checkAllPermissions,
  checkModuleAction,
  filterByPermission,
  getAccessibleModules,
  getModuleActions
} from '@/lib/permissions/permission-helpers'

// Obtener permisos del usuario (ejemplo)
const userPermissions = ['PRODUCTS_VIEW', 'PRODUCTS_CREATE', 'SALES_VIEW']

// Verificar permiso único
if (checkPermission(userPermissions, 'PRODUCTS_VIEW')) {
  console.log('Puede ver productos')
}

// Verificar por módulo y acción
if (checkModuleAction(userPermissions, 'PRODUCTS', 'CREATE')) {
  console.log('Puede crear productos')
}

// Filtrar opciones de menú
const menuItems = [
  { label: 'Productos', path: '/products', permission: 'PRODUCTS_VIEW' },
  { label: 'Ventas', path: '/sales', permission: 'SALES_VIEW' },
  { label: 'Reportes', path: '/reports', permission: 'REPORTS_VIEW' }
]

const allowedMenu = filterByPermission(
  menuItems,
  userPermissions,
  item => item.permission
)
// Resultado: [{ label: 'Productos', ... }, { label: 'Ventas', ... }]

// Obtener módulos accesibles
const modules = getAccessibleModules(userPermissions)
// ['PRODUCTS', 'SALES']

// Obtener acciones disponibles para un módulo
const productActions = getModuleActions(userPermissions, 'PRODUCTS')
// ['VIEW', 'CREATE']
```

## Ejemplos Prácticos

### 1. Proteger una Página Completa

```tsx
'use client'

import { usePermissions } from '@/hooks/usePermissions'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

export default function ProductsPage() {
  const { hasPermission } = usePermissions()
  const router = useRouter()

  useEffect(() => {
    if (!hasPermission('PRODUCTS_VIEW')) {
      router.push('/unauthorized')
    }
  }, [hasPermission, router])

  if (!hasPermission('PRODUCTS_VIEW')) {
    return <div>Verificando permisos...</div>
  }

  return <div>Contenido de productos</div>
}
```

### 2. Menú Dinámico Basado en Permisos

```tsx
import { usePermissions } from '@/hooks/usePermissions'

function NavigationMenu() {
  const { hasPermission } = usePermissions()

  const menuItems = [
    { 
      label: 'Productos', 
      path: '/products', 
      permission: 'PRODUCTS_VIEW' 
    },
    { 
      label: 'Ventas', 
      path: '/sales', 
      permission: 'SALES_VIEW' 
    },
    { 
      label: 'Clientes', 
      path: '/customers', 
      permission: 'CUSTOMERS_VIEW' 
    },
    { 
      label: 'Configuración', 
      path: '/settings', 
      permission: 'SETTINGS_VIEW' 
    }
  ]

  return (
    <nav>
      {menuItems.map(item => (
        hasPermission(item.permission) && (
          <a key={item.path} href={item.path}>
            {item.label}
          </a>
        )
      ))}
    </nav>
  )
}
```

### 3. Tabla con Acciones Condicionales

```tsx
import { usePermissions } from '@/hooks/usePermissions'
import PermissionGate from '@/components/UI/PermissionGate'

function ProductsTable({ products }) {
  const { canAccess } = usePermissions()

  return (
    <table>
      <thead>
        <tr>
          <th>Producto</th>
          <th>Precio</th>
          <th>Acciones</th>
        </tr>
      </thead>
      <tbody>
        {products.map(product => (
          <tr key={product.id}>
            <td>{product.name}</td>
            <td>{product.price}</td>
            <td>
              {canAccess('PRODUCTS', 'EDIT') && (
                <button>Editar</button>
              )}
              
              <PermissionGate permission="PRODUCTS_DELETE">
                <button>Eliminar</button>
              </PermissionGate>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
```

### 4. Formulario con Campos Condicionales

```tsx
import PermissionGate from '@/components/UI/PermissionGate'

function ProductForm() {
  return (
    <form>
      <input name="name" placeholder="Nombre" />
      <input name="price" placeholder="Precio" />
      
      {/* Campo solo visible para usuarios con permiso especial */}
      <PermissionGate permission="PRODUCTS_EDIT_COST">
        <input name="cost" placeholder="Costo" />
      </PermissionGate>
      
      {/* Sección administrativa */}
      <PermissionGate 
        permission={['SETTINGS_VIEW', 'PRODUCTS_EDIT']}
        requireAll
      >
        <fieldset>
          <legend>Configuración Avanzada</legend>
          <input name="taxRate" placeholder="Tasa de impuesto" />
        </fieldset>
      </PermissionGate>
    </form>
  )
}
```

### 5. Hook Personalizado para Lógica de Negocio

```tsx
import { usePermissions } from '@/hooks/usePermissions'

function useProductActions() {
  const { canAccess, hasAllPermissions } = usePermissions()

  const canCreateProduct = canAccess('PRODUCTS', 'CREATE')
  const canEditProduct = canAccess('PRODUCTS', 'EDIT')
  const canDeleteProduct = canAccess('PRODUCTS', 'DELETE')
  const canManageFullProduct = hasAllPermissions([
    'PRODUCTS_CREATE',
    'PRODUCTS_EDIT',
    'PRODUCTS_DELETE'
  ])

  const getAvailableActions = () => {
    const actions = []
    if (canCreateProduct) actions.push('create')
    if (canEditProduct) actions.push('edit')
    if (canDeleteProduct) actions.push('delete')
    return actions
  }

  return {
    canCreateProduct,
    canEditProduct,
    canDeleteProduct,
    canManageFullProduct,
    getAvailableActions
  }
}

// Uso:
function ProductsPage() {
  const { canCreateProduct, getAvailableActions } = useProductActions()

  console.log('Acciones disponibles:', getAvailableActions())

  return (
    <div>
      {canCreateProduct && <button>Crear Producto</button>}
    </div>
  )
}
```

## Permisos Disponibles

Los permisos están definidos en `lib/permissions/permissions-config.ts` y organizados por módulos:

- **PRODUCTS**: VIEW, CREATE, EDIT, DELETE
- **SALES**: VIEW, CREATE, EDIT, DELETE
- **CUSTOMERS**: VIEW, CREATE, EDIT, DELETE
- **BRANCHES**: VIEW, CREATE, EDIT, DELETE
- **USERS**: VIEW, CREATE, EDIT, DELETE
- **ROLES**: VIEW, CREATE, EDIT, DELETE
- **REPORTS**: VIEW, EXPORT
- **SETTINGS**: VIEW, EDIT

## Mejores Prácticas

1. **Siempre verificar permisos en el backend**: El frontend solo controla la UI, las validaciones críticas deben estar en el servidor.

2. **Usar `PermissionGate` para componentes grandes**: Es más limpio que condicionales inline.

3. **Usar helpers para lógica compleja**: Los helpers son más fáciles de probar y reutilizar.

4. **Combinar permisos de forma lógica**: Usa `hasAnyPermission` para alternativas, `hasAllPermissions` para requisitos estrictos.

5. **Proporcionar feedback al usuario**: Usa el prop `fallback` para mostrar mensajes cuando no tiene permiso.

6. **Cachear verificaciones costosas**: Si necesitas verificar los mismos permisos muchas veces, guárdalos en una variable.

## Testing

```tsx
import { render } from '@testing-library/react'
import { UserProvider } from '@/contexts/UserContext'
import PermissionGate from '@/components/UI/PermissionGate'

// Mock del UserContext con permisos específicos
const mockUserContext = {
  permissions: ['PRODUCTS_VIEW', 'PRODUCTS_CREATE'],
  // ... otros valores
}

test('PermissionGate muestra contenido si tiene permiso', () => {
  const { getByText } = render(
    <UserProvider value={mockUserContext}>
      <PermissionGate permission="PRODUCTS_VIEW">
        <button>Ver Productos</button>
      </PermissionGate>
    </UserProvider>
  )
  
  expect(getByText('Ver Productos')).toBeInTheDocument()
})
```

