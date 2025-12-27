/**
 * Types para el sistema de auditoría
 */

export interface AuditLogEntry {
  id: string;
  tenantId: string;
  actorTenantUserId?: string;
  action: string;
  entity: string;
  entityId: string;
  meta: Record<string, any>;
  createdAt: Date;
}

export interface AuditLogWithUser extends AuditLogEntry {
  actorTenantUser?: {
    id: string;
    email: string;
    displayName: string;
  };
}

/**
 * Meta data específica para auditoría de pedidos
 */
export interface OrderAuditMeta {
  oldData?: Record<string, any> | null;
  newData?: Record<string, any> | null;
  changes?: Record<string, { old: any; new: any }>;
  notes?: string;
}

/**
 * Constantes para acciones de auditoría
 */
export const AUDIT_ENTITIES = {
  ORDER: 'Order',
  PRODUCT: 'Product',
  SALE: 'Sale',
  CUSTOMER: 'Customer',
  BRANCH: 'Branch',
  USER: 'User',
} as const;

export const ORDER_AUDIT_ACTIONS = {
  CREATE: 'ORDER_CREATE',
  UPDATE: 'ORDER_UPDATE',
  STATUS_CHANGE: 'ORDER_STATUS_CHANGE',
  CANCEL: 'ORDER_CANCEL',
  DELETE: 'ORDER_DELETE',
  NOTES_UPDATE: 'ORDER_NOTES_UPDATE',
  BRANCH_CHANGE: 'ORDER_BRANCH_CHANGE',
} as const;

export type AuditEntity = typeof AUDIT_ENTITIES[keyof typeof AUDIT_ENTITIES];
export type OrderAuditAction = typeof ORDER_AUDIT_ACTIONS[keyof typeof ORDER_AUDIT_ACTIONS];
