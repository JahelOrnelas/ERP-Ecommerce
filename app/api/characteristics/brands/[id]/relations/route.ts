import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getSessionFromRequest } from '@/lib/auth/session';

const prisma = new PrismaClient();

// GET /api/characteristics/brands/[id]/relations - Obtener relaciones de una marca
export async function GET(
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

    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type'); // 'years' o 'models'

    if (!type || !['years', 'models'].includes(type)) {
      return NextResponse.json(
        { success: false, error: 'Tipo de relación requerido (years o models)' },
        { status: 400 }
      );
    }

    // Verificar que la marca existe
    const brand = await prisma.brand.findFirst({
      where: { id: params.id, tenantId },
    });

    if (!brand) {
      return NextResponse.json(
        { success: false, error: 'Marca no encontrada' },
        { status: 404 }
      );
    }

    if (type === 'years') {
      const yearBrands = await prisma.yearBrand.findMany({
        where: { brandId: params.id, tenantId },
        include: {
          year: {
            select: { id: true, value: true }
          }
        }
      });

      return NextResponse.json({
        success: true,
        relations: yearBrands.map(yb => yb.year),
      });
    } else {
      const models = await prisma.model.findMany({
        where: { brandId: params.id, tenantId },
        select: {
          id: true,
          name: true,
          brand: {
            select: { id: true, name: true }
          }
        }
      });

      return NextResponse.json({
        success: true,
        relations: models,
      });
    }
  } catch (error: any) {
    console.error('Error al obtener relaciones de la marca:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al obtener relaciones de la marca' },
      { status: 500 }
    );
  }
}

// POST /api/characteristics/brands/[id]/relations - Crear relación
export async function POST(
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

    const body = await request.json();
    const { type, relatedId } = body; // type: 'year', relatedId: id del año

    if (!type || type !== 'year') {
      return NextResponse.json(
        { success: false, error: 'Tipo de relación requerido (year)' },
        { status: 400 }
      );
    }

    if (!relatedId) {
      return NextResponse.json(
        { success: false, error: 'ID de la relación requerido' },
        { status: 400 }
      );
    }

    // Verificar que la marca existe
    const brand = await prisma.brand.findFirst({
      where: { id: params.id, tenantId },
    });

    if (!brand) {
      return NextResponse.json(
        { success: false, error: 'Marca no encontrada' },
        { status: 404 }
      );
    }

    // Verificar que el año existe
    const year = await prisma.year.findFirst({
      where: { id: relatedId, tenantId },
    });

    if (!year) {
      return NextResponse.json(
        { success: false, error: 'Año no encontrado' },
        { status: 404 }
      );
    }

    // Verificar que la relación no existe
    const existingRelation = await prisma.yearBrand.findUnique({
      where: { tenantId_yearId_brandId: { tenantId, yearId: relatedId, brandId: params.id } }
    });

    if (existingRelation) {
      return NextResponse.json(
        { success: false, error: 'La relación ya existe' },
        { status: 400 }
      );
    }

    // Crear la relación
    await prisma.yearBrand.create({
      data: {
        tenantId,
        yearId: relatedId,
        brandId: params.id,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Relación con año creada exitosamente',
    });
  } catch (error: any) {
    console.error('Error al crear relación de la marca:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al crear relación de la marca' },
      { status: 500 }
    );
  }
}

// DELETE /api/characteristics/brands/[id]/relations - Eliminar relación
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

    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type'); // 'year'
    const relatedId = searchParams.get('relatedId'); // id del año

    if (!type || type !== 'year') {
      return NextResponse.json(
        { success: false, error: 'Tipo de relación requerido (year)' },
        { status: 400 }
      );
    }

    if (!relatedId) {
      return NextResponse.json(
        { success: false, error: 'ID de la relación requerido' },
        { status: 400 }
      );
    }

    // Verificar que la marca existe
    const brand = await prisma.brand.findFirst({
      where: { id: params.id, tenantId },
    });

    if (!brand) {
      return NextResponse.json(
        { success: false, error: 'Marca no encontrada' },
        { status: 404 }
      );
    }

    // Eliminar la relación con el año
    const deletedRelation = await prisma.yearBrand.deleteMany({
      where: {
        tenantId,
        yearId: relatedId,
        brandId: params.id,
      },
    });

    if (deletedRelation.count === 0) {
      return NextResponse.json(
        { success: false, error: 'Relación no encontrada' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Relación con año eliminada exitosamente',
    });
  } catch (error: any) {
    console.error('Error al eliminar relación de la marca:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al eliminar relación de la marca' },
      { status: 500 }
    );
  }
}
