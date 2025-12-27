import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getSessionFromRequest } from '@/lib/auth/session';

const prisma = new PrismaClient();

// GET /api/characteristics/colors - Listar todos los colores
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    let tenantId;

    if (!session?.tenantUser?.tenantId) {
      return NextResponse.json({ error: 'No autorizado - sesión requerida' }, { status: 401 });
    }
    tenantId = session.tenantUser.tenantId;

    const colors = await prisma.color.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: {
            productColors: true,
          },
        },
      },
    });

    const colorsWithMetadata = colors.map((color) => ({
      ...color,
      productsCount: color._count.productColors,
    }));

    return NextResponse.json({
      success: true,
      colors: colorsWithMetadata,
    });
  } catch (error: any) {
    console.error('Error al listar colores:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al listar colores' },
      { status: 500 }
    );
  }
}

// POST /api/characteristics/colors - Crear nuevo color
export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    let tenantId;

    if (!session?.tenantUser?.tenantId) {
      return NextResponse.json({ error: 'No autorizado - sesión requerida' }, { status: 401 });
    }
    tenantId = session.tenantUser.tenantId;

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

    if (name.trim().length > 100) {
      return NextResponse.json(
        { success: false, error: 'El nombre del color no puede exceder 100 caracteres' },
        { status: 400 }
      );
    }

    // Verificar que el color no exista
    const existingColor = await prisma.color.findUnique({
      where: { tenantId_name: { tenantId, name: name.trim() } }
    });

    if (existingColor) {
      return NextResponse.json(
        { success: false, error: 'Ya existe un color con ese nombre' },
        { status: 400 }
      );
    }

    // Crear el color
    const color = await prisma.color.create({
      data: {
        tenantId,
        name: name.trim(),
      },
    });

    // Obtener el color completo con metadatos
    const createdColor = await prisma.color.findUnique({
      where: { id: color.id },
      include: {
        _count: {
          select: {
            productColors: true,
          },
        },
      },
    });

    console.log(`[COLOR CREATE] User: ${session?.tenantUser?.id || 'anonymous'}, Tenant: ${tenantId}, Color: ${createdColor?.id}, Name: ${name}`);

    return NextResponse.json(
      {
        success: true,
        message: 'Color creado exitosamente',
        color: {
          ...createdColor,
          productsCount: createdColor?._count.productColors || 0,
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Error al crear color:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al crear color' },
      { status: 500 }
    );
  }
}
