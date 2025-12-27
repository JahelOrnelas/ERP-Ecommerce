import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest } from '@/lib/auth/session';

// PUT /api/characteristics/years/[id] - Actualizar año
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
    const { value, brandIds = [], modelIds = [] } = body;

    // Validaciones
    if (!value || value.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: 'El valor del año es requerido' },
        { status: 400 }
      );
    }

    if (value.trim().length < 4 || value.trim().length > 4) {
      return NextResponse.json(
        { success: false, error: 'El año debe tener 4 dígitos' },
        { status: 400 }
      );
    }

    // Verificar que el año existe y pertenece al tenant
    const existingYear = await prisma.year.findFirst({
      where: { id, tenantId },
    });

    if (!existingYear) {
      return NextResponse.json(
        { success: false, error: 'Año no encontrado' },
        { status: 404 }
      );
    }

    // Verificar que no exista otro año con el mismo valor
    const duplicateYear = await prisma.year.findFirst({
      where: {
        tenantId,
        value: value.trim(),
        id: { not: id }
      }
    });

    if (duplicateYear) {
      return NextResponse.json(
        { success: false, error: 'Ya existe un año con ese valor' },
        { status: 400 }
      );
    }

    // Actualizar el año
    const updatedYear = await prisma.year.update({
      where: { id },
      data: {
        value: value.trim(),
      },
    });

    // Eliminar relaciones existentes con marcas
    await prisma.yearBrand.deleteMany({
      where: { tenantId, yearId: id }
    });

    // Eliminar relaciones existentes con modelos
    await prisma.yearModel.deleteMany({
      where: { tenantId, yearId: id }
    });

    // Crear nuevas relaciones con marcas si se proporcionan
    if (brandIds.length > 0) {
      await prisma.yearBrand.createMany({
        data: brandIds.map((brandId: string) => ({
          tenantId,
          yearId: id,
          brandId,
        })),
      });
    }

    // Crear nuevas relaciones con modelos si se proporcionan
    if (modelIds.length > 0) {
      await prisma.yearModel.createMany({
        data: modelIds.map((modelId: string) => ({
          tenantId,
          yearId: id,
          modelId,
        })),
      });
    }

    // Obtener el año completo con metadatos
    const finalYear = await prisma.year.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            productYears: true,
            yearBrands: true,
            yearModels: true,
          },
        },
        yearBrands: {
          include: {
            brand: {
              select: { id: true, name: true }
            }
          }
        },
        yearModels: {
          include: {
            model: {
              select: { id: true, name: true, brand: { select: { name: true } } }
            }
          }
        }
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Año actualizado exitosamente',
        year: {
          ...finalYear,
          productsCount: finalYear?._count.productYears || 0,
          brandsCount: finalYear?._count.yearBrands || 0,
          modelsCount: finalYear?._count.yearModels || 0,
          relatedBrands: finalYear?.yearBrands.map(yb => yb.brand) || [],
          relatedModels: finalYear?.yearModels.map(ym => ym.model) || [],
        },
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Error al actualizar año:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al actualizar año' },
      { status: 500 }
    );
  }
}

// DELETE /api/characteristics/years/[id] - Eliminar año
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

    // Verificar que el año existe y pertenece al tenant
    const existingYear = await prisma.year.findFirst({
      where: { id, tenantId },
      include: {
        yearBrands: true,
        yearModels: true,
        productYears: true
      }
    });

    if (!existingYear) {
      return NextResponse.json(
        { success: false, error: 'Año no encontrado' },
        { status: 404 }
      );
    }

    // Eliminar las relaciones producto-año (desvincular productos del año)
    await prisma.productYear.deleteMany({
      where: { yearId: id }
    });

    // Eliminar primero las relaciones año-marca y año-modelo
    await prisma.yearBrand.deleteMany({
      where: { yearId: id }
    });
    await prisma.yearModel.deleteMany({
      where: { yearId: id }
    });

    // Eliminar el año
    await prisma.year.delete({
      where: { id },
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Año eliminado exitosamente',
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Error al eliminar año:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al eliminar año' },
      { status: 500 }
    );
  }
}