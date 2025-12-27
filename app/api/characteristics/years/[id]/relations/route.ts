import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest } from '@/lib/auth/session';

// GET /api/characteristics/years/[id]/relations - Obtener relaciones de un año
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
    const type = searchParams.get('type'); // 'brands' o 'models'

    if (!type || !['brands', 'models'].includes(type)) {
      return NextResponse.json(
        { success: false, error: 'Tipo de relación requerido (brands o models)' },
        { status: 400 }
      );
    }

    // Verificar que el año existe
    const year = await prisma.year.findFirst({
      where: { id: params.id, tenantId },
    });

    if (!year) {
      return NextResponse.json(
        { success: false, error: 'Año no encontrado' },
        { status: 404 }
      );
    }

    if (type === 'brands') {
      const yearBrands = await prisma.yearBrand.findMany({
        where: { yearId: params.id, tenantId },
        include: {
          brand: {
            select: { id: true, name: true }
          }
        }
      });

      return NextResponse.json({
        success: true,
        relations: yearBrands.map(yb => yb.brand),
      });
    } else {
      const yearModels = await prisma.yearModel.findMany({
        where: { yearId: params.id, tenantId },
        include: {
          model: {
            select: {
              id: true,
              name: true,
              brand: {
                select: { id: true, name: true }
              }
            }
          }
        }
      });

      return NextResponse.json({
        success: true,
        relations: yearModels.map(ym => ym.model),
      });
    }
  } catch (error: any) {
    console.error('Error al obtener relaciones del año:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al obtener relaciones del año' },
      { status: 500 }
    );
  }
}

// POST /api/characteristics/years/[id]/relations - Crear relación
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
    const { type, relatedId } = body; // type: 'brand' o 'model', relatedId: id de la marca o modelo

    if (!type || !['brand', 'model'].includes(type)) {
      return NextResponse.json(
        { success: false, error: 'Tipo de relación requerido (brand o model)' },
        { status: 400 }
      );
    }

    if (!relatedId) {
      return NextResponse.json(
        { success: false, error: 'ID de la relación requerido' },
        { status: 400 }
      );
    }

    // Verificar que el año existe
    const year = await prisma.year.findFirst({
      where: { id: params.id, tenantId },
    });

    if (!year) {
      return NextResponse.json(
        { success: false, error: 'Año no encontrado' },
        { status: 404 }
      );
    }

    if (type === 'brand') {
      // Verificar que la marca existe
      const brand = await prisma.brand.findFirst({
        where: { id: relatedId, tenantId },
      });

      if (!brand) {
        return NextResponse.json(
          { success: false, error: 'Marca no encontrada' },
          { status: 404 }
        );
      }

      // Verificar que la relación no existe
      const existingRelation = await prisma.yearBrand.findUnique({
        where: { tenantId_yearId_brandId: { tenantId, yearId: params.id, brandId: relatedId } }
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
          yearId: params.id,
          brandId: relatedId,
        },
      });

      return NextResponse.json({
        success: true,
        message: 'Relación con marca creada exitosamente',
      });
    } else {
      // Verificar que el modelo existe
      const model = await prisma.model.findFirst({
        where: { id: relatedId, tenantId },
      });

      if (!model) {
        return NextResponse.json(
          { success: false, error: 'Modelo no encontrado' },
          { status: 404 }
        );
      }

      // Verificar que la relación no existe
      const existingRelation = await prisma.yearModel.findUnique({
        where: { tenantId_yearId_modelId: { tenantId, yearId: params.id, modelId: relatedId } }
      });

      if (existingRelation) {
        return NextResponse.json(
          { success: false, error: 'La relación ya existe' },
          { status: 400 }
        );
      }

      // Crear la relación
      await prisma.yearModel.create({
        data: {
          tenantId,
          yearId: params.id,
          modelId: relatedId,
        },
      });

      return NextResponse.json({
        success: true,
        message: 'Relación con modelo creada exitosamente',
      });
    }
  } catch (error: any) {
    console.error('Error al crear relación del año:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al crear relación del año' },
      { status: 500 }
    );
  }
}

// DELETE /api/characteristics/years/[id]/relations - Eliminar relación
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
    const type = searchParams.get('type'); // 'brand' o 'model'
    const relatedId = searchParams.get('relatedId'); // id de la marca o modelo

    if (!type || !['brand', 'model'].includes(type)) {
      return NextResponse.json(
        { success: false, error: 'Tipo de relación requerido (brand o model)' },
        { status: 400 }
      );
    }

    if (!relatedId) {
      return NextResponse.json(
        { success: false, error: 'ID de la relación requerido' },
        { status: 400 }
      );
    }

    // Verificar que el año existe
    const year = await prisma.year.findFirst({
      where: { id: params.id, tenantId },
    });

    if (!year) {
      return NextResponse.json(
        { success: false, error: 'Año no encontrado' },
        { status: 404 }
      );
    }

    if (type === 'brand') {
      // Eliminar la relación con la marca
      const deletedRelation = await prisma.yearBrand.deleteMany({
        where: {
          tenantId,
          yearId: params.id,
          brandId: relatedId,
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
        message: 'Relación con marca eliminada exitosamente',
      });
    } else {
      // Eliminar la relación con el modelo
      const deletedRelation = await prisma.yearModel.deleteMany({
        where: {
          tenantId,
          yearId: params.id,
          modelId: relatedId,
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
        message: 'Relación con modelo eliminada exitosamente',
      });
    }
  } catch (error: any) {
    console.error('Error al eliminar relación del año:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al eliminar relación del año' },
      { status: 500 }
    );
  }
}
