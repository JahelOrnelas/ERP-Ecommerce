/**
 * Calcula el próximo día hábil para recolección basado en los días disponibles configurados
 * @param availableDays Array de días disponibles (0=Domingo, 1=Lunes, ..., 6=Sábado)
 * @param startDate Fecha de inicio (por defecto: mañana)
 * @returns Fecha en formato YYYY-MM-DD
 */
export function calculateNextPickupDate(
  availableDays: number[],
  startDate?: Date
): string {
  if (!availableDays || availableDays.length === 0) {
    // Si no hay días configurados, usar mañana por defecto
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return formatDate(tomorrow);
  }

  // Ordenar días disponibles
  const sortedDays = [...availableDays].sort((a, b) => a - b);

  // Empezar desde mañana (o la fecha proporcionada)
  const start = startDate || new Date();
  start.setDate(start.getDate() + 1);
  start.setHours(0, 0, 0, 0);

  // Buscar el próximo día hábil (máximo 14 días para evitar bucle infinito)
  for (let i = 0; i < 14; i++) {
    const checkDate = new Date(start);
    checkDate.setDate(start.getDate() + i);
    const dayOfWeek = checkDate.getDay(); // 0=Domingo, 1=Lunes, ..., 6=Sábado

    if (sortedDays.includes(dayOfWeek)) {
      return formatDate(checkDate);
    }
  }

  // Si no se encontró en 14 días, usar el primer día disponible de la próxima semana
  const nextWeek = new Date(start);
  nextWeek.setDate(start.getDate() + 7);
  const firstAvailableDay = sortedDays[0];
  const daysToAdd = (firstAvailableDay - nextWeek.getDay() + 7) % 7;
  nextWeek.setDate(nextWeek.getDate() + daysToAdd);

  return formatDate(nextWeek);
}

/**
 * Formatea una fecha a YYYY-MM-DD
 */
function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Calcula los días adicionales hasta el próximo día hábil
 * Útil para ajustar deliveryDays en las cotizaciones
 */
export function calculateDaysUntilPickup(availableDays: number[]): number {
  if (!availableDays || availableDays.length === 0) {
    return 1; // Mañana por defecto
  }

  const sortedDays = [...availableDays].sort((a, b) => a - b);
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);

  // Buscar el próximo día hábil
  for (let i = 0; i < 14; i++) {
    const checkDate = new Date(tomorrow);
    checkDate.setDate(tomorrow.getDate() + i);
    const dayOfWeek = checkDate.getDay();

    if (sortedDays.includes(dayOfWeek)) {
      return i + 1; // +1 porque empezamos desde mañana
    }
  }

  // Si no se encontró, usar el primer día disponible de la próxima semana
  return 8; // Aproximadamente una semana
}

