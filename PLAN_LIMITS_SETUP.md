# Configuración del Sistema de Límites de Planes

Este documento describe los pasos necesarios para configurar el nuevo sistema de límites/permisos para planes de suscripción.

## 📋 Resumen de Cambios

Se ha implementado un sistema completo de gestión de límites y permisos para planes de suscripción que incluye:

- **Modelos de Base de Datos**: `PlanLimit`, `PlanLimitValue` y campos adicionales en `Plan`
- **Configuración Dinámica**: Sistema similar al de permisos de usuarios
- **Scripts de Sincronización**: Para mantener límites actualizados
- **API Endpoints**: CRUD completo para planes con límites
- **Interfaz de Usuario**: Formulario completo para crear/editar planes

## 🚀 Pasos de Instalación

### 1. Generar el Cliente de Prisma

Después de los cambios en el schema, regenera el cliente de Prisma:

```bash
npx prisma generate
```

### 2. Crear y Aplicar la Migración

Crea una nueva migración para los cambios en la base de datos:

```bash
npx prisma migrate dev --name add_plan_limits_system
```

Este comando:
- Creará las nuevas tablas `plan_limits` y `plan_limit_values`
- Agregará los nuevos campos al modelo `Plan`
- Creará el enum `LimitType`

### 3. Ejecutar el Seed de Límites

Inserta los límites predefinidos en la base de datos:

```bash
npx tsx scripts/seed-plan-limits.ts
```

Este script creará todos los límites definidos en `lib/plan-limits/plan-limits-config.ts`.

### 4. (Opcional) Sincronizar Límites a Planes Existentes

Si ya tienes planes en la base de datos y quieres asignarles los nuevos límites con valores por defecto:

```bash
npx tsx scripts/sync-plan-limits.ts
```

## 📁 Archivos Creados/Modificados

### Modelos y Configuración
- ✅ `prisma/schema.prisma` - Modelos actualizados
- ✅ `lib/plan-limits/plan-limits-config.ts` - Configuración de límites

### Scripts
- ✅ `scripts/seed-plan-limits.ts` - Seed inicial de límites
- ✅ `scripts/sync-plan-limits.ts` - Sincronización de límites

### API
- ✅ `app/api/admin/plan-limits/route.ts` - GET límites disponibles
- ✅ `app/api/admin/plans/route.ts` - GET/POST planes con límites
- ✅ `app/api/admin/plans/[id]/route.ts` - GET/PUT/DELETE plan específico

### Frontend
- ✅ `hooks/usePlanLimits.js` - Hook para gestionar límites
- ✅ `components/Administration/Plans/PlanForm.jsx` - Formulario de planes
- ✅ `components/Administration/Plans/PlanForm.module.css` - Estilos del formulario
- ✅ `components/Administration/Plans/PlansList.jsx` - Lista actualizada con formulario

## 🎯 Límites Disponibles

### Categoría: Usuarios
- `MAX_USERS` - Número máximo de usuarios

### Categoría: Sucursales
- `MAX_BRANCHES` - Número máximo de sucursales

### Categoría: Productos
- `MAX_PRODUCTS` - Número máximo de productos
- `MAX_CATEGORIES` - Número máximo de categorías

### Categoría: Módulos (Booleanos)
- `ONLINE_CATALOG_ENABLED` - Catálogo en línea
- `BILLING_ENABLED` - Facturación electrónica
- `ADVANCED_REPORTS_ENABLED` - Reportes avanzados
- `INVENTORY_ENABLED` - Gestión de inventario
- `MULTI_BRANCH_ENABLED` - Multi-sucursal
- `POS_ENABLED` - Punto de venta
- `PURCHASES_ENABLED` - Módulo de compras

### Categoría: Almacenamiento
- `MAX_STORAGE_MB` - Almacenamiento máximo en MB
- `MAX_IMAGE_SIZE_MB` - Tamaño máximo por imagen

### Categoría: Ventas
- `MAX_MONTHLY_SALES` - Ventas mensuales máximas
- `DISCOUNT_ENABLED` - Descuentos habilitados
- `MAX_DISCOUNT_PERCENTAGE` - Porcentaje máximo de descuento

### Categoría: Inventario
- `STOCK_ALERTS_ENABLED` - Alertas de stock
- `BATCH_TRACKING_ENABLED` - Seguimiento por lote

## 🔧 Agregar Nuevos Límites

Para agregar nuevos límites al sistema:

1. Edita `lib/plan-limits/plan-limits-config.ts`
2. Agrega el nuevo límite al array `PLAN_LIMITS_CONFIG`
3. Ejecuta el script de sincronización:

```bash
npx tsx scripts/sync-plan-limits.ts
```

El script detectará automáticamente los nuevos límites y:
- Los agregará a la tabla `plan_limits`
- Los asignará a planes existentes con valores por defecto

## 📝 Uso del Formulario

### Crear un Plan
1. Navega a la lista de planes
2. Haz clic en "Agregar Plan"
3. Completa todos los campos requeridos
4. Configura los límites según las necesidades del plan
5. Agrega beneficios para mostrar en el landing
6. Guarda el plan

### Editar un Plan
- Solo se pueden editar planes que:
  - No tienen suscripciones activas
  - No están sincronizados con Stripe

### Eliminar un Plan
- Solo se pueden eliminar planes sin suscripciones activas

## 🔐 Validaciones

El sistema incluye las siguientes validaciones:

- **Código único**: No pueden existir dos planes con el mismo código
- **Campos requeridos**: Nombre, código, precio y ciclo de facturación
- **Límites numéricos**: Validación de rangos min/max según metadata
- **Límites booleanos**: Solo valores true/false
- **Protección de edición**: Planes con suscripciones o sincronizados con Stripe no son editables

## 🎨 Características del Formulario

- **4 Secciones organizadas**:
  1. Información Básica (nombre, código, descripción, etc.)
  2. Precios (precio, ciclo de facturación)
  3. Beneficios para Landing (lista dinámica)
  4. Límites y Permisos (agrupados por categoría)

- **Interfaz intuitiva**:
  - Inputs numéricos con unidades
  - Switches para límites booleanos
  - Lista dinámica de beneficios
  - Validación en tiempo real
  - Diseño responsivo

## 🔄 Mantenimiento

### Sincronización Automática
Puedes agregar el script de sincronización a tu proceso de deployment:

```bash
# En deploy.ps1 o similar
ssh $SERVER "docker exec ${CONTAINER_NAME} npx tsx scripts/sync-plan-limits.ts"
```

### Verificar Límites
Para verificar qué límites están configurados:

```bash
npx tsx scripts/seed-plan-limits.ts
```

El script mostrará un resumen de límites por categoría.

## 📚 Documentación Adicional

Para más información sobre el sistema de límites, consulta:
- `lib/plan-limits/plan-limits-config.ts` - Configuración y funciones helper
- `hooks/usePlanLimits.js` - Hook de React con todas las funciones disponibles
- `app/api/admin/plans/route.ts` - Documentación de endpoints

## ⚠️ Notas Importantes

1. **Migraciones**: Asegúrate de ejecutar las migraciones en producción antes de desplegar el código
2. **Planes Existentes**: Los planes existentes necesitarán que se ejecute el script de sincronización
3. **Stripe**: Los planes sincronizados con Stripe no pueden ser editados para mantener consistencia
4. **Beneficios**: El campo `benefits` es un JSON array de strings para el landing page

## 🐛 Solución de Problemas

### Error: "Límite ya existe"
- Normal durante el seed, significa que el límite ya está en la BD

### Error: "No se puede editar el plan"
- Verifica que el plan no tenga suscripciones activas
- Verifica que no esté sincronizado con Stripe

### Límites no aparecen en el formulario
- Verifica que el seed se haya ejecutado correctamente
- Revisa la consola del navegador para errores de API

## 📞 Soporte

Si encuentras algún problema o necesitas agregar nuevos tipos de límites, consulta:
- La configuración en `lib/plan-limits/plan-limits-config.ts`
- Los scripts de sincronización en `scripts/`
- Los endpoints de API en `app/api/admin/`

