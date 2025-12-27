# Integración de Límites de Plan en MenuLayout

Este documento describe cómo integrar la validación de permisos de módulos en el MenuLayout para deshabilitar opciones según el plan del usuario.

## Resumen

El sistema de límites de plan ya está implementado. Este documento proporciona instrucciones para integrar la validación de permisos en el menú principal de la aplicación.

## Hook Disponible

Ya existe el hook `usePlanPermissions` que proporciona:

```typescript
const { permissions, hasModuleAccess, getLimitValue, isLoading } = usePlanPermissions();

// permissions contiene:
// {
//   onlineCatalog: boolean,
//   billing: boolean,
//   advancedReports: boolean,
//   inventory: boolean,
//   multiBranch: boolean,
//   pos: boolean,
//   purchases: boolean,
//   stockAlerts: boolean,
//   batchTracking: boolean,
//   discounts: boolean
// }
```

## Componente UpgradeModal

Ya existe el componente `UpgradeModal` para mostrar cuando un usuario intenta acceder a un módulo bloqueado:

```jsx
import UpgradeModal from '@/components/UI/UpgradeModal';

<UpgradeModal
  isOpen={showUpgradeModal}
  onClose={() => setShowUpgradeModal(false)}
  featureName="Catálogo en Línea"
  message="El catálogo en línea no está disponible en tu plan actual."
/>
```

## Pasos para Integrar en MenuLayout

### 1. Importar el Hook

En `components/MenuLayout/MenuLayout.jsx`:

```jsx
import { usePlanPermissions } from '@/hooks/usePlanPermissions';
import UpgradeModal from '@/components/UI/UpgradeModal';
```

### 2. Usar el Hook en el Componente

```jsx
const MenuLayoutContent = ({ options, ...props }) => {
  const { permissions, isLoading: permissionsLoading } = usePlanPermissions();
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [blockedFeature, setBlockedFeature] = useState(null);

  // ... resto del código
```

### 3. Mapeo de Opciones del Menú a Permisos

Crear un mapeo entre las opciones del menú y los permisos:

```jsx
const MODULE_PERMISSION_MAP = {
  'catalogo-online': 'onlineCatalog',
  'facturacion': 'billing',
  'reportes-avanzados': 'advancedReports',
  'inventario': 'inventory',
  'sucursales': 'multiBranch',
  'pos': 'pos',
  'compras': 'purchases',
};
```

### 4. Función para Verificar Acceso

```jsx
const checkModuleAccess = (optionId) => {
  const permissionKey = MODULE_PERMISSION_MAP[optionId];
  if (!permissionKey) return true; // Si no está mapeado, permitir acceso
  return permissions[permissionKey];
};
```

### 5. Modificar el Renderizado de Opciones

```jsx
{options.map((option) => {
  const hasAccess = checkModuleAccess(option.id);
  const isActive = navigation.opcionActiva && navigation.opcionActiva.id === option.id;

  return (
    <div key={option.id} className={navigation.menuColapsado ? styles.tooltip : ''}>
      <button
        onClick={() => {
          if (!hasAccess) {
            setBlockedFeature(option.label);
            setShowUpgradeModal(true);
            return;
          }
          // Lógica normal de navegación
          handleOptionClick(option);
        }}
        className={`
          ${styles.navItem}
          ${!hasAccess ? styles.disabled : ''}
          ${isActive ? styles.active : ''}
        `}
        disabled={!hasAccess}
      >
        {option.icon && (
          <span className={styles.navIcon}>
            {option.icon}
          </span>
        )}
        {!navigation.menuColapsado && (
          <>
            <span className={styles.navLabel}>{option.label}</span>
            {!hasAccess && (
              <span className={styles.premiumBadge}>Premium</span>
            )}
          </>
        )}
      </button>
    </div>
  );
})}
```

### 6. Agregar el Modal de Upgrade

Al final del componente, antes del cierre:

```jsx
<UpgradeModal
  isOpen={showUpgradeModal}
  onClose={() => setShowUpgradeModal(false)}
  featureName={blockedFeature}
  message={`${blockedFeature} no está disponible en tu plan actual.`}
/>
```

### 7. Estilos CSS Necesarios

Agregar en `MenuLayout.module.css`:

```css
.disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.disabled:hover {
  background-color: transparent;
}

.premiumBadge {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  padding: 2px 8px;
  border-radius: 12px;
  font-size: 0.75rem;
  font-weight: 600;
  margin-left: auto;
}
```

## Ejemplo Completo de Integración

```jsx
const MenuLayoutContent = ({ options, ...props }) => {
  const navigation = useNavigationContext();
  const { permissions, isLoading: permissionsLoading } = usePlanPermissions();
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [blockedFeature, setBlockedFeature] = useState(null);

  const MODULE_PERMISSION_MAP = {
    'catalogo-online': 'onlineCatalog',
    'facturacion': 'billing',
    'reportes-avanzados': 'advancedReports',
    'inventario': 'inventory',
    'sucursales': 'multiBranch',
    'pos': 'pos',
    'compras': 'purchases',
  };

  const checkModuleAccess = (optionId) => {
    const permissionKey = MODULE_PERMISSION_MAP[optionId];
    if (!permissionKey) return true;
    return permissions[permissionKey];
  };

  const handleOptionClick = (option) => {
    const hasAccess = checkModuleAccess(option.id);
    
    if (!hasAccess) {
      setBlockedFeature(option.label);
      setShowUpgradeModal(true);
      return;
    }

    // Lógica normal de navegación
    navigation.cambiarOpcion(option);
  };

  // ... resto del código del componente

  return (
    <div className={styles.container}>
      {/* ... sidebar y contenido ... */}
      
      <UpgradeModal
        isOpen={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        featureName={blockedFeature}
      />
    </div>
  );
};
```

## Validación en Backend

Para seguridad adicional, las rutas de API ya tienen middleware de validación:

```typescript
import { validateOnlineCatalogAccess } from '@/lib/plan-limits/validate-module-access';

export async function GET(request: NextRequest) {
  const tenant = await getTenantFromRequest(request);
  
  // Validar acceso al módulo
  try {
    await validateOnlineCatalogAccess(tenant.id);
  } catch (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 403 }
    );
  }

  // ... resto de la lógica
}
```

## Funciones de Validación Disponibles

- `validateOnlineCatalogAccess(tenantId)`
- `validateBillingAccess(tenantId)`
- `validateAdvancedReportsAccess(tenantId)`
- `validatePurchasesAccess(tenantId)`
- `validateInventoryAccess(tenantId)`
- `validatePOSAccess(tenantId)`
- `validateMultiBranchAccess(tenantId)`

## Notas Importantes

1. **Durante el Trial**: Todos los permisos están habilitados automáticamente
2. **Sin Suscripción**: Todos los permisos están deshabilitados por defecto
3. **Validación Doble**: Siempre validar en frontend (UX) y backend (seguridad)
4. **Mensajes Claros**: Usar mensajes descriptivos para guiar al usuario a actualizar su plan

## Testing

Para probar la integración:

1. Crear un plan con módulos deshabilitados
2. Asignar el plan a un tenant
3. Verificar que las opciones del menú muestran el badge "Premium"
4. Intentar acceder a un módulo bloqueado
5. Verificar que se muestra el modal de upgrade
6. Verificar que el backend también bloquea el acceso

