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

const unidades = c_ClaveUnidad as ClaveUnidadItem[];

/**
 * Obtiene el nombre completo de una unidad SAT a partir de su clave
 * @param claveUnidad - Clave de la unidad (ej: "H87", "MTR", "KGM")
 * @returns Nombre de la unidad o null si no se encuentra
 */
export function getUnidadNombre(claveUnidad: string | null | undefined): string | null {
  if (!claveUnidad) {
    return null;
  }

  const unidad = unidades.find((u) => u.id === claveUnidad);
  return unidad?.nombre || null;
}

/**
 * Obtiene el símbolo de una unidad SAT a partir de su clave
 * @param claveUnidad - Clave de la unidad (ej: "H87", "MTR", "KGM")
 * @returns Símbolo de la unidad o null si no se encuentra o no tiene símbolo
 */
export function getUnidadSimbolo(claveUnidad: string | null | undefined): string | null {
  if (!claveUnidad) {
    return null;
  }

  const unidad = unidades.find((u) => u.id === claveUnidad);
  return unidad?.simbolo && unidad.simbolo.trim() !== '' ? unidad.simbolo : null;
}

/**
 * Obtiene toda la información de una unidad SAT a partir de su clave
 * @param claveUnidad - Clave de la unidad (ej: "H87", "MTR", "KGM")
 * @returns Objeto con la información completa de la unidad o null si no se encuentra
 */
export function getUnidadInfo(claveUnidad: string | null | undefined): ClaveUnidadItem | null {
  if (!claveUnidad) {
    return null;
  }

  const unidad = unidades.find((u) => u.id === claveUnidad);
  return unidad || null;
}

/**
 * Obtiene el nombre completo o el símbolo de una unidad, priorizando el nombre
 * @param claveUnidad - Clave de la unidad
 * @returns Nombre o símbolo de la unidad, o null si no se encuentra
 */
export function getUnidadDisplay(claveUnidad: string | null | undefined): string | null {
  const nombre = getUnidadNombre(claveUnidad);
  if (nombre) {
    return nombre;
  }

  const simbolo = getUnidadSimbolo(claveUnidad);
  if (simbolo) {
    return simbolo;
  }

  return claveUnidad || null;
}
