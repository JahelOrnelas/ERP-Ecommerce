import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getSessionFromRequest } from '@/lib/auth/session';

const prisma = new PrismaClient();

// PUT /api/characteristics/brands/[id] - Actualizar marca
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
    const { name, yearIds = [] } = body;

    // Validaciones
    if (!name || name.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: 'El nombre de la marca es requerido' },
        { status: 400 }
      );
    }

    if (name.trim().length < 2) {
      return NextResponse.json(
        { success: false, error: 'El nombre de la marca debe tener al menos 2 caracteres' },
        { status: 400 }
      );
    }

    if (name.trim().length > 100) {
      return NextResponse.json(
        { success: false, error: 'El nombre de la marca no puede exceder 100 caracteres' },
        { status: 400 }
      );
    }

    // Verificar que la marca existe y pertenece al tenant
    const existingBrand = await prisma.brand.findFirst({
      where: { id, tenantId },
    });

    if (!existingBrand) {
      return NextResponse.json(
        { success: false, error: 'Marca no encontrada' },
        { status: 404 }
      );
    }

    // Verificar que no exista otra marca con el mismo nombre
    const duplicateBrand = await prisma.brand.findFirst({
      where: {
        tenantId,
        name: name.trim(),
        id: { not: id }
      }
    });

    if (duplicateBrand) {
      return NextResponse.json(
        { success: false, error: 'Ya existe una marca con ese nombre' },
        { status: 400 }
      );
    }

    // Actualizar la marca
    const updatedBrand = await prisma.brand.update({
      where: { id },
      data: {
        name: name.trim(),
      },
    });

    // Eliminar relaciones existentes con años
    await prisma.yearBrand.deleteMany({
      where: { tenantId, brandId: id }
    });

    // Crear nuevas relaciones con años si se proporcionan
    if (yearIds.length > 0) {
      await prisma.yearBrand.createMany({
        data: yearIds.map((yearId: string) => ({
          tenantId,
          yearId,
          brandId: id,
        })),
      });
    }

    // Obtener la marca completa con metadatos
    const finalBrand = await prisma.brand.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            productBrands: true,
            models: true,
            yearBrands: true,
          },
        },
        yearBrands: {
          include: {
            year: {
              select: { id: true, value: true }
            }
          }
        },
        models: {
          select: { id: true, name: true }
        }
      },
    });

    console.log(`[BRAND UPDATE] User: ${session?.tenantUser?.id || 'anonymous'}, Tenant: ${tenantId}, Brand: ${id}, Name: ${name}`);

    return NextResponse.json(
      {
        success: true,
        message: 'Marca actualizada exitosamente',
        brand: {
          ...finalBrand,
          productsCount: finalBrand?._count.productBrands || 0,
          modelsCount: finalBrand?._count.models || 0,
          yearsCount: finalBrand?._count.yearBrands || 0,
          relatedYears: finalBrand?.yearBrands.map(yb => yb.year) || [],
          relatedModels: finalBrand?.models || [],
        },
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Error al actualizar marca:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al actualizar marca' },
      { status: 500 }
    );
  }
}

// DELETE /api/characteristics/brands/[id] - Eliminar marca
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

    // Verificar que la marca existe y pertenece al tenant
    const existingBrand = await prisma.brand.findFirst({
      where: { id, tenantId },
      include: {
        models: true,
        productBrands: true,
        yearBrands: true
      }
    });

    if (!existingBrand) {
      return NextResponse.json(
        { success: false, error: 'Marca no encontrada' },
        { status: 404 }
      );
    }

    // Eliminar las relaciones producto-marca (desvincular productos de la marca)
    await prisma.productBrand.deleteMany({
      where: { brandId: id }
    });

    // Eliminar primero las relaciones año-marca
    await prisma.yearBrand.deleteMany({
      where: { brandId: id }
    });

    // Desvincular modelos de la marca (poner brandId en null)
    await prisma.model.updateMany({
      where: { brandId: id },
      data: { brandId: null }
    });

    // Eliminar la marca
    await prisma.brand.delete({
      where: { id },
    });

    console.log(`[BRAND DELETE] User: ${session?.tenantUser?.id || 'anonymous'}, Tenant: ${tenantId}, Brand: ${id}`);

    return NextResponse.json(
      {
        success: true,
        message: 'Marca eliminada exitosamente',
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Error al eliminar marca:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al eliminar marca' },
      { status: 500 }
    );
  }
}