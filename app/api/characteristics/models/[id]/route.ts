import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getSessionFromRequest } from '@/lib/auth/session';

const prisma = new PrismaClient();

// PUT /api/characteristics/models/[id] - Actualizar modelo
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
    const { name, brandId, yearIds = [] } = body;

    // Validaciones
    if (!name || name.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: 'El nombre del modelo es requerido' },
        { status: 400 }
      );
    }

    if (name.trim().length < 2) {
      return NextResponse.json(
        { success: false, error: 'El nombre del modelo debe tener al menos 2 caracteres' },
        { status: 400 }
      );
    }

    if (name.trim().length > 100) {
      return NextResponse.json(
        { success: false, error: 'El nombre del modelo no puede exceder 100 caracteres' },
        { status: 400 }
      );
    }

    if (!brandId) {
      return NextResponse.json(
        { success: false, error: 'La marca es requerida' },
        { status: 400 }
      );
    }

    // Verificar que el modelo existe y pertenece al tenant
    const existingModel = await prisma.model.findFirst({
      where: { id, tenantId },
    });

    if (!existingModel) {
      return NextResponse.json(
        { success: false, error: 'Modelo no encontrado' },
        { status: 404 }
      );
    }

    // Verificar que la marca existe
    const brand = await prisma.brand.findFirst({
      where: { id: brandId, tenantId },
    });

    if (!brand) {
      return NextResponse.json(
        { success: false, error: 'Marca no encontrada' },
        { status: 404 }
      );
    }

    // Verificar que no exista otro modelo con el mismo nombre para esta marca
    const duplicateModel = await prisma.model.findFirst({
      where: {
        tenantId,
        name: name.trim(),
        brandId,
        id: { not: id }
      }
    });

    if (duplicateModel) {
      return NextResponse.json(
        { success: false, error: 'Ya existe un modelo con ese nombre para esta marca' },
        { status: 400 }
      );
    }

    // Actualizar el modelo
    const updatedModel = await prisma.model.update({
      where: { id },
      data: {
        name: name.trim(),
        brandId,
      },
    });

    // Eliminar relaciones existentes con años
    await prisma.yearModel.deleteMany({
      where: { tenantId, modelId: id }
    });

    // Crear nuevas relaciones con años si se proporcionan
    if (yearIds.length > 0) {
      await prisma.yearModel.createMany({
        data: yearIds.map((yearId: string) => ({
          tenantId,
          yearId,
          modelId: id,
        })),
      });
    }

    // Obtener el modelo completo con metadatos
    const finalModel = await prisma.model.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            productModels: true,
            yearModels: true,
          },
        },
        brand: {
          select: { id: true, name: true }
        },
        yearModels: {
          include: {
            year: {
              select: { id: true, value: true }
            }
          }
        }
      },
    });

    console.log(`[MODEL UPDATE] User: ${session?.tenantUser?.id || 'anonymous'}, Tenant: ${tenantId}, Model: ${id}, Name: ${name}`);

    return NextResponse.json(
      {
        success: true,
        message: 'Modelo actualizado exitosamente',
        model: {
          ...finalModel,
          productsCount: finalModel?._count.productModels || 0,
          yearsCount: finalModel?._count.yearModels || 0,
          relatedYears: finalModel?.yearModels.map(ym => ym.year) || [],
        },
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Error al actualizar modelo:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al actualizar modelo' },
      { status: 500 }
    );
  }
}

// DELETE /api/characteristics/models/[id] - Eliminar modelo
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

    // Verificar que el modelo existe y pertenece al tenant
    const existingModel = await prisma.model.findFirst({
      where: { id, tenantId },
      include: {
        yearModels: true,
        productModels: true
      }
    });

    if (!existingModel) {
      return NextResponse.json(
        { success: false, error: 'Modelo no encontrado' },
        { status: 404 }
      );
    }

    // Eliminar las relaciones producto-modelo (desvincular productos del modelo)
    await prisma.productModel.deleteMany({
      where: { modelId: id }
    });

    // Eliminar primero las relaciones año-modelo
    await prisma.yearModel.deleteMany({
      where: { modelId: id }
    });

    // Eliminar el modelo
    await prisma.model.delete({
      where: { id },
    });

    console.log(`[MODEL DELETE] User: ${session?.tenantUser?.id || 'anonymous'}, Tenant: ${tenantId}, Model: ${id}`);

    return NextResponse.json(
      {
        success: true,
        message: 'Modelo eliminado exitosamente',
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Error al eliminar modelo:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al eliminar modelo' },
      { status: 500 }
    );
  }
}
