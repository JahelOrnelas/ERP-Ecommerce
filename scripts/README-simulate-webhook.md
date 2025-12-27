# Script de Simulación de Webhook de EnvioClick

Este script te permite simular webhooks de EnvioClick para probar las actualizaciones de estado de shipments en desarrollo local.

## Requisitos

- Tener un shipment (OrderShipment) en la base de datos con `envioClickOrderId` configurado
- El servidor de desarrollo debe estar corriendo (`npm run dev`)

## Uso Básico

```bash
npm run simulate:webhook -- --shipmentId=<SHIPMENT_ID> --status=<STATUS>
```

**Importante**: EnvioClick envía webhooks por shipment específico, no por pedido completo. Un pedido puede tener múltiples shipments, cada uno con su propio `envioClickOrderId` y estado independiente.

### Argumentos

- `--shipmentId` (RECOMENDADO): ID del shipment (OrderShipment) en la base de datos (el UUID del shipment)
- `--orderId` (OPCIONAL): ID del pedido (Order) - Solo útil si el pedido tiene un único shipment
- `--status` (REQUERIDO): Estado del shipment a simular. Valores posibles:
  - `PENDING_PICKUP` - Pendiente de recolección
  - `IN_TRANSIT` - En tránsito
  - `OUT_FOR_DELIVERY` - En camino de entrega
  - `DELIVERED` - Entregado
  - `CANCELLED` - Cancelado
  - `RETURNED` - Devuelto
  - `INCIDENCE` - Incidencia

### Opciones Adicionales

- `--trackingCode=<CODE>`: Código de rastreo (si no se proporciona, usa el existente o genera uno)
- `--description=<TEXT>`: Descripción personalizada del evento
- `--receivedBy=<NAME>`: Nombre de quién recibió el paquete (útil para estado DELIVERED)
- `--realPickupDate=<DATE>`: Fecha de recolección real (formato: YYYY-MM-DD o ISO 8601)
- `--realDeliveryDate=<DATE>`: Fecha de entrega real (formato: YYYY-MM-DD o ISO 8601)
- `--help` o `-h`: Muestra la ayuda

## Ejemplos

### Simular entrega de un shipment

```bash
npm run simulate:webhook -- --shipmentId=xyz789-abc123 --status=DELIVERED --receivedBy="Juan Pérez"
```

### Simular que el paquete está en tránsito

```bash
npm run simulate:webhook -- --shipmentId=xyz789-abc123 --status=IN_TRANSIT
```

### Simular entrega con fecha específica

```bash
npm run simulate:webhook -- --shipmentId=xyz789-abc123 --status=DELIVERED --realDeliveryDate=2024-12-25 --receivedBy="María García"
```

### Simular incidencia

```bash
npm run simulate:webhook -- --shipmentId=xyz789-abc123 --status=INCIDENCE --description="Dirección incorrecta"
```

### Cambiar estado a "En camino de entrega"

```bash
npm run simulate:webhook -- --shipmentId=xyz789-abc123 --status=OUT_FOR_DELIVERY
```

## Cómo encontrar el Shipment ID

Puedes encontrar el ID del shipment de varias maneras:

1. **Desde la interfaz web**: En la página de detalles del pedido, cada shipment tiene su propio ID. Puedes inspeccionar el elemento del shipment en las herramientas de desarrollador.

2. **Desde la base de datos**: Ejecuta `npx prisma studio` y navega a la tabla `order_shipments`, luego copia el campo `id` (UUID)

3. **Desde la URL del pedido**: Si tienes el Order ID, puedes buscarlo en Prisma Studio y ver todos sus shipments asociados

**Nota**: Cada shipment tiene su propio `envioClickOrderId` que es lo que realmente usa EnvioClick en el webhook.

## Notas Importantes

1. **Shipment ID vs Order ID**: EnvioClick envía webhooks para shipments específicos (cada uno tiene su `envioClickOrderId`), no para el pedido completo. Un pedido puede tener múltiples shipments independientes. Por eso es más correcto usar `--shipmentId`.

2. **envioClickOrderId**: El webhook busca el shipment por `envioClickOrderId`. Si el shipment no tiene este campo configurado, el webhook fallará. El script validará esto antes de enviar el webhook.

3. **Servidor local**: Asegúrate de que el servidor de desarrollo esté corriendo en `http://localhost:3000` (o configura `NEXTAUTH_URL` en tu `.env`)

4. **Base de datos**: El script se conecta directamente a la base de datos para obtener la información del shipment, así que asegúrate de que tu `.env` tenga la configuración correcta de `DATABASE_URL`

5. **Múltiples shipments**: Si usas `--orderId` y el pedido tiene múltiples shipments, el script usará el primero que tenga `envioClickOrderId`. Es mejor usar `--shipmentId` para ser específico.

## Flujo Completo de Prueba

1. Crear un pedido con shipment desde la interfaz
2. Anotar el `shipmentId` del shipment creado (puedes verlo en la página de detalles del pedido o en Prisma Studio)
3. Verificar el estado actual del shipment en la interfaz
4. Ejecutar el script para cambiar el estado del shipment específico
5. Recargar la página del pedido para ver los cambios

```bash
# 1. Estado inicial: Pendiente de recolección
npm run simulate:webhook -- --shipmentId=<SHIPMENT_ID> --status=PENDING_PICKUP

# 2. Cambiar a en tránsito
npm run simulate:webhook -- --shipmentId=<SHIPMENT_ID> --status=IN_TRANSIT

# 3. Cambiar a en camino de entrega
npm run simulate:webhook -- --shipmentId=<SHIPMENT_ID> --status=OUT_FOR_DELIVERY

# 4. Finalizar como entregado
npm run simulate:webhook -- --shipmentId=<SHIPMENT_ID> --status=DELIVERED --receivedBy="Cliente Final"
```

**Nota**: Si el pedido tiene múltiples shipments, debes ejecutar el script para cada uno usando su respectivo `shipmentId`.

