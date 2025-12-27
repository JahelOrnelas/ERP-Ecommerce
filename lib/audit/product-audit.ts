import { prisma } from '../prisma';

// Constantes para tipos de acciones de productos
export const PRODUCT_AUDIT_ACTIONS = {
  CREATE: 'CREAR_PRODUCTO',
  UPDATE: 'ACTUALIZAR_PRODUCTO',
  PRICE_UPDATE: 'ACTUALIZAR_PRECIO',
  STOCK_UPDATE: 'ACTUALIZAR_STOCK',
  STATUS_CHANGE: 'CAMBIAR_ESTADO',
  DELETE: 'ELIMINAR_PRODUCTO',
  CATEGORY_CHANGE: 'CAMBIAR_CATEGORIA',
  CHARACTERISTICS_UPDATE: 'ACTUALIZAR_CARACTERISTICAS',
  ONLINE_STATUS_CHANGE: 'CAMBIAR_ESTADO_ONLINE',
} as const;

export type ProductAuditAction = typeof PRODUCT_AUDIT_ACTIONS[keyof typeof PRODUCT_AUDIT_ACTIONS];

/**
 * Formatea los cambios entre datos antiguos y nuevos de un producto
 */
export function formatProductChanges(oldData: any, newData: any): Record<string, { old: any; new: any }> {
  const changes: Record<string, { old: any; new: any }> = {};

  // Campos a rastrear
  const fieldsToTrack = [
    'name', 'description', 'cost', 'hasTax', 'ivaRate', 'iepsRate', 
    'categoryId', 'isActive', 'barcode', 'weight', 'dimensions', 
    'imageUrl', 'includeOnline'
  ];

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
 * Crea un registro de auditoría para un producto
 */
export async function createProductAuditLog(params: {
  tenantId: string;
  productId: string;
  actorTenantUserId?: string;
  action: ProductAuditAction;
  oldData?: any;
  newData?: any;
  notes?: string;
}) {
  try {
    const changes = params.oldData && params.newData 
      ? formatProductChanges(params.oldData, params.newData)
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
        entity: 'Product',
        entityId: params.productId,
        productId: params.productId,
        action: params.action,
        meta,
      },
    });

    return auditLog;
  } catch (error) {
    console.error('Error creating product audit log:', error);
    throw error;
  }
}

/**
 * Obtiene el historial completo de un producto
 */
export async function getProductHistory(productId: string, tenantId: string) {
  try {
    const auditLogs = await prisma.auditLog.findMany({
      where: {
        tenantId,
        entity: 'Product',
        entityId: productId,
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
    console.error('Error getting product history:', error);
    throw error;
  }
}

/**
 * Determina el tipo de acción específica basándose en los cambios
 */
export function determineProductAction(oldData: any, newData: any): ProductAuditAction | string {
  // Si es una creación (no hay datos antiguos)
  if (!oldData) {
    return PRODUCT_AUDIT_ACTIONS.CREATE;
  }

  // Si cambió el estado activo
  if (oldData.isActive !== newData.isActive) {
    return PRODUCT_AUDIT_ACTIONS.STATUS_CHANGE;
  }

  // Si cambió el estado online
  if (oldData.includeOnline !== newData.includeOnline) {
    return PRODUCT_AUDIT_ACTIONS.ONLINE_STATUS_CHANGE;
  }

  // Si cambió la categoría
  if (oldData.categoryId !== newData.categoryId) {
    return PRODUCT_AUDIT_ACTIONS.CATEGORY_CHANGE;
  }

  // Si cambió el precio
  if (oldData.cost !== newData.cost) {
    return PRODUCT_AUDIT_ACTIONS.PRICE_UPDATE;
  }

  // Si cambió información de características (años, marcas, modelos, etc.)
  const characteristicFields = ['weight', 'dimensions', 'barcode'];
  if (characteristicFields.some(field => oldData[field] !== newData[field])) {
    return PRODUCT_AUDIT_ACTIONS.CHARACTERISTICS_UPDATE;
  }

  // Actualización genérica
  return PRODUCT_AUDIT_ACTIONS.UPDATE;
}

/**
 * Crea un registro de auditoría para cambios de stock
 */
export async function createProductStockAuditLog(params: {
  tenantId: string;
  productId: string;
  branchId: string;
  actorTenantUserId?: string;
  oldStock: number;
  newStock: number;
  notes?: string;
}) {
  try {
    const meta = {
      branchId: params.branchId,
      oldStock: params.oldStock,
      newStock: params.newStock,
      stockChange: params.newStock - params.oldStock,
      notes: params.notes,
    };

    const auditLog = await prisma.auditLog.create({
      data: {
        tenantId: params.tenantId,
        actorTenantUserId: params.actorTenantUserId,
        entity: 'Product',
        entityId: params.productId,
        productId: params.productId,
        action: PRODUCT_AUDIT_ACTIONS.STOCK_UPDATE,
        meta,
      },
    });

    return auditLog;
  } catch (error) {
    console.error('Error creating product stock audit log:', error);
    throw error;
  }
}

/**
 * Crea un registro de auditoría para cambios de precio
 */
export async function createProductPriceAuditLog(params: {
  tenantId: string;
  productId: string;
  priceListId: string;
  actorTenantUserId?: string;
  oldPrice: number;
  newPrice: number;
  notes?: string;
}) {
  try {
    const meta = {
      priceListId: params.priceListId,
      oldPrice: params.oldPrice,
      newPrice: params.newPrice,
      priceChange: params.newPrice - params.oldPrice,
      notes: params.notes,
    };

    const auditLog = await prisma.auditLog.create({
      data: {
        tenantId: params.tenantId,
        actorTenantUserId: params.actorTenantUserId,
        entity: 'Product',
        entityId: params.productId,
        productId: params.productId,
        action: PRODUCT_AUDIT_ACTIONS.PRICE_UPDATE,
        meta,
      },
    });

    return auditLog;
  } catch (error) {
    console.error('Error creating product price audit log:', error);
    throw error;
  }
}
