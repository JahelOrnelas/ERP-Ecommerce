import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

interface CategoryNode {
  id: string;
  name: string;
  slug: string;
  depth: number;
  productCount: number;
  children: CategoryNode[];
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ subdomain: string }> }
) {
  try {
    const { subdomain } = await params;

    // Buscar el catálogo por subdominio
    const catalog = await prisma.onlineCatalog.findUnique({
      where: { subdomain: subdomain.toLowerCase() },
      select: { tenantId: true, isActive: true }
    });

    if (!catalog || !catalog.isActive) {
      return NextResponse.json(
        { error: 'Catálogo no encontrado o no activo' },
        { status: 404 }
      );
    }

    const tenantId = catalog.tenantId;

    // Obtener todas las categorías con conteo de productos
    const categories = await prisma.category.findMany({
      where: { tenantId },
      include: {
        _count: {
          select: {
            products: {
              where: {
                isActive: true,
                includeOnline: true,
                deletedAt: null
              }
            }
          }
        }
      },
      orderBy: [
        { depth: 'asc' },
        { position: 'asc' },
        { name: 'asc' }
      ]
    });

    // Crear un mapa de categorías para construcción eficiente del árbol
    const categoryMap = new Map<string, CategoryNode>();

    categories.forEach(cat => {
      categoryMap.set(cat.id, {
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        depth: cat.depth,
        productCount: cat._count.products,
        children: []
      });
    });

    // Construir el árbol jerárquico
    const rootCategories: CategoryNode[] = [];

    categories.forEach(cat => {
      const node = categoryMap.get(cat.id)!;

      if (cat.parentId) {
        const parent = categoryMap.get(cat.parentId);
        if (parent) {
          parent.children.push(node);
        }
      } else {
        rootCategories.push(node);
      }
    });

    // Función recursiva para agregar conteos de productos de subcategorías
    function aggregateProductCounts(node: CategoryNode): number {
      let total = node.productCount;

      if (node.children.length > 0) {
        for (const child of node.children) {
          total += aggregateProductCounts(child);
        }
      }

      // Actualizar el conteo con el total agregado
      node.productCount = total;
      return total;
    }

    // Agregar conteos de subcategorías a cada nodo
    rootCategories.forEach(root => aggregateProductCounts(root));

    return NextResponse.json({
      categories: rootCategories,
      totalCategories: categories.length
    });

  } catch (error) {
    console.error('Error en categories-tree:', error);
    return NextResponse.json(
      { error: 'Error al obtener árbol de categorías' },
      { status: 500 }
    );
  }
}

