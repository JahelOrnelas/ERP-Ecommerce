/**
 * Validación de items de venta para facturación electrónica
 */

import { prisma } from '@/lib/prisma';

export interface ProductMissingClaveSat {
  productId: string | null;
  productName: string | null;
  sku: string | null;
}

export interface SaleItemsValidation {
  isValid: boolean;
  missingClaveSat: ProductMissingClaveSat[];
  message?: string;
}

/**
 * Valida que todos los productos de una venta tengan Clave SAT configurada
 */
export async function validateSaleItemsForInvoicing(
  saleId: string,
  tenantId: string
): Promise<SaleItemsValidation> {
  try {
    // Obtener todos los items de la venta con sus productos
    const saleItems = await prisma.saleItem.findMany({
      where: {
        saleId,
        tenantId,
      },
      include: {
        product: {
          select: {
            id: true,
            sku: true,
            name: true,
            claveSat: true,
          },
        },
      },
    });

    if (saleItems.length === 0) {
      return {
        isValid: false,
        missingClaveSat: [],
        message: 'La venta no tiene productos asociados',
      };
    }

    // Buscar productos sin clave SAT
    const missingClaveSat: ProductMissingClaveSat[] = [];

    for (const item of saleItems) {
      // Si el item tiene producto asociado
      if (item.product) {
        if (!item.product.claveSat || item.product.claveSat.trim() === '') {
          missingClaveSat.push({
            productId: item.product.id,
            productName: item.product.name,
            sku: item.product.sku,
          });
        }
      } else {
        // Si el item no tiene producto asociado (vendido como concepto genérico)
        missingClaveSat.push({
          productId: item.productId,
          productName: item.name,
          sku: item.sku,
        });
      }
    }

    const isValid = missingClaveSat.length === 0;

    return {
      isValid,
      missingClaveSat,
      message: isValid
        ? 'Todos los productos tienen Clave SAT configurada'
        : `${missingClaveSat.length} producto(s) no tienen Clave SAT configurada`,
    };
  } catch (error) {
    console.error('Error validating sale items:', error);
    return {
      isValid: false,
      missingClaveSat: [],
      message: 'Error al validar los productos de la venta',
    };
  }
}

/**
 * Obtiene un mensaje de error amigable basado en la validación de items
 */
export function getSaleItemsValidationMessage(validation: SaleItemsValidation): string {
  if (validation.isValid) {
    return '';
  }

  if (validation.message) {
    return validation.message;
  }

  if (validation.missingClaveSat.length === 0) {
    return 'Error desconocido al validar los productos';
  }

  const productNames = validation.missingClaveSat
    .map(p => p.productName || p.sku || 'Producto desconocido')
    .join(', ');

  return `Los siguientes productos no tienen Clave SAT configurada: ${productNames}`;
}

