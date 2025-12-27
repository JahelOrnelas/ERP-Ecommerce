import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, requirePermission } from '@/lib/auth/session';
import { calculateStorageUsage } from '@/lib/plan-limits/check-limits';

/**
 * DELETE /api/products/images/[id] - Borrar una imagen de producto
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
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

    // Obtener la imagen y validar ownership
    const productImage = await prisma.productImage.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
      include: {
        product: {
          select: {
            id: true,
            sku: true,
          }
        }
      }
    });

    if (!productImage) {
      return NextResponse.json(
        { error: 'Imagen no encontrada' },
        { status: 404 }
      );
    }

    const imageUrl = productImage.imageUrl;

    // Eliminar archivo físico si es una URL local
    if (imageUrl && imageUrl.startsWith('/uploads/products/')) {
      try {
        const filePath = path.join(process.cwd(), 'public', imageUrl);
        
        // Verificar que el archivo existe y pertenece al tenant
        if (filePath.includes(tenant.id)) {
          await fs.unlink(filePath);
        }
      } catch (fileError: any) {
        // Si el archivo no existe, continuar (puede haber sido eliminado manualmente)
        if (fileError.code !== 'ENOENT') {
          console.error('Error al borrar archivo físico:', fileError);
          // No fallar si no se puede borrar el archivo, pero registrar el error
        }
      }
    }

    // Eliminar registro de la base de datos
    await prisma.productImage.delete({
      where: {
        id,
      },
    });

    // Nota: El cálculo de almacenamiento se actualizará automáticamente en la próxima verificación
    // ya que calculateStorageUsage lee los archivos del sistema de archivos

    return NextResponse.json({ 
      success: true,
      message: 'Imagen eliminada correctamente'
    });
  } catch (error) {
    console.error('Error al borrar imagen de producto:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor al borrar la imagen' },
      { status: 500 }
    );
  }
}

