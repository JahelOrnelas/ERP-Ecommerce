import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getSessionFromRequest } from '@/lib/auth/session';

const prisma = new PrismaClient();

// GET /api/characteristics/models - Listar todos los modelos
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    let tenantId;

    if (!session?.tenantUser?.tenantId) {
      return NextResponse.json({ error: 'No autorizado - sesión requerida' }, { status: 401 });
    }
    tenantId = session.tenantUser.tenantId;

    const models = await prisma.model.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' },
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

    const modelsWithMetadata = models.map((model) => ({
      ...model,
      productsCount: model._count.productModels,
      yearsCount: model._count.yearModels,
      relatedYears: model.yearModels.map(ym => ym.year),
    }));

    return NextResponse.json({
      success: true,
      models: modelsWithMetadata,
    });
  } catch (error: any) {
    console.error('Error al listar modelos:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al listar modelos' },
      { status: 500 }
    );
  }
}

// POST /api/characteristics/models - Crear nuevo modelo
export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    let tenantId;

    if (!session?.tenantUser?.tenantId) {
      return NextResponse.json({ error: 'No autorizado - sesión requerida' }, { status: 401 });
    }
    tenantId = session.tenantUser.tenantId;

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

    // Verificar que el modelo no exista para esta marca
    const existingModel = await prisma.model.findUnique({
      where: { tenantId_name_brandId: { tenantId, name: name.trim(), brandId } }
    });

    if (existingModel) {
      return NextResponse.json(
        { success: false, error: 'Ya existe un modelo con ese nombre para esta marca' },
        { status: 400 }
      );
    }

    // Crear el modelo
    const model = await prisma.model.create({
      data: {
        tenantId,
        name: name.trim(),
        brandId,
      },
    });

    // Crear relaciones con años si se proporcionan
    if (yearIds.length > 0) {
      await prisma.yearModel.createMany({
        data: yearIds.map((yearId: string) => ({
          tenantId,
          yearId,
          modelId: model.id,
        })),
      });
    }

    // Obtener el modelo completo con metadatos
    const createdModel = await prisma.model.findUnique({
      where: { id: model.id },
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

    console.log(`[MODEL CREATE] User: ${session?.tenantUser?.id || 'anonymous'}, Tenant: ${tenantId}, Model: ${createdModel?.id}, Name: ${name}`);

    return NextResponse.json(
      {
        success: true,
        message: 'Modelo creado exitosamente',
        model: {
          ...createdModel,
          productsCount: createdModel?._count.productModels || 0,
          yearsCount: createdModel?._count.yearModels || 0,
          relatedYears: createdModel?.yearModels.map(ym => ym.year) || [],
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Error al crear modelo:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al crear modelo' },
      { status: 500 }
    );
  }
}
