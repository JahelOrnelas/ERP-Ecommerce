import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getSessionFromRequest } from '@/lib/auth/session';

const prisma = new PrismaClient();

// PUT /api/characteristics/sizes/[id] - Actualizar medida
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSessionFromRequest(request);
    let tenantId;

    if (!session?.tenantUser?.tenantId) {
      return NextResponse.json({ error: 'No autorizado - sesión requerida' }, { status: 401 });
    }
    tenantId = session.tenantUser.tenantId;

    const { id } = await params;
    const body = await request.json();
    const { name } = body;

    // Validaciones
    if (!name || name.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: 'El nombre de la medida es requerido' },
        { status: 400 }
      );
    }

    if (name.trim().length < 1) {
      return NextResponse.json(
        { success: false, error: 'El nombre de la medida debe tener al menos 1 carácter' },
        { status: 400 }
      );
    }

    if (name.trim().length > 20) {
      return NextResponse.json(
        { success: false, error: 'El nombre de la medida no puede exceder 20 caracteres' },
        { status: 400 }
      );
    }

    // Verificar que la medida existe y pertenece al tenant
    const existingSize = await prisma.size.findFirst({
      where: { id, tenantId },
    });

    if (!existingSize) {
      return NextResponse.json(
        { success: false, error: 'Medida no encontrada' },
        { status: 404 }
      );
    }

    // Verificar que no exista otra medida con el mismo nombre
    const duplicateSize = await prisma.size.findFirst({
      where: {
        tenantId,
        name: name.trim(),
        id: { not: id }
      }
    });

    if (duplicateSize) {
      return NextResponse.json(
        { success: false, error: 'Ya existe una medida con ese nombre' },
        { status: 400 }
      );
    }

    // Actualizar la medida
    const updatedSize = await prisma.size.update({
      where: { id },
      data: {
        name: name.trim(),
      },
    });

    // Obtener la medida completa con metadatos
    const finalSize = await prisma.size.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            productSizes: true,
          },
        },
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Medida actualizada exitosamente',
        size: {
          ...finalSize,
          productsCount: finalSize?._count.productSizes || 0,
        },
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Error al actualizar medida:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al actualizar medida' },
      { status: 500 }
    );
  }
}

// DELETE /api/characteristics/sizes/[id] - Eliminar medida
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSessionFromRequest(request);
    let tenantId;

    if (!session?.tenantUser?.tenantId) {
      return NextResponse.json({ error: 'No autorizado - sesión requerida' }, { status: 401 });
    }
    tenantId = session.tenantUser.tenantId;

    const { id } = await params;

    // Verificar que la medida existe y pertenece al tenant
    const existingSize = await prisma.size.findFirst({
      where: { id, tenantId },
      include: {
        productSizes: true
      }
    });

    if (!existingSize) {
      return NextResponse.json(
        { success: false, error: 'Medida no encontrada' },
        { status: 404 }
      );
    }

    // Eliminar las relaciones producto-medida (desvincular productos de la medida)
    await prisma.productSize.deleteMany({
      where: { sizeId: id }
    });

    // Eliminar la medida
    await prisma.size.delete({
      where: { id },
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Medida eliminada exitosamente',
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Error al eliminar medida:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al eliminar medida' },
      { status: 500 }
    );
  }
}