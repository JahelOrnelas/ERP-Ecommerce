import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getSessionFromRequest } from '@/lib/auth/session';

const prisma = new PrismaClient();

// GET /api/categories/[id]/children - Obtener hijos directos de una categoría
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const session = await getSessionFromRequest(request);
    let tenantId;

    if (!session?.tenantUser?.tenantId) {
      return NextResponse.json({ error: 'No autorizado - sesión requerida' }, { status: 401 });
    }
    tenantId = session.tenantUser.tenantId;

    // Verificar que la categoría padre existe y pertenece al tenant
    const parent = await prisma.category.findFirst({
      where: {
        id: id,
        tenantId,
      },
    });

    if (!parent) {
      return NextResponse.json(
        { success: false, error: 'Categoría no encontrada' },
        { status: 404 }
      );
    }

    // Obtener los hijos directos
    const children = await prisma.category.findMany({
      where: {
        tenantId,
        parentId: id,
      },
      orderBy: [{ position: 'asc' }, { name: 'asc' }],
      include: {
        _count: {
          select: {
            children: true,
            products: true,
          },
        },
      },
    });

    const childrenWithMetadata = children.map((cat) => ({
      ...cat,
      childrenCount: cat._count.children,
      productsCount: cat._count.products,
      hasChildren: cat._count.children > 0,
    }));

    return NextResponse.json({
      success: true,
      children: childrenWithMetadata,
    });
  } catch (error: any) {
    console.error('Error al obtener hijos de categoría:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al obtener hijos de categoría' },
      { status: 500 }
    );
  }
}

