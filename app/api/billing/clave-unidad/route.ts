import { NextRequest, NextResponse } from 'next/server';
import c_ClaveUnidad from '@/lib/billing/json/c_ClaveUnidad.json';

interface ClaveUnidadItem {
  id: string;
  nombre: string;
  descripcion: string;
  nota: string;
  fechaDeInicioDeVigencia: string;
  fechaDeFinDeVigencia: string;
  simbolo: string;
}

/**
 * Búsqueda fuzzy simple que busca en id, nombre, descripcion y simbolo
 */
function fuzzySearch(query: string, items: ClaveUnidadItem[]): ClaveUnidadItem[] {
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

    // Buscar en nombre
    const nombreLower = item.nombre.toLowerCase();
    if (nombreLower === searchTerm) {
      score += 90;
    } else if (nombreLower.startsWith(searchTerm)) {
      score += 70;
    } else if (nombreLower.includes(searchTerm)) {
      score += 50;
    } else {
      // Buscar por palabras individuales
      const nombreWords = nombreLower.split(/\s+/);
      for (const word of searchWords) {
        if (nombreWords.some(nw => nw.startsWith(word) || nw.includes(word))) {
          score += 30;
        }
      }
    }

    // Buscar en descripción
    if (item.descripcion) {
      const descLower = item.descripcion.toLowerCase();
      if (descLower.includes(searchTerm)) {
        score += 40;
      } else {
        for (const word of searchWords) {
          if (descLower.includes(word)) {
            score += 20;
          }
        }
      }
    }

    // Buscar en símbolo
    if (item.simbolo) {
      const simboloLower = item.simbolo.toLowerCase();
      if (simboloLower.includes(searchTerm)) {
        score += 35;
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

// GET /api/billing/clave-unidad?search=...
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';

    const unidades = c_ClaveUnidad as ClaveUnidadItem[];

    // Unidades comunes que se mostrarán por defecto (una de cada tipo, en orden de uso común)
    const commonUnidadIds = ['XUN', 'H87', 'XBX', 'LTR', 'MLT', 'CMT', 'MTR', 'KGM', 'GRM', 'E48'];

    let results: ClaveUnidadItem[];
    if (!search || search.trim().length === 0) {
      // Si no hay búsqueda, mostrar unidades comunes primero, luego otras
      const commonUnidades = unidades.filter(u => commonUnidadIds.includes(u.id));
      const otherUnidades = unidades.filter(u => !commonUnidadIds.includes(u.id));

      // Ordenar unidades comunes según el orden especificado
      const sortedCommon = commonUnidadIds
        .map(id => commonUnidades.find(u => u.id === id))
        .filter(Boolean) as ClaveUnidadItem[];

      // Combinar: comunes primero, luego otras (limitadas a completar 50 total)
      results = [...sortedCommon, ...otherUnidades.slice(0, 50 - sortedCommon.length)];
    } else {
      results = fuzzySearch(search, unidades);
    }

    // Formatear resultados para el componente SingleSelectSearch
    const options = results.map(item => ({
      value: item.id,
      label: item.nombre,
      code: item.id,
      subLabel: item.simbolo || undefined,
    }));

    return NextResponse.json({
      options,
      total: results.length,
    });
  } catch (error) {
    console.error('Error al buscar unidades SAT:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
