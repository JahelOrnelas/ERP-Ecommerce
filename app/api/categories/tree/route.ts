import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getSessionFromRequest } from '@/lib/auth/session';

const prisma = new PrismaClient();

interface CategoryNode {
  id: string;
  name: string;
  slug: string;
  path: string;
  depth: number;
  position: number;
  isLeaf: boolean;
  childrenCount: number;
  productsCount: number;
  hasChildren: boolean;
  children?: CategoryNode[];
}

// Función recursiva para construir el árbol
async function buildTree(
  parentId: string | null,
  tenantId: string,
  currentDepth: number,
  maxDepth: number | null
): Promise<CategoryNode[]> {
  // Si llegamos al máximo de profundidad, no cargar más niveles
  if (maxDepth !== null && currentDepth > maxDepth) {
    return [];
  }

  const categories = await prisma.category.findMany({
    where: {
      tenantId,
      parentId: parentId,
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

  const nodes: CategoryNode[] = [];

  for (const cat of categories) {
    const node: CategoryNode = {
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      path: cat.path,
      depth: cat.depth,
      position: cat.position,
      isLeaf: cat.isLeaf,
      childrenCount: cat._count.children,
      productsCount: cat._count.products,
      hasChildren: cat._count.children > 0,
    };

    // Cargar hijos recursivamente si no es hoja y no excedemos maxDepth
    if (cat._count.children > 0) {
      node.children = await buildTree(cat.id, tenantId, currentDepth + 1, maxDepth);
    }

    nodes.push(node);
  }

  return nodes;
}

// GET /api/categories/tree - Obtener árbol completo o parcial
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session?.tenantUser?.tenantId) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const rootId = searchParams.get('rootId');
    const maxDepthParam = searchParams.get('maxDepth');
    const maxDepth = maxDepthParam ? parseInt(maxDepthParam) : null;

    const tenantId = session.tenantUser.tenantId;

    // Si se especifica rootId, verificar que existe
    if (rootId) {
      const rootCategory = await prisma.category.findFirst({
        where: {
          id: rootId,
          tenantId,
        },
      });

      if (!rootCategory) {
        return NextResponse.json(
          { success: false, error: 'Categoría raíz no encontrada' },
          { status: 404 }
        );
      }
    }

    // Construir el árbol
    const tree = await buildTree(rootId || null, tenantId, 0, maxDepth);

    return NextResponse.json({
      success: true,
      tree,
    });
  } catch (error: any) {
    console.error('Error al obtener árbol de categorías:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al obtener árbol de categorías' },
      { status: 500 }
    );
  }
}

