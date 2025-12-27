import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getSessionFromRequest } from '@/lib/auth/session';

const prisma = new PrismaClient();

// PUT /api/characteristics/colors/[id] - Actualizar color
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
        { success: false, error: 'El nombre del color es requerido' },
        { status: 400 }
      );
    }

    if (name.trim().length < 2) {
      return NextResponse.json(
        { success: false, error: 'El nombre del color debe tener al menos 2 caracteres' },
        { status: 400 }
      );
    }

    if (name.trim().length > 50) {
      return NextResponse.json(
        { success: false, error: 'El nombre del color no puede exceder 50 caracteres' },
        { status: 400 }
      );
    }

    // Verificar que el color existe y pertenece al tenant
    const existingColor = await prisma.color.findFirst({
      where: { id, tenantId },
    });

    if (!existingColor) {
      return NextResponse.json(
        { success: false, error: 'Color no encontrado' },
        { status: 404 }
      );
    }

    // Verificar que no exista otro color con el mismo nombre
    const duplicateColor = await prisma.color.findFirst({
      where: {
        tenantId,
        name: name.trim(),
        id: { not: id }
      }
    });

    if (duplicateColor) {
      return NextResponse.json(
        { success: false, error: 'Ya existe un color con ese nombre' },
        { status: 400 }
      );
    }

    // Actualizar el color
    const updatedColor = await prisma.color.update({
      where: { id },
      data: {
        name: name.trim(),
      },
    });

    // Obtener el color completo con metadatos
    const finalColor = await prisma.color.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            productColors: true,
          },
        },
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Color actualizado exitosamente',
        color: {
          ...finalColor,
          productsCount: finalColor?._count.productColors || 0,
        },
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Error al actualizar color:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al actualizar color' },
      { status: 500 }
    );
  }
}

// DELETE /api/characteristics/colors/[id] - Eliminar color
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

    // Verificar que el color existe y pertenece al tenant
    const existingColor = await prisma.color.findFirst({
      where: { id, tenantId },
      include: {
        productColors: true
      }
    });

    if (!existingColor) {
      return NextResponse.json(
        { success: false, error: 'Color no encontrado' },
        { status: 404 }
      );
    }

    // Eliminar las relaciones producto-color (desvincular productos del color)
    await prisma.productColor.deleteMany({
      where: { colorId: id }
    });

    // Eliminar el color
    await prisma.color.delete({
      where: { id },
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Color eliminado exitosamente',
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Error al eliminar color:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al eliminar color' },
      { status: 500 }
    );
  }
}