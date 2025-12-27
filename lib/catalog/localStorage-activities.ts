/**
 * Utilidades para manejar actividades de customers en localStorage
 * cuando el usuario no está autenticado
 */

const STORAGE_KEY = 'catalog_customer_activities';

export interface LocalStorageActivity {
  activityType: 'PRODUCT_VIEWED' | 'PRODUCT_ADDED_TO_CART' | 'PRODUCT_REMOVED_FROM_CART' | 'SEARCH_PERFORMED';
  productId?: string;
  searchTerm?: string;
  metadata?: any;
  timestamp: number;
}

/**
 * Guarda una actividad en localStorage
 */
export function saveActivityToLocalStorage(activity: Omit<LocalStorageActivity, 'timestamp'>) {
  try {
    if (typeof window === 'undefined') return;

    const activities = getActivitiesFromLocalStorage();
    const activityWithTimestamp: LocalStorageActivity = {
      ...activity,
      timestamp: Date.now(),
    };
    
    activities.push(activityWithTimestamp);
    
    // Limitar a las últimas 100 actividades para evitar que el localStorage crezca demasiado
    const limitedActivities = activities.slice(-100);
    
    localStorage.setItem(STORAGE_KEY, JSON.stringify(limitedActivities));
  } catch (error) {
    console.error('Error guardando actividad en localStorage:', error);
  }
}

/**
 * Obtiene todas las actividades desde localStorage
 */
export function getActivitiesFromLocalStorage(): LocalStorageActivity[] {
  try {
    if (typeof window === 'undefined') return [];

    const data = localStorage.getItem(STORAGE_KEY);
    if (!data) return [];

    return JSON.parse(data);
  } catch (error) {
    console.error('Error leyendo actividades desde localStorage:', error);
    return [];
  }
}

/**
 * Limpia todas las actividades del localStorage
 */
export function clearActivitiesFromLocalStorage() {
  try {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.error('Error limpiando actividades del localStorage:', error);
  }
}

/**
 * Sincroniza las actividades del localStorage a la base de datos
 */
export async function syncActivitiesToDatabase(customerId: string): Promise<void> {
  try {
    const activities = getActivitiesFromLocalStorage();
    if (activities.length === 0) {
      return;
    }

    // Preparar actividades incluyendo el timestamp (fecha original)
    const activitiesToSync = activities.map((activity) => ({
      ...activity,
      // Enviar el timestamp para que se use como fecha original
    }));

    // Enviar todas las actividades al servidor para que las registre con sus fechas originales
    const response = await fetch('/api/catalog/customer/activities/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({
        activities: activitiesToSync,
      }),
    });

    if (response.ok) {
      // Si la sincronización fue exitosa, limpiar localStorage
      clearActivitiesFromLocalStorage();
    } else {
      // No limpiar localStorage si hubo un error para poder reintentar más tarde
    }
  } catch (error) {
    // No limpiar localStorage si hubo un error
  }
}

