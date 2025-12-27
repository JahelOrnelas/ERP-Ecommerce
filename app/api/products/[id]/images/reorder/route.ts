import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, requirePermission } from '@/lib/auth/session';

/**
 * PATCH /api/products/[id]/images/reorder - Reordenar imágenes de un producto
 * Body: { imageIds: string[] } - Array de IDs en el orden deseado
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: productId } = await params;
    const tenant = await getTenantFromRequest(request);
    
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Verificar permiso
    const permissionError = await requirePermission(request, 'PRODUCTS_EDIT');
    if (permissionError) {
      return NextResponse.json(
        { error: permissionError.error },
        { status: permissionError.status }
      );
    }

    const body = await request.json();
    const { imageIds } = body;

    if (!imageIds || !Array.isArray(imageIds)) {
      return NextResponse.json(
        { error: 'Se requiere un array de imageIds' },
        { status: 400 }
      );
    }

    // Verificar que el producto existe y pertenece al tenant
    const product = await prisma.product.findFirst({
      where: {
        id: productId,
        tenantId: tenant.id,
        deletedAt: null,
      },
    });

    if (!product) {
      return NextResponse.json(
        { error: 'Producto no encontrado' },
        { status: 404 }
      );
    }

    // Verificar que todas las imágenes pertenecen al producto y al tenant
    const productImages = await prisma.productImage.findMany({
      where: {
        id: { in: imageIds },
        productId: productId,
        tenantId: tenant.id,
      },
    });

    if (productImages.length !== imageIds.length) {
      return NextResponse.json(
        { error: 'Una o más imágenes no pertenecen a este producto' },
        { status: 400 }
      );
    }

    // Actualizar posiciones en una transacción
    await prisma.$transaction(
      imageIds.map((imageId, index) =>
        prisma.productImage.update({
          where: { id: imageId },
          data: { position: index },
        })
      )
    );

    return NextResponse.json({ 
      success: true,
      message: 'Imágenes reordenadas correctamente'
    });
  } catch (error) {
    console.error('Error al reordenar imágenes:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor al reordenar las imágenes' },
      { status: 500 }
    );
  }
}

