import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getSessionFromRequest } from '@/lib/auth/session';

const prisma = new PrismaClient();

// GET /api/characteristics/brands - Listar todas las marcas
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    let tenantId;

    if (!session?.tenantUser?.tenantId) {
      return NextResponse.json({ error: 'No autorizado - sesión requerida' }, { status: 401 });
    }
    tenantId = session.tenantUser.tenantId;

    const brands = await prisma.brand.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' },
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

    const brandsWithMetadata = brands.map((brand) => ({
      ...brand,
      productsCount: brand._count.productBrands,
      modelsCount: brand._count.models,
      yearsCount: brand._count.yearBrands,
      relatedYears: brand.yearBrands.map(yb => yb.year),
      relatedModels: brand.models,
    }));

    return NextResponse.json({
      success: true,
      brands: brandsWithMetadata,
    });
  } catch (error: any) {
    console.error('Error al listar marcas:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al listar marcas' },
      { status: 500 }
    );
  }
}

// POST /api/characteristics/brands - Crear nueva marca
export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    let tenantId;

    if (!session?.tenantUser?.tenantId) {
      return NextResponse.json({ error: 'No autorizado - sesión requerida' }, { status: 401 });
    }
    tenantId = session.tenantUser.tenantId;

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

    // Verificar que la marca no exista
    const existingBrand = await prisma.brand.findUnique({
      where: { tenantId_name: { tenantId, name: name.trim() } }
    });

    if (existingBrand) {
      return NextResponse.json(
        { success: false, error: 'Ya existe una marca con ese nombre' },
        { status: 400 }
      );
    }

    // Crear la marca
    const brand = await prisma.brand.create({
      data: {
        tenantId,
        name: name.trim(),
      },
    });

    // Crear relaciones con años si se proporcionan
    if (yearIds.length > 0) {
      await prisma.yearBrand.createMany({
        data: yearIds.map((yearId: string) => ({
          tenantId,
          yearId,
          brandId: brand.id,
        })),
      });
    }

    // Obtener la marca completa con metadatos
    const createdBrand = await prisma.brand.findUnique({
      where: { id: brand.id },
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

    console.log(`[BRAND CREATE] User: ${session?.tenantUser?.id || 'anonymous'}, Tenant: ${tenantId}, Brand: ${createdBrand?.id}, Name: ${name}`);

    return NextResponse.json(
      {
        success: true,
        message: 'Marca creada exitosamente',
        brand: {
          ...createdBrand,
          productsCount: createdBrand?._count.productBrands || 0,
          modelsCount: createdBrand?._count.models || 0,
          yearsCount: createdBrand?._count.yearBrands || 0,
          relatedYears: createdBrand?.yearBrands.map(yb => yb.year) || [],
          relatedModels: createdBrand?.models || [],
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Error al crear marca:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al crear marca' },
      { status: 500 }
    );
  }
}
