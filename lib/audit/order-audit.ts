import { prisma } from '../prisma';

// Constantes para tipos de acciones de pedidos
export const ORDER_AUDIT_ACTIONS = {
  CREATE: 'CREAR_PEDIDO',
  UPDATE: 'ACTUALIZAR_PEDIDO',
  STATUS_CHANGE: 'CAMBIAR_ESTADO',
  CANCEL: 'CANCELAR_PEDIDO',
  DELETE: 'ELIMINAR_PEDIDO',
  NOTES_UPDATE: 'ACTUALIZAR_NOTAS',
  BRANCH_CHANGE: 'CAMBIAR_SUCURSAL',
} as const;

export type OrderAuditAction = typeof ORDER_AUDIT_ACTIONS[keyof typeof ORDER_AUDIT_ACTIONS];

/**
 * Formatea los cambios entre datos antiguos y nuevos de un pedido
 */
export function formatOrderChanges(oldData: any, newData: any): Record<string, { old: any; new: any }> {
  const changes: Record<string, { old: any; new: any }> = {};

  // Campos a rastrear
  const fieldsToTrack = ['status', 'notes', 'branchId', 'customerName', 'customerEmail', 'customerPhone', 'customerAddress'];

  fieldsToTrack.forEach(field => {
    if (oldData[field] !== newData[field]) {
      changes[field] = {
        old: oldData[field],
        new: newData[field],
      };
    }
  });

  return changes;
}

/**
 * Crea un registro de auditoría para un pedido
 */
export async function createOrderAuditLog(params: {
  tenantId: string;
  orderId: string;
  actorTenantUserId?: string;
  action: OrderAuditAction;
  oldData?: any;
  newData?: any;
  notes?: string;
}) {
  try {
    const changes = params.oldData && params.newData 
      ? formatOrderChanges(params.oldData, params.newData)
      : {};

    const meta: any = {
      oldData: params.oldData || null,
      newData: params.newData || null,
      changes,
    };

    if (params.notes) {
      meta.notes = params.notes;
    }

    const auditLog = await prisma.auditLog.create({
      data: {
        tenantId: params.tenantId,
        actorTenantUserId: params.actorTenantUserId,
        entity: 'Order',
        entityId: params.orderId,
        action: params.action,
        meta,
      },
    });

    return auditLog;
  } catch (error) {
    console.error('Error creating order audit log:', error);
    throw error;
  }
}

/**
 * Obtiene el historial completo de un pedido
 */
export async function getOrderHistory(orderId: string, tenantId: string) {
  try {
    const auditLogs = await prisma.auditLog.findMany({
      where: {
        tenantId,
        entity: 'Order',
        entityId: orderId,
      },
      include: {
        actorTenantUser: {
          select: {
            id: true,
            email: true,
            displayName: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return auditLogs.map(log => ({
      id: log.id,
      timestamp: log.createdAt,
      action: log.action,
      userName: log.actorTenantUser?.displayName || 'Sistema',
      userEmail: log.actorTenantUser?.email || '',
      userId: log.actorTenantUserId,
      meta: log.meta,
    }));
  } catch (error) {
    console.error('Error getting order history:', error);
    throw error;
  }
}

/**
 * Determina el tipo de acción específica basándose en los cambios
 */
export function determineOrderAction(oldData: any, newData: any): OrderAuditAction | string {
  // Si es una creación (no hay datos antiguos)
  if (!oldData) {
    return ORDER_AUDIT_ACTIONS.CREATE;
  }

  // Si cambió el estado
  if (oldData.status && newData.status && oldData.status !== newData.status) {
    return ORDER_AUDIT_ACTIONS.STATUS_CHANGE;
  }

  // Si cambió la sucursal
  if (oldData.branchId !== newData.branchId) {
    return ORDER_AUDIT_ACTIONS.BRANCH_CHANGE;
  }

  // Si cambió la nota
  if (oldData.notes !== newData.notes) {
    return ORDER_AUDIT_ACTIONS.NOTES_UPDATE;
  }

  // Actualización genérica
  return ORDER_AUDIT_ACTIONS.UPDATE;
}
