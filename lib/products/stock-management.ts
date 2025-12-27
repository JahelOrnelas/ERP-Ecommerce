import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';

export interface StockItem {
  productId: string;
  qty: number;
}

export interface StockValidationResult {
  isValid: boolean;
  errors: Array<{
    productId: string;
    productName: string;
    requested: number;
    available: number;
    message: string;
  }>;
}

/**
 * Valida que haya stock disponible para los items solicitados
 */
export async function validateStockAvailability(
  tenantId: string,
  branchId: string,
  items: StockItem[]
): Promise<StockValidationResult> {
  const errors: StockValidationResult['errors'] = [];

  for (const item of items) {
    const productStock = await prisma.productStock.findUnique({
      where: {
        tenantId_productId_branchId: {
          tenantId,
          productId: item.productId,
          branchId,
        },
      },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            sku: true,
          },
        },
      },
    });

    if (!productStock) {
      errors.push({
        productId: item.productId,
        productName: 'Producto desconocido',
        requested: item.qty,
        available: 0,
        message: 'No se encontró información de stock para este producto',
      });
      continue;
    }

    const availableStock = Number(productStock.stock) - Number(productStock.apartado);

    if (item.qty > availableStock) {
      errors.push({
        productId: item.productId,
        productName: productStock.product.name,
        requested: item.qty,
        available: availableStock,
        message: `Stock insuficiente. Disponible: ${availableStock}, Solicitado: ${item.qty}`,
      });
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Aparta stock para un pedido (incrementa el campo apartado)
 */
export async function reserveStock(
  tenantId: string,
  branchId: string,
  items: StockItem[]
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    for (const item of items) {
      // Obtener stock actual
      const productStock = await tx.productStock.findUnique({
        where: {
          tenantId_productId_branchId: {
            tenantId,
            productId: item.productId,
            branchId,
          },
        },
      });

      if (!productStock) {
        throw new Error(`No se encontró stock para el producto ${item.productId}`);
      }

      const availableStock = Number(productStock.stock) - Number(productStock.apartado);

      if (item.qty > availableStock) {
        throw new Error(
          `Stock insuficiente para producto ${item.productId}. Disponible: ${availableStock}, Solicitado: ${item.qty}`
        );
      }

      // Incrementar apartado
      await tx.productStock.update({
        where: {
          tenantId_productId_branchId: {
            tenantId,
            productId: item.productId,
            branchId,
          },
        },
        data: {
          apartado: {
            increment: item.qty,
          },
        },
      });
    }
  });
}

/**
 * Libera stock apartado y lo descuenta del stock total (cuando se entrega el pedido)
 */
export async function releaseAndDeductStock(
  tenantId: string,
  branchId: string,
  items: StockItem[]
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    for (const item of items) {
      await tx.productStock.update({
        where: {
          tenantId_productId_branchId: {
            tenantId,
            productId: item.productId,
            branchId,
          },
        },
        data: {
          apartado: {
            decrement: item.qty,
          },
          stock: {
            decrement: item.qty,
          },
        },
      });
    }
  });
}

/**
 * Libera stock apartado sin descontarlo (cuando se cancela el pedido)
 */
export async function releaseStock(
  tenantId: string,
  branchId: string,
  items: StockItem[]
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    for (const item of items) {
      await tx.productStock.update({
        where: {
          tenantId_productId_branchId: {
            tenantId,
            productId: item.productId,
            branchId,
          },
        },
        data: {
          apartado: {
            decrement: item.qty,
          },
        },
      });
    }
  });
}

/**
 * Obtiene el stock disponible (stock - apartado) para un producto en una sucursal
 */
export async function getAvailableStock(
  tenantId: string,
  branchId: string,
  productId: string
): Promise<number> {
  const productStock = await prisma.productStock.findUnique({
    where: {
      tenantId_productId_branchId: {
        tenantId,
        productId,
        branchId,
      },
    },
  });

  if (!productStock) {
    return 0;
  }

  return Number(productStock.stock) - Number(productStock.apartado);
}

