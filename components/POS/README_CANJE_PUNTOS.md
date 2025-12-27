# Sistema de Canje de Puntos en POS

## Descripción
El sistema de canje de puntos permite a los clientes utilizar sus puntos acumulados para obtener descuentos en sus compras durante el proceso de venta en el POS.

## Configuración
- **Valor de canje**: 10 puntos = 1 peso (configurable en `src/config/pointsConfig.js`)
- **Mínimo de puntos**: 10 puntos para poder canjear
- **Múltiplos permitidos**: 10, 20, 50, 100, 200, 500, 1000 puntos

## Funcionalidades

### 1. Visualización de Puntos del Cliente
- Muestra los puntos disponibles del cliente seleccionado
- Convierte automáticamente los puntos a valor en pesos
- Solo aparece para ventas (no compras) cuando hay un cliente seleccionado

### 2. Opciones de Canje
El sistema ofrece tres tipos de opciones:

#### Opción 1: Pagar todo con puntos
- Disponible cuando el cliente tiene suficientes puntos
- Canjea exactamente los puntos necesarios para cubrir el total

#### Opción 2: Canjear máximo disponible
- Canjea todos los puntos disponibles del cliente
- El resto se paga con efectivo o tarjeta

#### Opción 3: Canje personalizado
- Permite al cajero ingresar una cantidad específica de puntos
- Debe ser múltiplo de 10
- No puede exceder los puntos disponibles del cliente

### 3. Proceso de Canje
1. El cajero hace clic en "Canjear Puntos"
2. Se abre el modal con las opciones disponibles
3. Se selecciona una opción o se ingresa cantidad personalizada
4. Se confirma el canje
5. Los puntos se descuentan inmediatamente de la billetera del cliente
6. El descuento se aplica al total de la venta

### 4. Integración con el Flujo de Pago
- El descuento por puntos se muestra claramente en el resumen de totales
- Se calcula automáticamente el cambio en pagos con efectivo
- Los datos del canje se incluyen en la información de la venta

## Archivos Principales

### Configuración
- `src/config/pointsConfig.js` - Configuración del valor de puntos y reglas

### Hooks
- `src/components/POS/hooks/usePointsRedemption.js` - Lógica de canje de puntos
- `src/components/POS/hooks/usePointsManager.js` - Gestión general de puntos

### Componentes
- `src/components/POS/PointsRedemptionModal.jsx` - Modal para seleccionar canje
- `src/components/POS/CheckoutPanel.jsx` - Integración en el panel de checkout

## Flujo de Datos

1. **Selección de cliente** → Se cargan los puntos disponibles
2. **Clic en "Canjear Puntos"** → Se calculan opciones de canje
3. **Selección de opción** → Se procesa el canje (reduce puntos)
4. **Finalización de venta** → Se confirma el canje y se crea la venta

## Validaciones

- Cliente debe tener al menos 10 puntos para poder canjear
- La cantidad de puntos debe ser múltiplo de 10
- No se puede canjear más puntos de los disponibles
- Solo funciona en ventas (no en compras)

## Mensajes de Usuario

- **Éxito**: "Puntos canjeados - Se canjearon X puntos por $Y.YY"
- **Error**: "No se pueden canjear puntos - El cliente no tiene suficientes puntos"
- **Advertencia**: "Puntos insuficientes para canjear"

## Consideraciones Técnicas

- Los puntos se descuentan inmediatamente al confirmar el canje
- Si hay error en la venta, los puntos ya fueron descontados
- El sistema usa la función `otorgarPuntos` con valor negativo para reducir puntos
- La información del canje se incluye en `paymentData.pointsRedemption`

## Extensibilidad

El sistema está diseñado para ser fácilmente extensible:
- Cambiar el valor de puntos modificando `POINTS_TO_PESO_RATIO`
- Agregar nuevas opciones de canje en `REDEMPTION_MULTIPLES`
- Modificar el mínimo de puntos en `MIN_POINTS_TO_REDEEM`
