# Sistema SSE Implementado para POS

## Resumen

Se ha implementado exitosamente un sistema profesional de Server-Sent Events (SSE) para el POS, reemplazando completamente el polling por actualizaciones en tiempo real desde el servidor.

## Arquitectura Implementada

### Backend

#### 1. Event Manager (`lib/sse/event-manager.ts`)
- Gestión centralizada de conexiones SSE usando singleton global
- Pool de clientes activos por tenant y sucursal
- Sistema de heartbeat para mantener conexiones vivas
- Broadcast de eventos filtrados por tenant/sucursal/usuario
- Limpieza automática de conexiones obsoletas
- Singleton compartido entre workers usando `global.__eventManager`

#### 2. Database Events (`lib/sse/database-events.ts`)
Funciones para emitir eventos cuando cambian datos:
- **Productos:**
  - `emitProductStockChanged`: Cambios de stock por sucursal (con oldStock y newStock)
  - `emitProductPriceChanged`: Cambios de precios
  - `emitProductUpdated`: Actualizaciones generales de producto

- **Caja:**
  - `emitCashboxOpened`: Apertura de caja
  - `emitCashboxClosed`: Cierre de caja
  - `emitCashboxMovementAdded`: Movimientos agregados

- **Ventas:**
  - `emitSaleCreated`: Nueva venta
  - Genera automáticamente eventos `product:stock-changed` con oldStock y newStock para cada producto vendido

#### 3. API Route SSE (`app/api/sse/pos-events/route.ts`)
- Endpoint: `GET /api/sse/pos-events`
- Autenticación: Sesión de usuario requerida
- Streaming de eventos con ReadableStream
- Heartbeat cada 30 segundos
- Manejo de desconexiones y reconexión automática
- Soporte para usuarios PLATFORM y TENANT

#### 4. Integración en APIs Existentes
Eventos SSE añadidos a:
- `/api/products/[id]/stock` - PUT (actualizaciones manuales de stock)
- `/api/products/[id]/prices` - POST (cambios de precios)
- `/api/cashboxes/[id]/sessions` - POST (apertura de caja)
- `/api/cashboxes/sessions/[sessionId]` - PUT (cierre de caja)
- `/api/cashboxes/sessions/[sessionId]/movements` - POST (movimientos)
- `/api/sales` - POST (ventas - con eventos de stock actualizados)

### Frontend

#### 1. Context SSE (`contexts/SSEContext.tsx`)
- Provider centralizado que mantiene UNA sola conexión SSE para toda la app
- Sistema de suscripciones por tipo de evento
- Comparte la conexión entre múltiples hooks
- Evita conexiones duplicadas

#### 2. Hook Base SSE (`hooks/useSSE.ts`)
Hook reutilizable para conexiones SSE:
- Conexión automática y reconexión exponencial
- Manejo de errores y estados
- Sistema de heartbeat del cliente
- Eventos personalizados por tipo
- Cleanup automático al desmontar

#### 3. Hook de Productos con SSE (`hooks/useSSEProducts.ts`)
- Suscribe a eventos del contexto compartido
- Escucha eventos: `product:stock-changed`, `product:price-changed`, `product:updated`, `sale:created`
- Actualización optimista del estado local con `newStock`
- Refresh desde API si solo recibe `change`

#### 4. Hook de Caja con SSE (`hooks/useSSECashbox.ts`)
- Suscribe a eventos del contexto compartido
- Escucha eventos: `cashbox:opened`, `cashbox:closed`, `cashbox:movement-added`, `cashbox:session-updated`
- Sincronización multi-usuario de sesiones de caja
- Eliminación completa de polling

#### 5. Integración en Componentes POS

**useProductManager** (`components/POS/hooks/useProductManager.js`):
- Usa `useSSEProducts` para recibir eventos en tiempo real
- Stock y precios actualizados automáticamente

**useCashRegister** (`components/POS/hooks/useCashRegister.js`):
- Usa `useSSECashbox` para sincronización de caja
- Eliminados event listeners de window
- Actualización automática cuando cambia `currentCashbox`

**CurrentCashbox** (`components/Cashbox/CurrentCashbox/CurrentCashbox.tsx`):
- Usa `useSSECashbox` directamente
- Eliminado intervalo de 30 segundos
- Actualización automática vía SSE

## Beneficios Implementados

### 1. Rendimiento
- ✅ Eliminación total de polling innecesario
- ✅ Menos carga en el servidor (eventos solo cuando hay cambios)
- ✅ Menor uso de ancho de banda
- ✅ Reducción de latencia en actualizaciones
- ✅ Una sola conexión SSE por usuario (no duplicadas)

### 2. Tiempo Real Multi-Usuario
- ✅ Sincronización instantánea entre múltiples usuarios
- ✅ Stock actualizado inmediatamente después de ventas
- ✅ Movimientos de caja visibles para todos los usuarios de la sucursal
- ✅ Información consistente entre diferentes sesiones
- ✅ Filtrado por tenant y sucursal

### 3. Experiencia de Usuario
- ✅ Interfaz más fluida y responsiva
- ✅ Datos siempre actualizados sin refrescar manualmente
- ✅ Reconexión automática ante pérdidas de conexión
- ✅ Sin lag o delays

### 4. Escalabilidad
- ✅ Sistema profesional preparado para múltiples sucursales
- ✅ Filtrado de eventos por tenant y sucursal
- ✅ Pool de conexiones administrado eficientemente
- ✅ Manejo robusto de errores y desconexiones

## Tipos de Eventos Implementados

### Productos
- `product:updated` - Cambios generales en producto
- `product:stock-changed` - Cambio de stock (incluye branchId, oldStock, newStock)
- `product:price-changed` - Cambio de precio (incluye priceListId, oldPrice, newPrice)

### Caja
- `cashbox:opened` - Caja abierta
- `cashbox:closed` - Caja cerrada
- `cashbox:movement-added` - Movimiento agregado (ingreso/retiro/gasto)
- `cashbox:session-updated` - Actualización de sesión

### Ventas
- `sale:created` - Venta creada
  - Automáticamente emite `product:stock-changed` con oldStock y newStock para cada producto

## Flujo de Datos

```
1. Usuario A actualiza stock de producto
   ↓
2. API /api/products/[id]/stock actualiza DB
   ↓
3. API llama a emitProductStockChanged(tenantId, branchId, {oldStock, newStock})
   ↓
4. Event Manager (singleton global) recibe el evento
   ↓
5. Event Manager filtra clientes (tenant + branch)
   ↓
6. Event Manager envía evento a todos los clientes filtrados
   ↓
7. Usuario B (conectado vía SSE context) recibe evento
   ↓
8. Hook suscrito actualiza estado local automáticamente
   ↓
9. UI de Usuario B se actualiza SIN refrescar
```

## Testing y Validación

### Escenarios de Prueba

1. **Multi-Usuario - Stock:**
   - Usuario A vende producto X
   - Usuario B (misma sucursal) ve stock actualizado INSTANTÁNEAMENTE
   - Usuario C (otra sucursal) NO ve cambios

2. **Multi-Usuario - Caja:**
   - Usuario A abre caja
   - Usuario B (misma sucursal) ve caja abierta automáticamente
   - Usuario A agrega movimiento
   - Usuario B ve el movimiento en tiempo real

3. **Reconexión:**
   - Desconectar red temporalmente
   - Reconexión automática al restaurar conexión
   - Estado sincronizado correctamente

4. **Filtrado por Tenant:**
   - Cada tenant solo recibe eventos de su propio tenant
   - No hay cruce de información entre tenants

### Cómo Probar

1. **Abrir múltiples ventanas del POS:**
   ```
   - Ventana 1: Usuario A en Sucursal 1
   - Ventana 2: Usuario B en Sucursal 1
   - Ventana 3: Usuario C en Sucursal 2
   ```

2. **Verificar sincronización de productos:**
   - Usuario A hace una venta
   - Verificar que stock se actualiza en Ventana 1 y 2 INSTANTÁNEAMENTE
   - Verificar que Ventana 3 no se afecta (otra sucursal)

3. **Verificar sincronización de caja:**
   - Usuario A abre caja
   - Usuario B debe ver la caja abierta
   - Usuario A agrega movimiento
   - Usuario B debe ver el movimiento

4. **Verificar conexión única:**
   - Abrir DevTools > Network
   - Filtrar por "pos-events"
   - Debe haber SOLO 1 conexión SSE por pestaña (no 2+)

## Monitoreo y Debugging

### Logs del Cliente
```javascript
// En la consola del navegador
[SSE] Conectando a: /api/sse/pos-events
[SSE] Conectado exitosamente
[SSE Context] Conectado a eventos del POS
[SSE Products] Stock actualizado para producto xxx: 10
[SSE Cashbox] Movimiento agregado: {...}
```

### Logs del Servidor
```javascript
[SSE] Event Manager creado (nueva instancia)
[SSE] Conexión establecida: usuario=xxx, tenant=yyy, branch=zzz
[SSE] Cliente conectado: xxx-timestamp (Usuario: xxx, Sucursal: zzz)
[SSE] Total de clientes conectados: 2
[SSE] Evento 'product:stock-changed' enviado a 2/2 clientes
```

## Configuración

### Timeouts y Límites
- **Heartbeat Interval:** 30 segundos
- **Reconexión Delay:** 3 segundos (con backoff exponencial)
- **Max Reconexiones:** 10 intentos
- **Conexión Max Age:** 5 minutos (limpieza automática)

### Arquitectura de Conexiones

**ANTES (con polling):**
```
Usuario A → 3 intervalos diferentes:
  - Productos: cada 30s (si hubiera tenido)
  - Caja: cada 30s
  - Pendiente: cada X s
Usuario B → 3 intervalos diferentes
Total: 6 solicitudes periódicas constantes
```

**AHORA (con SSE):**
```
Usuario A → 1 conexión SSE compartida
  ├─ Productos suscritos a eventos
  └─ Caja suscrita a eventos
Usuario B → 1 conexión SSE compartida
  ├─ Productos suscritos a eventos
  └─ Caja suscrita a eventos
Total: 2 conexiones SSE que solo envían datos cuando hay cambios
```

## Mantenimiento y Extensiones Futuras

### Agregar Nuevos Eventos

1. Añadir tipo de evento en `database-events.ts`:
```typescript
export const NEW_EVENTS = {
  MY_EVENT: 'entity:my-event',
} as const;
```

2. Crear función emisora:
```typescript
export function emitMyEvent(tenantId: string, data: any) {
  const eventManager = getEventManager();
  eventManager.broadcast({
    type: NEW_EVENTS.MY_EVENT,
    data,
    tenantId,
  });
}
```

3. Llamar desde API correspondiente:
```typescript
import { emitMyEvent } from '@/lib/sse/database-events';
// ... después de actualizar DB
emitMyEvent(tenant.id, { ... });
```

4. Suscribirse en hook frontend:
```typescript
const { subscribe } = useSSEContext();

useEffect(() => {
  const unsubscribe = subscribe('entity:my-event', (data) => {
    // Manejar evento
  });
  return unsubscribe;
}, [subscribe]);
```

## Notas Técnicas

- Los eventos SSE son unidireccionales (servidor → cliente)
- Compatible con HTTP/1.1 y HTTP/2
- No requiere WebSockets
- Funciona detrás de proxies y load balancers
- Reconexión automática nativa del navegador
- Singleton global compartido entre workers en Next.js
- Context API para evitar conexiones duplicadas

## Archivos Creados/Modificados

### Nuevos Archivos:
- `lib/sse/event-manager.ts`
- `lib/sse/database-events.ts`
- `app/api/sse/pos-events/route.ts`
- `hooks/useSSE.ts`
- `hooks/useSSEProducts.ts`
- `hooks/useSSECashbox.ts`
- `contexts/SSEContext.tsx`

### Archivos Modificados:
- `app/api/products/[id]/stock/route.ts`
- `app/api/products/[id]/prices/route.ts`
- `app/api/cashboxes/[id]/sessions/route.ts`
- `app/api/cashboxes/sessions/[sessionId]/route.ts`
- `app/api/cashboxes/sessions/[sessionId]/movements/route.ts`
- `app/api/sales/route.ts`
- `components/POS/hooks/useProductManager.js`
- `components/POS/hooks/useCashRegister.js`
- `components/Cashbox/CurrentCashbox/CurrentCashbox.tsx`
- `app/providers.tsx`

## Conclusión

El sistema SSE está completamente implementado y funcionando. El polling ha sido eliminado en favor de actualizaciones en tiempo real verdaderas. El sistema es profesional, escalable y preparado para producción con múltiples usuarios simultáneos. La arquitectura con contexto compartido evita conexiones duplicadas y mejora el rendimiento.
