import { prisma } from '@/lib/prisma';

/**
 * Obtiene el stock disponible de un producto en una sucursal específica
 * Stock disponible = stock - apartado
 * 
 * @param productId ID del producto
 * @param branchId ID de la sucursal
 * @param tenantId ID del tenant
 * @returns Stock disponible (stock - apartado), o 0 si no existe registro de stock
 */
export async function getAvailableStock(
  productId: string,
  branchId: string,
  tenantId: string
): Promise<number> {
  const productStock = await prisma.productStock.findUnique({
    where: {
      tenantId_productId_branchId: {
        tenantId,
        productId,
        branchId,
      },
    },
    select: {
      stock: true,
      apartado: true,
    },
  });

  if (!productStock) {
    return 0;
  }

  const stock = Number(productStock.stock) || 0;
  const apartado = Number(productStock.apartado) || 0;
  const available = stock - apartado;

  return Math.max(0, available); // Asegurar que no sea negativo
}

/**
 * Verifica si un producto tiene stock bajo según el umbral configurado
 * 
 * @param availableStock Stock disponible
 * @param threshold Umbral para considerar stock bajo
 * @returns true si el stock disponible es <= threshold
 */
export function isLowStock(availableStock: number, threshold: number): boolean {
  return availableStock > 0 && availableStock <= threshold;
}

/**
 * Verifica si un producto está sin stock
 * 
 * @param availableStock Stock disponible
 * @returns true si el stock disponible es <= 0
 */
export function isOutOfStock(availableStock: number): boolean {
  return availableStock <= 0;
}

/**
 * Obtiene información completa de stock de un producto
 * 
 * @param productId ID del producto
 * @param branchId ID de la sucursal
 * @param tenantId ID del tenant
 * @param threshold Umbral para stock bajo
 * @returns Objeto con información de stock disponible y flags
 */
export async function getStockInfo(
  productId: string,
  branchId: string,
  tenantId: string,
  threshold: number
): Promise<{
  availableStock: number;
  isLowStock: boolean;
  isOutOfStock: boolean;
}> {
  const availableStock = await getAvailableStock(productId, branchId, tenantId);

  return {
    availableStock,
    isLowStock: isLowStock(availableStock, threshold),
    isOutOfStock: isOutOfStock(availableStock),
  };
}

/**
 * Valida si hay suficiente stock disponible para una cantidad solicitada
 * 
 * @param productId ID del producto
 * @param branchId ID de la sucursal
 * @param tenantId ID del tenant
 * @param requestedQty Cantidad solicitada
 * @returns true si hay suficiente stock disponible
 */
export async function hasEnoughStock(
  productId: string,
  branchId: string,
  tenantId: string,
  requestedQty: number
): Promise<boolean> {
  const availableStock = await getAvailableStock(productId, branchId, tenantId);
  return availableStock >= requestedQty;
}
