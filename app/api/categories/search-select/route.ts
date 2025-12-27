import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest } from '@/lib/auth/session';
import { getSessionFromRequest } from '@/lib/auth/session';

/**
 * Búsqueda fuzzy simple que busca en name y path
 */
function fuzzySearch(query: string, items: any[]): any[] {
  if (!query || query.trim().length === 0) {
    return items.slice(0, 50); // Limitar a 50 resultados por defecto
  }

  const searchTerm = query.toLowerCase().trim();
  const searchWords = searchTerm.split(/\s+/).filter(word => word.length > 0);

  // Calcular score para cada item
  const scoredItems = items.map(item => {
    let score = 0;

    // Buscar en nombre
    const nameLower = item.name.toLowerCase();
    if (nameLower === searchTerm) {
      score += 100;
    } else if (nameLower.startsWith(searchTerm)) {
      score += 80;
    } else if (nameLower.includes(searchTerm)) {
      score += 60;
    } else {
      // Buscar por palabras individuales
      const nameWords = nameLower.split(/\s+/);
      for (const word of searchWords) {
        if (nameWords.some(nw => nw.startsWith(word) || nw.includes(word))) {
          score += 40;
        }
      }
    }

    // Buscar en path
    if (item.path) {
      const pathLower = item.path.toLowerCase();
      if (pathLower.includes(searchTerm)) {
        score += 50;
      } else {
        for (const word of searchWords) {
          if (pathLower.includes(word)) {
            score += 20;
          }
        }
      }
    }

    return { item, score };
  });

  // Filtrar items con score > 0 y ordenar por score
  const filtered = scoredItems
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 50) // Limitar a 50 resultados
    .map(({ item }) => item);

  return filtered;
}

// GET /api/categories/search-select?search=...&leavesOnly=true
export async function GET(request: NextRequest) {
  try {
    // Intentar obtener tenant de getTenantFromRequest primero
    let tenant;
    try {
      tenant = await getTenantFromRequest(request);
    } catch {
      // Si falla, intentar con getSessionFromRequest
      const session = await getSessionFromRequest(request);
      if (!session?.tenantUser?.tenantId) {
        return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
      }
      tenant = { id: session.tenantUser.tenantId };
    }

    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const leavesOnly = searchParams.get('leavesOnly') === 'true';

    // Construir where clause
    const where: any = {
      tenantId: tenant.id,
    };

    if (leavesOnly) {
      where.isLeaf = true;
    }

    // Obtener todas las categorías (para búsqueda fuzzy en memoria)
    // En producción, podrías usar búsqueda fuzzy con pg_trgm en la BD
    const allCategories = await prisma.category.findMany({
      where,
      select: {
        id: true,
        name: true,
        path: true,
        depth: true,
      },
      orderBy: [{ depth: 'asc' }, { name: 'asc' }],
    });

    // Si no hay búsqueda, retornar las primeras 50
    let results: any[];
    if (!search || search.trim().length === 0) {
      results = allCategories.slice(0, 50);
    } else {
      results = fuzzySearch(search, allCategories);
    }

    // Formatear resultados para el componente SingleSelectSearch
    const options = results.map(item => ({
      value: item.id,
      label: item.name,
      path: item.path,
      depth: item.depth,
      // Badge será el nivel (depth + 1)
      badge: `Nivel ${item.depth + 1}`,
    }));

    return NextResponse.json({
      options,
      total: results.length,
    });
  } catch (error) {
    console.error('Error al buscar categorías:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
