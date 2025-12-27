import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest } from '@/lib/auth/session';

// POST /api/products/bulk-delete - Eliminación masiva de productos
export async function POST(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const { productIds } = await request.json();

    if (!Array.isArray(productIds) || productIds.length === 0) {
      return NextResponse.json(
        { error: 'Se requiere un array de IDs de productos' },
        { status: 400 }
      );
    }

    const results = {
      success: [],
      failed: [],
      total: productIds.length
    };

    // Procesar cada producto individualmente
    for (const productId of productIds) {
      try {
        // Verificar que el producto existe y pertenece al tenant
        const existingProduct = await prisma.product.findFirst({
          where: {
            id: productId,
            tenantId: tenant.id,
            deletedAt: null,
          },
        });

        if (!existingProduct) {
          results.failed.push({
            id: productId,
            error: 'Producto no encontrado'
          });
          continue;
        }

        // Verificar si el producto tiene ventas asociadas
        const hasSales = await prisma.saleItem.findFirst({
          where: {
            productId: productId,
            tenantId: tenant.id,
          },
        });

        if (hasSales) {
          results.failed.push({
            id: productId,
            name: existingProduct.name,
            error: 'Tiene ventas asociadas'
          });
          continue;
        }

        // Desvincular todas las características del producto antes del soft delete
        await prisma.$transaction(async (tx) => {
          // Eliminar relaciones con características
          await tx.productYear.deleteMany({
            where: { productId: productId }
          });

          await tx.productBrand.deleteMany({
            where: { productId: productId }
          });

          await tx.productModel.deleteMany({
            where: { productId: productId }
          });

          await tx.productColor.deleteMany({
            where: { productId: productId }
          });

          await tx.productSize.deleteMany({
            where: { productId: productId }
          });

          // Eliminar precios y stocks
          await tx.productPrice.deleteMany({
            where: { productId: productId }
          });

          await tx.productStock.deleteMany({
            where: { productId: productId }
          });

          // Soft delete del producto
          await tx.product.update({
            where: { id: productId },
            data: { deletedAt: new Date() },
          });
        });

        results.success.push({
          id: productId,
          name: existingProduct.name
        });

      } catch (error) {
        console.error(`Error processing product ${productId}:`, error);
        results.failed.push({
          id: productId,
          error: 'Error interno del servidor'
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: `Procesados ${results.total} productos`,
      results
    });

  } catch (error) {
    console.error('Error en eliminación masiva:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
