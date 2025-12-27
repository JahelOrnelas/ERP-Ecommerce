import { NextRequest, NextResponse } from 'next/server';
import c_ClaveProdServ from '@/lib/billing/json/c_ClaveProdServ.json';

interface ClaveProdServItem {
  id: string;
  descripcion: string;
  incluirIVATrasladado: string;
  incluirIEPSTrasladado: string;
  complementoQueDebeIncluir: string;
  fechaInicioVigencia: string;
  fechaFinVigencia: string;
  estimuloFranjaFronteriza: string;
  palabrasSimilares: string;
}

/**
 * Búsqueda fuzzy simple que busca en id, descripcion y palabrasSimilares
 */
function fuzzySearch(query: string, items: ClaveProdServItem[]): ClaveProdServItem[] {
  if (!query || query.trim().length === 0) {
    return items.slice(0, 50); // Limitar a 50 resultados por defecto
  }

  const searchTerm = query.toLowerCase().trim();
  const searchWords = searchTerm.split(/\s+/).filter(word => word.length > 0);

  // Calcular score para cada item
  const scoredItems = items.map(item => {
    let score = 0;

    // Buscar en id (exact match tiene mayor peso)
    const idLower = item.id.toLowerCase();
    if (idLower === searchTerm) {
      score += 100;
    } else if (idLower.startsWith(searchTerm)) {
      score += 80;
    } else if (idLower.includes(searchTerm)) {
      score += 60;
    }

    // Buscar en descripción
    const descLower = item.descripcion.toLowerCase();
    if (descLower === searchTerm) {
      score += 90;
    } else if (descLower.startsWith(searchTerm)) {
      score += 70;
    } else if (descLower.includes(searchTerm)) {
      score += 50;
    } else {
      // Buscar por palabras individuales
      const descWords = descLower.split(/\s+/);
      for (const word of searchWords) {
        if (descWords.some(dw => dw.startsWith(word) || dw.includes(word))) {
          score += 30;
        }
      }
    }

    // Buscar en palabras similares
    if (item.palabrasSimilares) {
      const palabrasLower = item.palabrasSimilares.toLowerCase();
      if (palabrasLower.includes(searchTerm)) {
        score += 40;
      } else {
        for (const word of searchWords) {
          if (palabrasLower.includes(word)) {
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

// GET /api/billing/clave-sat?search=...
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';

    const claves = c_ClaveProdServ as ClaveProdServItem[];

    // Si no hay búsqueda, retornar las primeras 50
    let results: ClaveProdServItem[];
    if (!search || search.trim().length === 0) {
      results = claves.slice(0, 50);
    } else {
      results = fuzzySearch(search, claves);
    }

    // Formatear resultados para el componente SingleSelectSearch
    const options = results.map(item => ({
      value: item.id,
      label: item.descripcion,
      code: item.id,
      subLabel: item.palabrasSimilares || undefined,
    }));

    return NextResponse.json({
      options,
      total: results.length,
    });
  } catch (error) {
    console.error('Error al buscar claves SAT:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
