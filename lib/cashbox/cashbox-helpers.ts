/**
 * Helpers para gestión de cajas registradoras
 */

export interface Denomination {
  value: number;
  quantity: number;
  total: number;
}

/**
 * Calcula el total de una lista de denominaciones
 */
export function calculateDenominationsTotal(denominations: Denomination[]): number {
  return denominations.reduce((sum, denom) => sum + (denom.total || 0), 0);
}

/**
 * Valida que las denominaciones sean válidas
 */
export function validateDenominations(denominations: Denomination[]): { valid: boolean; error?: string } {
  if (!denominations || denominations.length === 0) {
    return { valid: false, error: 'Debe ingresar al menos una denominación' };
  }

  for (const denom of denominations) {
    if (!denom.value || denom.value <= 0) {
      return { valid: false, error: 'Todas las denominaciones deben tener un valor mayor a cero' };
    }
    if (!denom.quantity || denom.quantity <= 0) {
      return { valid: false, error: 'Todas las denominaciones deben tener una cantidad mayor a cero' };
    }
    if (denom.total !== denom.value * denom.quantity) {
      return { valid: false, error: 'El total de la denominación no coincide con valor × cantidad' };
    }
  }

  return { valid: true };
}

/**
 * Formatea un monto como moneda
 */
export function formatCurrency(amount: number, currency: string = 'MXN'): string {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: currency
  }).format(amount);
}

/**
 * Calcula totales por tipo de movimiento
 */
export function calculateMovementTotals(movements: Array<{ type: string; amount: number | string }>) {
  const totals: Record<string, number> = {};

  movements.forEach(movement => {
    const type = movement.type;
    if (!totals[type]) {
      totals[type] = 0;
    }
    totals[type] += Number(movement.amount);
  });

  return totals;
}

/**
 * Calcula el monto esperado en caja basado en apertura y movimientos
 */
export function calculateExpectedAmount(
  openingAmount: number,
  totals: Record<string, number>
): number {
  const ingresos = totals['INGRESO'] || 0;
  const ventasEfectivo = totals['VENTA_EFECTIVO'] || 0;
  const retiros = totals['RETIRO'] || 0;
  const gastos = totals['GASTO'] || 0;

  return openingAmount + ingresos + ventasEfectivo - retiros - gastos;
}

/**
 * Calcula la diferencia entre el monto contado y el esperado
 */
export function calculateDifference(countedAmount: number, expectedAmount: number): number {
  return countedAmount - expectedAmount;
}

/**
 * Obtiene el nombre legible de un tipo de movimiento
 */
export function getMovementTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    'APERTURA': 'Apertura',
    'INGRESO': 'Ingreso',
    'RETIRO': 'Retiro',
    'GASTO': 'Gasto',
    'VENTA_EFECTIVO': 'Venta en Efectivo',
    'VENTA_TARJETA': 'Venta con Tarjeta'
  };

  return labels[type] || type;
}

/**
 * Valida que un monto sea válido
 */
export function validateAmount(amount: number | string): { valid: boolean; error?: string } {
  const numAmount = Number(amount);
  
  if (isNaN(numAmount)) {
    return { valid: false, error: 'El monto debe ser un número válido' };
  }

  if (numAmount < 0) {
    return { valid: false, error: 'El monto no puede ser negativo' };
  }

  return { valid: true };
}

/**
 * Definición de denominación estándar mexicana
 */
export interface DenominationDefinition {
  label: string;
  value: number;
  type: 'bill' | 'coin';
}

/**
 * Obtiene la lista de denominaciones estándar de México
 */
export function getMexicanDenominations(): DenominationDefinition[] {
  return [
    { label: '$1000', value: 1000, type: 'bill' },
    { label: '$500', value: 500, type: 'bill' },
    { label: '$200', value: 200, type: 'bill' },
    { label: '$100', value: 100, type: 'bill' },
    { label: '$50', value: 50, type: 'bill' },
    { label: '$20', value: 20, type: 'bill' },
    { label: '$10', value: 10, type: 'coin' },
    { label: '$5', value: 5, type: 'coin' },
    { label: '$2', value: 2, type: 'coin' },
    { label: '$1', value: 1, type: 'coin' },
    { label: '¢50', value: 0.5, type: 'coin' },
    { label: '¢20', value: 0.2, type: 'coin' },
    { label: '¢10', value: 0.1, type: 'coin' },
    { label: '¢5', value: 0.05, type: 'coin' }
  ];
}

/**
 * Formatea denominaciones para visualización
 */
export function formatDenominationsForDisplay(denominations: Denomination[]): string {
  if (!denominations || denominations.length === 0) {
    return 'Sin denominaciones';
  }

  const filtered = denominations.filter(d => d.quantity > 0);
  if (filtered.length === 0) {
    return 'Sin denominaciones';
  }

  return filtered
    .map(d => `${d.quantity} × ${formatCurrency(d.value)} = ${formatCurrency(d.total)}`)
    .join(', ');
}

/**
 * Inicializa un array de denominaciones desde las definiciones estándar
 */
export function initializeDenominations(): Denomination[] {
  return getMexicanDenominations().map(def => ({
    value: def.value,
    quantity: 0,
    total: 0
  }));
}

