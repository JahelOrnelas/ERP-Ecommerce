import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest } from '@/lib/auth/session';

// GET /api/characteristics/years - Listar todos los años
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    let tenantId;

    if (!session?.tenantUser?.tenantId) {
      return NextResponse.json({ error: 'No autorizado - sesión requerida' }, { status: 401 });
    }
    tenantId = session.tenantUser.tenantId;

    const years = await prisma.year.findMany({
      where: { tenantId },
      orderBy: { value: 'desc' },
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

    const yearsWithMetadata = years.map((year) => ({
      ...year,
      productsCount: year._count.productYears,
      brandsCount: year._count.yearBrands,
      modelsCount: year._count.yearModels,
      relatedBrands: year.yearBrands.map(yb => yb.brand),
      relatedModels: year.yearModels.map(ym => ym.model),
    }));

    return NextResponse.json({
      success: true,
      years: yearsWithMetadata,
    });
  } catch (error: any) {
    console.error('Error al listar años:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al listar años' },
      { status: 500 }
    );
  }
}

// POST /api/characteristics/years - Crear nuevo año
export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    let tenantId;

    if (!session?.tenantUser?.tenantId) {
      return NextResponse.json({ error: 'No autorizado - sesión requerida' }, { status: 401 });
    }
    tenantId = session.tenantUser.tenantId;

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

    // Verificar que el año no exista
    const existingYear = await prisma.year.findUnique({
      where: { tenantId_value: { tenantId, value: value.trim() } }
    });

    if (existingYear) {
      return NextResponse.json(
        { success: false, error: 'Ya existe un año con ese valor' },
        { status: 400 }
      );
    }

    // Crear el año
    const year = await prisma.year.create({
      data: {
        tenantId,
        value: value.trim(),
      },
    });

    // Crear relaciones con marcas si se proporcionan
    if (brandIds.length > 0) {
      await prisma.yearBrand.createMany({
        data: brandIds.map((brandId: string) => ({
          tenantId,
          yearId: year.id,
          brandId,
        })),
      });
    }

    // Crear relaciones con modelos si se proporcionan
    if (modelIds.length > 0) {
      await prisma.yearModel.createMany({
        data: modelIds.map((modelId: string) => ({
          tenantId,
          yearId: year.id,
          modelId,
        })),
      });
    }

    // Obtener el año completo con metadatos
    const createdYear = await prisma.year.findUnique({
      where: { id: year.id },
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
        message: 'Año creado exitosamente',
        year: {
          ...createdYear,
          productsCount: createdYear?._count.productYears || 0,
          brandsCount: createdYear?._count.yearBrands || 0,
          modelsCount: createdYear?._count.yearModels || 0,
          relatedBrands: createdYear?.yearBrands.map(yb => yb.brand) || [],
          relatedModels: createdYear?.yearModels.map(ym => ym.model) || [],
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Error al crear año:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al crear año' },
      { status: 500 }
    );
  }
}
