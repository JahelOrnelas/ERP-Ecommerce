import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getSessionFromRequest } from '@/lib/auth/session';
import { getBreadcrumbs } from '@/lib/categories/category-helpers';

const prisma = new PrismaClient();

// GET /api/categories/search - Buscar categorías por nombre o path
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    let tenantId;

    if (!session?.tenantUser?.tenantId) {
      return NextResponse.json({ error: 'No autorizado - sesión requerida' }, { status: 401 });
    }
    tenantId = session.tenantUser.tenantId;

    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q');

    if (!query || query.trim().length === 0) {
      return NextResponse.json({
        success: true,
        results: [],
      });
    }

    // tenantId ya está definido arriba

    // Buscar por nombre o path
    const categories = await prisma.category.findMany({
      where: {
        tenantId,
        OR: [
          {
            name: {
              contains: query,
              mode: 'insensitive',
            },
          },
          {
            path: {
              contains: query,
              mode: 'insensitive',
            },
          },
        ],
      },
      take: 20, // Límite de resultados
      orderBy: [{ depth: 'asc' }, { name: 'asc' }],
      include: {
        _count: {
          select: {
            children: true,
            products: true,
          },
        },
      },
    });

    // Agregar breadcrumbs a cada resultado
    const results = await Promise.all(
      categories.map(async (cat) => {
        const breadcrumbs = await getBreadcrumbs(cat.id);
        return {
          ...cat,
          childrenCount: cat._count.children,
          productsCount: cat._count.products,
          hasChildren: cat._count.children > 0,
          breadcrumbs,
        };
      })
    );

    return NextResponse.json({
      success: true,
      results,
    });
  } catch (error: any) {
    console.error('Error al buscar categorías:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al buscar categorías' },
      { status: 500 }
    );
  }
}

