/**
 * Database Events - Sistema para disparar eventos SSE cuando cambian datos en la DB
 */

import { getEventManager } from './event-manager';
import type { SSEEvent } from './event-manager';

/**
 * Tipos de eventos de productos
 */
export const PRODUCT_EVENTS = {
  UPDATED: 'product:updated',
  STOCK_CHANGED: 'product:stock-changed',
  PRICE_CHANGED: 'product:price-changed',
  CREATED: 'product:created',
  DELETED: 'product:deleted',
} as const;

/**
 * Tipos de eventos de caja
 */
export const CASHBOX_EVENTS = {
  OPENED: 'cashbox:opened',
  CLOSED: 'cashbox:closed',
  MOVEMENT_ADDED: 'cashbox:movement-added',
  SESSION_UPDATED: 'cashbox:session-updated',
} as const;

/**
 * Tipos de eventos de ventas
 */
export const SALE_EVENTS = {
  CREATED: 'sale:created',
  UPDATED: 'sale:updated',
  COMPLETED: 'sale:completed',
  CANCELLED: 'sale:cancelled',
} as const;

/**
 * Interfaz para datos de producto en eventos
 */
interface ProductEventData {
  productId: string;
  sku?: string;
  name?: string;
  branchId?: string;
  oldStock?: number;
  newStock?: number;
  oldPrice?: number;
  newPrice?: number;
  priceListId?: string;
  changes?: Record<string, any>;
}

/**
 * Interfaz para datos de caja en eventos
 */
interface CashboxEventData {
  cashboxId: string;
  sessionId?: string;
  branchId: string;
  userId: string;
  status?: 'OPEN' | 'CLOSED';
  amount?: number;
  movementType?: string;
  movementAmount?: number;
  movementConcept?: string;
}

/**
 * Interfaz para datos de venta en eventos
 */
interface SaleEventData {
  saleId: string;
  branchId: string;
  userId: string;
  total: number;
  status: string;
  items?: Array<{
    productId: string;
    quantity: number;
  }>;
}

/**
 * Emitir evento cuando se actualiza un producto
 */
export function emitProductUpdated(
  tenantId: string,
  branchId: string | undefined,
  data: ProductEventData
): void {
  const eventManager = getEventManager();

  const event: SSEEvent = {
    type: PRODUCT_EVENTS.UPDATED,
    data: {
      productId: data.productId,
      sku: data.sku,
      name: data.name,
      changes: data.changes,
      timestamp: new Date().toISOString(),
    },
    tenantId,
    branchId,
  };

  eventManager.broadcast(event);
}

/**
 * Emitir evento cuando cambia el stock de un producto
 */
export function emitProductStockChanged(
  tenantId: string,
  branchId: string,
  data: ProductEventData
): void {
  const eventManager = getEventManager();

  const event: SSEEvent = {
    type: PRODUCT_EVENTS.STOCK_CHANGED,
    data: {
      productId: data.productId,
      sku: data.sku,
      name: data.name,
      branchId: data.branchId || branchId,
      oldStock: data.oldStock,
      newStock: data.newStock,
      change: (data.newStock || 0) - (data.oldStock || 0),
      timestamp: new Date().toISOString(),
    },
    tenantId,
    branchId,
  };

  eventManager.broadcast(event);
}

/**
 * Emitir evento cuando cambia el precio de un producto
 */
export function emitProductPriceChanged(
  tenantId: string,
  branchId: string | undefined,
  data: ProductEventData
): void {
  const eventManager = getEventManager();

  const event: SSEEvent = {
    type: PRODUCT_EVENTS.PRICE_CHANGED,
    data: {
      productId: data.productId,
      sku: data.sku,
      name: data.name,
      priceListId: data.priceListId,
      oldPrice: data.oldPrice,
      newPrice: data.newPrice,
      timestamp: new Date().toISOString(),
    },
    tenantId,
    branchId,
  };

  eventManager.broadcast(event);
}

/**
 * Emitir evento cuando se abre una caja
 */
export function emitCashboxOpened(
  tenantId: string,
  data: CashboxEventData
): void {
  const eventManager = getEventManager();

  const event: SSEEvent = {
    type: CASHBOX_EVENTS.OPENED,
    data: {
      cashboxId: data.cashboxId,
      sessionId: data.sessionId,
      branchId: data.branchId,
      userId: data.userId,
      amount: data.amount,
      timestamp: new Date().toISOString(),
    },
    tenantId,
    branchId: data.branchId,
  };

  eventManager.broadcast(event);
}

/**
 * Emitir evento cuando se cierra una caja
 */
export function emitCashboxClosed(
  tenantId: string,
  data: CashboxEventData
): void {
  const eventManager = getEventManager();

  const event: SSEEvent = {
    type: CASHBOX_EVENTS.CLOSED,
    data: {
      cashboxId: data.cashboxId,
      sessionId: data.sessionId,
      branchId: data.branchId,
      userId: data.userId,
      amount: data.amount,
      timestamp: new Date().toISOString(),
    },
    tenantId,
    branchId: data.branchId,
  };

  eventManager.broadcast(event);
}

/**
 * Emitir evento cuando se agrega un movimiento a la caja
 */
export function emitCashboxMovementAdded(
  tenantId: string,
  data: CashboxEventData
): void {
  const eventManager = getEventManager();

  const event: SSEEvent = {
    type: CASHBOX_EVENTS.MOVEMENT_ADDED,
    data: {
      cashboxId: data.cashboxId,
      sessionId: data.sessionId,
      branchId: data.branchId,
      userId: data.userId,
      movementType: data.movementType,
      amount: data.movementAmount,
      concept: data.movementConcept,
      timestamp: new Date().toISOString(),
    },
    tenantId,
    branchId: data.branchId,
  };

  eventManager.broadcast(event);
}

/**
 * Emitir evento cuando se actualiza una sesión de caja
 */
export function emitCashboxSessionUpdated(
  tenantId: string,
  data: CashboxEventData
): void {
  const eventManager = getEventManager();

  const event: SSEEvent = {
    type: CASHBOX_EVENTS.SESSION_UPDATED,
    data: {
      cashboxId: data.cashboxId,
      sessionId: data.sessionId,
      branchId: data.branchId,
      status: data.status,
      timestamp: new Date().toISOString(),
    },
    tenantId,
    branchId: data.branchId,
  };

  eventManager.broadcast(event);
}

/**
 * Emitir evento cuando se crea una venta
 */
export function emitSaleCreated(
  tenantId: string,
  data: SaleEventData
): void {
  const eventManager = getEventManager();

  const event: SSEEvent = {
    type: SALE_EVENTS.CREATED,
    data: {
      saleId: data.saleId,
      branchId: data.branchId,
      userId: data.userId,
      total: data.total,
      status: data.status,
      items: data.items,
      timestamp: new Date().toISOString(),
    },
    tenantId,
    branchId: data.branchId,
  };

  // Emitir a todos los usuarios de la sucursal
  eventManager.broadcast(event);

  // Si la venta tiene items, emitir eventos de cambio de stock para cada producto
  if (data.items && data.items.length > 0) {
    for (const item of data.items) {
      // Nota: Aquí solo notificamos que hubo un cambio
      // El cliente deberá refrescar el producto para obtener el stock actualizado
      const stockEvent: SSEEvent = {
        type: PRODUCT_EVENTS.STOCK_CHANGED,
        data: {
          productId: item.productId,
          branchId: data.branchId,
          change: -item.quantity,
          timestamp: new Date().toISOString(),
        },
        tenantId,
        branchId: data.branchId,
      };

      eventManager.broadcast(stockEvent);
    }
  }
}

/**
 * Helper: Emitir múltiples cambios de stock (útil para actualizaciones masivas)
 */
export function emitBulkStockChanges(
  tenantId: string,
  branchId: string,
  changes: Array<{
    productId: string;
    sku?: string;
    oldStock: number;
    newStock: number;
  }>
): void {
  for (const change of changes) {
    emitProductStockChanged(tenantId, branchId, change);
  }
}

