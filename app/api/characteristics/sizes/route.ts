import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getSessionFromRequest } from '@/lib/auth/session';

const prisma = new PrismaClient();

// GET /api/characteristics/sizes - Listar todas las medidas
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    let tenantId;

    if (!session?.tenantUser?.tenantId) {
      return NextResponse.json({ error: 'No autorizado - sesión requerida' }, { status: 401 });
    }
    tenantId = session.tenantUser.tenantId;

    const sizes = await prisma.size.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: {
            productSizes: true,
          },
        },
      },
    });

    const sizesWithMetadata = sizes.map((size) => ({
      ...size,
      productsCount: size._count.productSizes,
    }));

    return NextResponse.json({
      success: true,
      sizes: sizesWithMetadata,
    });
  } catch (error: any) {
    console.error('Error al listar medidas:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al listar medidas' },
      { status: 500 }
    );
  }
}

// POST /api/characteristics/sizes - Crear nueva medida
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
        { success: false, error: 'El nombre de la medida es requerido' },
        { status: 400 }
      );
    }

    if (name.trim().length < 1) {
      return NextResponse.json(
        { success: false, error: 'El nombre de la medida debe tener al menos 1 carácter' },
        { status: 400 }
      );
    }

    if (name.trim().length > 50) {
      return NextResponse.json(
        { success: false, error: 'El nombre de la medida no puede exceder 50 caracteres' },
        { status: 400 }
      );
    }

    // Verificar que la medida no exista
    const existingSize = await prisma.size.findUnique({
      where: { tenantId_name: { tenantId, name: name.trim() } }
    });

    if (existingSize) {
      return NextResponse.json(
        { success: false, error: 'Ya existe una medida con ese nombre' },
        { status: 400 }
      );
    }

    // Crear la medida
    const size = await prisma.size.create({
      data: {
        tenantId,
        name: name.trim(),
      },
    });

    // Obtener la medida completa con metadatos
    const createdSize = await prisma.size.findUnique({
      where: { id: size.id },
      include: {
        _count: {
          select: {
            productSizes: true,
          },
        },
      },
    });

    console.log(`[SIZE CREATE] User: ${session?.tenantUser?.id || 'anonymous'}, Tenant: ${tenantId}, Size: ${createdSize?.id}, Name: ${name}`);

    return NextResponse.json(
      {
        success: true,
        message: 'Medida creada exitosamente',
        size: {
          ...createdSize,
          productsCount: createdSize?._count.productSizes || 0,
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Error al crear medida:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al crear medida' },
      { status: 500 }
    );
  }
}
