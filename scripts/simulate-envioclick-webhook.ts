/**
 * Script para simular webhooks de EnvioClick
 * 
 * Uso:
 *   npm run simulate:webhook -- --shipmentId=<SHIPMENT_ID> --status=<STATUS>
 *   
 * Nota: EnvioClick envía webhooks por shipment específico (envioClickOrderId), no por order completo.
 * Un pedido puede tener múltiples shipments, cada uno con su propio estado.
 *   
 * Ejemplo:
 *   npm run simulate:webhook -- --shipmentId=abc123 --status=DELIVERED
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Estados posibles de EnvioClick según mapEnvioClickStatus
const STATUS_OPTIONS = {
  PENDING_PICKUP: 'Pendiente de Recolección',
  IN_TRANSIT: 'En tránsito',
  OUT_FOR_DELIVERY: 'En camino de entrega',
  DELIVERED: 'Entregado',
  CANCELLED: 'Cancelado',
  RETURNED: 'Devuelto',
  INCIDENCE: 'Incidencia',
} as const;

type StatusKey = keyof typeof STATUS_OPTIONS;

interface WebhookEvent {
  timestamp: string;
  status: string;
  statusDetail: string;
  statusStep: string;
  incidence: boolean;
  incidenceType: string | null;
  description: string;
  receivedBy: string | null;
}

interface WebhookPayload {
  idCarrier: number;
  carrier: string;
  idOrder: number;
  trackingCode: string;
  realPickupDate?: string;
  arrivalDate?: string;
  realDeliveryDate?: string;
  myShipmentReference: string;
  events: WebhookEvent[];
}

/**
 * Obtiene los argumentos de la línea de comandos
 */
function getArgs(): {
  orderId?: string;
  shipmentId?: string;
  status?: StatusKey;
  trackingCode?: string;
  description?: string;
  receivedBy?: string;
  realPickupDate?: string;
  realDeliveryDate?: string;
  help?: boolean;
} {
  const args: Record<string, string | boolean> = {};

  process.argv.slice(2).forEach((arg) => {
    if (arg === '--help' || arg === '-h') {
      args.help = true;
    } else if (arg.startsWith('--')) {
      const [key, value] = arg.slice(2).split('=');
      args[key] = value || true;
    }
  });

  return args as any;
}

/**
 * Muestra la ayuda del script
 */
function showHelp() {
  console.log(`
Script para simular webhooks de EnvioClick

Uso:
  npm run simulate:webhook -- [opciones]

Opciones:
  --shipmentId=<ID>       (RECOMENDADO) ID del shipment (OrderShipment) en la base de datos
                          Este es el ID correcto ya que EnvioClick envía webhooks por shipment,
                          no por order completo. Un pedido puede tener múltiples shipments.
  --orderId=<ID>          (OPCIONAL) ID del pedido (Order) - Solo si el pedido tiene un único shipment
                          Si el pedido tiene múltiples shipments, usa --shipmentId en su lugar
  --status=<STATUS>       (REQUERIDO) Estado del shipment. Opciones:
                           - PENDING_PICKUP
                           - IN_TRANSIT
                           - OUT_FOR_DELIVERY
                           - DELIVERED
                           - CANCELLED
                           - RETURNED
                           - INCIDENCE
  --trackingCode=<CODE>   Código de rastreo (si no se proporciona, se usa el existente)
  --description=<TEXT>    Descripción del evento (opcional)
  --receivedBy=<NAME>     Nombre de quién recibió el paquete (para DELIVERED)
  --realPickupDate=<DATE> Fecha de recolección real (formato: YYYY-MM-DD HH:mm:ss o YYYY-MM-DD)
  --realDeliveryDate=<DATE> Fecha de entrega real (formato: YYYY-MM-DD HH:mm:ss o YYYY-MM-DD)
  --help, -h              Muestra esta ayuda

Ejemplos:
  # Simular entrega usando Shipment ID (recomendado - forma correcta)
  npm run simulate:webhook -- --shipmentId=xyz789 --status=DELIVERED --receivedBy="Juan Pérez"
  
  # Simular que está en tránsito
  npm run simulate:webhook -- --shipmentId=xyz789 --status=IN_TRANSIT
  
  # Simular entrega con fecha específica
  npm run simulate:webhook -- --shipmentId=xyz789 --status=DELIVERED --realDeliveryDate=2024-12-25
  
  # Usar Order ID solo si el pedido tiene un único shipment (no recomendado)
  npm run simulate:webhook -- --orderId=abc123 --status=DELIVERED
`);
}

/**
 * Obtiene el shipment directamente por su ID
 */
async function getShipmentById(shipmentId: string) {
  const shipment = await prisma.orderShipment.findUnique({
    where: { id: shipmentId },
    include: {
      order: true,
    },
  });

  if (!shipment) {
    throw new Error(`Shipment con ID ${shipmentId} no encontrado`);
  }

  return {
    order: shipment.order,
    shipment,
  };
}

/**
 * Obtiene el shipment del pedido (por orderId)
 */
async function getOrderShipment(orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      shipments: {
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  if (!order) {
    throw new Error(`Pedido con ID ${orderId} no encontrado`);
  }

  if (!order.shipments || order.shipments.length === 0) {
    throw new Error(`El pedido ${orderId} no tiene shipments asociados`);
  }

  // Usar el primer shipment que tenga envioClickOrderId, o el primero si ninguno lo tiene
  const shipment = order.shipments.find(s => s.envioClickOrderId) || order.shipments[0];

  return {
    order,
    shipment,
  };
}

/**
 * Formatea una fecha al formato SQL datetime usado por EnvioClick
 * "YYYY-MM-DD HH:mm:ss"
 */
function formatEnvioClickDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');

  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

/**
 * Crea un evento de webhook basado en el estado
 */
function createWebhookEvent(
  status: StatusKey,
  description?: string,
  receivedBy?: string,
  timestamp?: Date
): WebhookEvent {
  const eventDate = timestamp || new Date();
  const timestampStr = formatEnvioClickDate(eventDate);
  const statusStep = STATUS_OPTIONS[status];
  const hasIncidence = status === 'INCIDENCE';

  return {
    timestamp: timestampStr,
    status: statusStep,
    statusDetail: description || getDefaultDescription(status),
    statusStep: statusStep,
    incidence: hasIncidence,
    incidenceType: hasIncidence ? description || 'Incidencia desconocida' : null,
    description: description || getDefaultDescription(status),
    receivedBy: status === 'DELIVERED' ? receivedBy || null : null,
  };
}

/**
 * Obtiene una descripción por defecto según el estado
 */
function getDefaultDescription(status: StatusKey): string {
  const descriptions: Record<StatusKey, string> = {
    PENDING_PICKUP: 'Paquete listo para recolección',
    IN_TRANSIT: 'Paquete en tránsito hacia destino',
    OUT_FOR_DELIVERY: 'Paquete en camino de entrega',
    DELIVERED: 'Paquete entregado exitosamente',
    CANCELLED: 'Envío cancelado',
    RETURNED: 'Paquete devuelto',
    INCIDENCE: 'Se ha registrado una incidencia con el envío',
  };

  return descriptions[status] || 'Estado actualizado';
}

/**
 * Envía el webhook al endpoint local
 */
async function sendWebhook(payload: WebhookPayload) {
  const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000';
  const webhookUrl = `${baseUrl}/api/webhooks/envioclick`;

  console.log(`\n📤 Enviando webhook a: ${webhookUrl}`);
  console.log(`📦 Payload:`, JSON.stringify(payload, null, 2));

  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const responseText = await response.text();
  let responseData;

  try {
    responseData = JSON.parse(responseText);
  } catch {
    responseData = responseText;
  }

  if (!response.ok) {
    console.error(`\n❌ Error al enviar webhook (${response.status}):`);
    console.error(responseData);
    throw new Error(`Webhook falló con código ${response.status}`);
  }

  console.log(`\n✅ Webhook enviado exitosamente`);
  console.log(`📥 Respuesta:`, JSON.stringify(responseData, null, 2));

  return responseData;
}

/**
 * Función principal
 */
async function main() {
  try {
    const args = getArgs();

    if (args.help) {
      showHelp();
      process.exit(0);
    }

    // Validar argumentos requeridos
    if (!args.orderId && !args.shipmentId) {
      console.error('❌ Error: Debes proporcionar --shipmentId (recomendado) o --orderId');
      console.error('   Usa --help para ver la ayuda');
      process.exit(1);
    }

    if (args.orderId && args.shipmentId) {
      console.error('❌ Error: Solo puedes usar --shipmentId o --orderId, no ambos');
      console.error('   Recomendado: usa --shipmentId ya que EnvioClick envía webhooks por shipment específico');
      process.exit(1);
    }

    // Advertir si usan orderId en lugar de shipmentId
    if (args.orderId) {
      console.warn('⚠️  Advertencia: Estás usando --orderId. Es recomendable usar --shipmentId');
      console.warn('   porque EnvioClick envía webhooks para shipments específicos, no para el order completo.');
      console.warn('   Si el pedido tiene múltiples shipments, usa --shipmentId en su lugar.\n');
    }

    if (!args.status) {
      console.error('❌ Error: --status es requerido');
      console.error('   Usa --help para ver la ayuda');
      process.exit(1);
    }

    if (!Object.keys(STATUS_OPTIONS).includes(args.status)) {
      console.error(`❌ Error: Estado inválido "${args.status}"`);
      console.error(`   Estados válidos: ${Object.keys(STATUS_OPTIONS).join(', ')}`);
      process.exit(1);
    }

    let order, shipment;

    if (args.shipmentId) {
      // Buscar directamente por shipment ID (más directo)
      console.log(`\n🔍 Buscando shipment: ${args.shipmentId}`);
      const result = await getShipmentById(args.shipmentId);
      order = result.order;
      shipment = result.shipment;
    } else {
      // Buscar por order ID (compatibilidad hacia atrás)
      console.log(`\n🔍 Buscando pedido: ${args.orderId}`);
      const result = await getOrderShipment(args.orderId!);
      order = result.order;
      shipment = result.shipment;
    }

    console.log(`✅ Pedido encontrado: ${order.orderNumber}`);
    console.log(`📦 Shipment ID: ${shipment.id}`);
    console.log(`🆔 EnvioClick Order ID: ${shipment.envioClickOrderId || 'NO CONFIGURADO'}`);

    // Determinar el idOrder (debe ser el envioClickOrderId configurado en el shipment)
    if (!shipment.envioClickOrderId) {
      console.error(`\n❌ Error: El shipment no tiene envioClickOrderId configurado.`);
      console.error(`   El webhook de EnvioClick busca el shipment por este campo.`);
      console.error(`   Por favor, actualiza el shipment con un envioClickOrderId válido antes de simular el webhook.`);
      console.error(`   Puedes hacerlo manualmente en la base de datos o desde la interfaz.`);
      process.exit(1);
    }

    const idOrder = parseInt(shipment.envioClickOrderId, 10);

    if (isNaN(idOrder)) {
      console.error(`\n❌ Error: El envioClickOrderId "${shipment.envioClickOrderId}" no es un número válido.`);
      process.exit(1);
    }

    // Determinar tracking code
    const trackingCode = args.trackingCode || shipment.trackingCode || `TRACK${Date.now()}`;

    // Crear el evento con timestamp actual
    const event = createWebhookEvent(
      args.status,
      args.description,
      args.receivedBy,
      new Date()
    );

    // Generar fechas automáticamente según el estado (a menos que se proporcionen manualmente)
    const now = new Date();
    let generatedPickupDate: Date | null = null;
    let generatedArrivalDate: Date | null = null;
    let generatedDeliveryDate: Date | null = null;

    // Si el estado requiere realPickupDate (IN_TRANSIT, OUT_FOR_DELIVERY, DELIVERED)
    if (['IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(args.status)) {
      // Generar fecha de recolección: 1-3 días antes del estado actual
      const pickupDaysAgo = Math.floor(Math.random() * 3) + 1; // 1-3 días
      generatedPickupDate = new Date(now);
      generatedPickupDate.setDate(generatedPickupDate.getDate() - pickupDaysAgo);
      generatedPickupDate.setHours(10 + Math.floor(Math.random() * 8), Math.floor(Math.random() * 60), 0, 0); // Entre 10am y 6pm
    }

    // Si el estado requiere arrivalDate (OUT_FOR_DELIVERY, DELIVERED)
    if (['OUT_FOR_DELIVERY', 'DELIVERED'].includes(args.status) && generatedPickupDate) {
      // Generar fecha de llegada: 1-2 días después de la recolección, antes de la entrega
      const arrivalDaysAfter = Math.floor(Math.random() * 2) + 1; // 1-2 días
      generatedArrivalDate = new Date(generatedPickupDate);
      generatedArrivalDate.setDate(generatedArrivalDate.getDate() + arrivalDaysAfter);
      generatedArrivalDate.setHours(8 + Math.floor(Math.random() * 10), Math.floor(Math.random() * 60), 0, 0); // Entre 8am y 6pm
    }

    // Si el estado es DELIVERED, generar fecha de entrega
    if (args.status === 'DELIVERED') {
      if (generatedArrivalDate) {
        // Generar fecha de entrega: mismo día o 1 día después de llegada
        generatedDeliveryDate = new Date(generatedArrivalDate);
        if (Math.random() > 0.5) {
          generatedDeliveryDate.setDate(generatedDeliveryDate.getDate() + 1);
        }
        generatedDeliveryDate.setHours(9 + Math.floor(Math.random() * 8), Math.floor(Math.random() * 60), 0, 0); // Entre 9am y 5pm
      } else {
        // Si no hay arrivalDate, generar directamente
        generatedDeliveryDate = new Date(now);
        generatedDeliveryDate.setHours(10 + Math.floor(Math.random() * 6), Math.floor(Math.random() * 60), 0, 0);
      }
    }

    // Crear el payload
    const payload: WebhookPayload = {
      idCarrier: 1, // Valor por defecto
      carrier: shipment.carrier || 'Paquetería',
      idOrder: idOrder,
      trackingCode: trackingCode,
      myShipmentReference: shipment.myShipmentRef || `${order.orderNumber}-1`,
      events: [event],
    };

    // Agregar fechas: usar las proporcionadas manualmente o las generadas automáticamente
    if (args.realPickupDate) {
      payload.realPickupDate = formatEnvioClickDate(new Date(args.realPickupDate));
    } else if (generatedPickupDate) {
      payload.realPickupDate = formatEnvioClickDate(generatedPickupDate);
      console.log(`📅 Fecha de recolección generada: ${payload.realPickupDate}`);
    }

    if (args.realDeliveryDate) {
      payload.realDeliveryDate = formatEnvioClickDate(new Date(args.realDeliveryDate));
    } else if (generatedDeliveryDate) {
      payload.realDeliveryDate = formatEnvioClickDate(generatedDeliveryDate);
      console.log(`📅 Fecha de entrega generada: ${payload.realDeliveryDate}`);
    }

    // Agregar arrivalDate si está disponible (generada o manualmente si se agregara en el futuro)
    if (generatedArrivalDate) {
      payload.arrivalDate = formatEnvioClickDate(generatedArrivalDate);
      console.log(`📅 Fecha de llegada generada: ${payload.arrivalDate}`);
    }

    // Enviar el webhook
    await sendWebhook(payload);

    console.log(`\n✨ Proceso completado exitosamente\n`);
  } catch (error) {
    console.error('\n❌ Error:', error instanceof Error ? error.message : error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

// Ejecutar el script
main();

