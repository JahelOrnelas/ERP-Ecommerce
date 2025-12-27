import { prisma } from '@/lib/prisma';
import { CustomerActivityType } from '@prisma/client';

/**
 * Parámetros para registrar una actividad del cliente
 */
interface RecordActivityParams {
  customerId: string;
  activityType: CustomerActivityType;
  productId?: string;
  searchTerm?: string;
  metadata?: any;
  createdAt?: Date; // Fecha original de la actividad (para sincronización desde localStorage)
}

/**
 * Ventanas de tiempo para agregar actividades similares (en milisegundos)
 */
const AGGREGATION_WINDOWS = {
  PRODUCT_VIEWED: 60 * 60 * 1000, // 1 hora
  PRODUCT_ADDED_TO_CART: 5 * 60 * 1000, // 5 minutos
  PRODUCT_REMOVED_FROM_CART: 5 * 60 * 1000, // 5 minutos
  SEARCH_PERFORMED: 60 * 60 * 1000, // 1 hora
} as const;

/**
 * Registra una actividad del cliente con lógica de agregación.
 * Si existe una actividad similar dentro de la ventana de tiempo,
 * incrementa el contador en lugar de crear un nuevo registro.
 */
export async function recordCustomerActivity(params: RecordActivityParams) {
  const { customerId, activityType, productId, searchTerm, metadata, createdAt } = params;

  // Si se proporciona una fecha original (desde localStorage), usarla
  // De lo contrario, usar la fecha actual
  const activityDate = createdAt || new Date();

  // Obtener ventana de agregación para este tipo de actividad
  const aggregationWindow = AGGREGATION_WINDOWS[activityType];
  
  // Si hay una fecha original, calcular la ventana desde esa fecha
  // Si no, usar la fecha actual
  const windowStart = new Date(activityDate.getTime() - aggregationWindow);

  // Construir condiciones de búsqueda según el tipo de actividad
  const whereConditions: any = {
    customerId,
    activityType,
    createdAt: {
      gte: windowStart,
    },
  };

  // Para actividades relacionadas con productos, buscar por productId
  if (productId && activityType !== 'SEARCH_PERFORMED') {
    whereConditions.productId = productId;
  }

  // Para búsquedas, buscar por término de búsqueda
  if (searchTerm && activityType === 'SEARCH_PERFORMED') {
    whereConditions.searchTerm = searchTerm;
  }

  // Buscar actividad similar reciente
  // Si tenemos una fecha original, buscar actividades dentro de la ventana desde esa fecha
  // Si no, buscar desde la fecha actual
  const existingActivity = await prisma.customerActivity.findFirst({
    where: whereConditions,
    orderBy: {
      createdAt: 'desc',
    },
  });

  if (existingActivity) {
    // Incrementar contador y actualizar timestamp
    // NO cambiar createdAt - mantener la fecha original de la primera actividad
    return await prisma.customerActivity.update({
      where: { id: existingActivity.id },
      data: {
        count: existingActivity.count + 1,
        updatedAt: new Date(),
        // Actualizar metadata si se proporciona nueva información
        ...(metadata && { metadata }),
      },
    });
  }

  // Crear nueva actividad con la fecha proporcionada (o fecha actual si no se proporciona)
  return await prisma.customerActivity.create({
    data: {
      customerId,
      activityType,
      productId: productId || null,
      searchTerm: searchTerm || null,
      metadata: metadata || null,
      count: 1,
      createdAt: activityDate, // Usar la fecha original si se proporciona
    },
  });
}

