/**
 * Lógica de auto-mapeo de headers de archivos a campos internos del producto
 * Incluye normalización de texto, diccionario de sinónimos y cálculo de similitud
 */

import { PRODUCT_IMPORT_SCHEMA, ProductImportField } from './product-import-schema';

/**
 * Umbral de confianza por defecto para el auto-mapeo
 * Los headers con score menor a este valor no se mapean automáticamente
 */
export const DEFAULT_CONFIDENCE_THRESHOLD = 0.7;

/**
 * Diccionario de sinónimos por campo
 * Para cada campo interno, lista de posibles nombres de columna en español e inglés
 */
export const FIELD_SYNONYMS: Record<string, string[]> = {
  sku: [
    'sku',
    'codigo',
    'código',
    'code',
    'product code',
    'codigo producto',
    'código producto',
    'clave',
    'clave sku',
    'clave producto',
    'ref',
    'referencia',
    'reference',
    'item',
    'item code',
    'part number',
    'numero de parte',
    'número de parte',
  ],
  name: [
    'name',
    'nombre',
    'product name',
    'nombre producto',
    'nombre del producto',
    'descripcion corta',
    'descripción corta',
    'titulo',
    'título',
    'title',
    'producto',
    'product',
    'articulo',
    'artículo',
  ],
  description: [
    'description',
    'descripcion',
    'descripción',
    'product description',
    'descripcion producto',
    'descripción producto',
    'descripcion larga',
    'descripción larga',
    'detalle',
    'detalles',
    'details',
    'info',
    'informacion',
    'información',
  ],
  cost: [
    'cost',
    'costo',
    'unit cost',
    'costo unitario',
    'costo de compra',
    'purchase cost',
    'precio compra',
    'precio de compra',
    'buy price',
    'costo adquisicion',
    'costo adquisición',
  ],
  price: [
    'price',
    'precio',
    'unit price',
    'precio unitario',
    'precio venta',
    'precio de venta',
    'sale price',
    'sell price',
    'selling price',
    'pvp',
    'precio publico',
    'precio público',
    'retail price',
  ],
  barcode: [
    'barcode',
    'codigo de barras',
    'código de barras',
    'bar code',
    'ean',
    'ean13',
    'ean-13',
    'upc',
    'gtin',
    'codigo barra',
    'código barra',
  ],
  isActive: [
    'active',
    'activo',
    'is active',
    'esta activo',
    'está activo',
    'status',
    'estado',
    'enabled',
    'habilitado',
    'disponible',
    'available',
  ],
  hasTax: [
    'tax',
    'impuesto',
    'has tax',
    'tiene impuesto',
    'iva',
    'aplica iva',
    'con iva',
    'gravado',
    'taxable',
  ],
  weight: [
    'weight',
    'peso',
    'peso kg',
    'peso en kg',
    'weight kg',
    'kilogramos',
    'kilos',
    'kg',
  ],
  ivaRate: [
    'iva rate',
    'tasa iva',
    'iva',
    'porcentaje iva',
    '% iva',
    'iva %',
    'tasa de iva',
    'impuesto iva',
  ],
  iepsRate: [
    'ieps rate',
    'tasa ieps',
    'ieps',
    'porcentaje ieps',
    '% ieps',
    'ieps %',
    'tasa de ieps',
    'impuesto ieps',
  ],
  category: [
    'category',
    'categoria',
    'categoría',
    'categoria producto',
    'categoría producto',
    'product category',
    'tipo',
    'tipo producto',
  ],
  brand: [
    'brand',
    'marca',
    'marcas',
    'product brand',
    'marca producto',
    'fabricante',
    'manufacturer',
  ],
  model: [
    'model',
    'modelo',
    'modelos',
    'product model',
    'modelo producto',
    'version',
    'versión',
  ],
  year: [
    'year',
    'año',
    'años',
    'ano',
    'anos',
    'product year',
    'año producto',
    'modelo año',
  ],
  color: [
    'color',
    'colores',
    'product color',
    'color producto',
    'tono',
    'tonos',
  ],
  size: [
    'size',
    'talla',
    'tallas',
    'tamaño',
    'tamaños',
    'tamano',
    'tamanos',
    'product size',
    'talla producto',
    'medida',
    'medidas',
  ],
  includeOnline: [
    'include online',
    'incluir online',
    'online',
    'catalogo online',
    'catálogo online',
    'catalog online',
    'visible online',
    'publico online',
    'público online',
  ],
};

/**
 * Normaliza un texto para comparación:
 * - Convierte a minúsculas
 * - Elimina acentos/diacríticos
 * - Elimina espacios extra
 * - Elimina caracteres especiales
 */
export function normalizeText(text: string): string {
  if (!text || typeof text !== 'string') return '';
  
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Elimina acentos
    .replace(/[^a-z0-9\s]/g, ' ') // Reemplaza caracteres especiales por espacio
    .replace(/\s+/g, ' ') // Elimina espacios múltiples
    .trim();
}

/**
 * Calcula la similitud de Levenshtein normalizada entre dos strings
 * Retorna un valor entre 0 (totalmente diferentes) y 1 (idénticos)
 */
export function calculateLevenshteinSimilarity(str1: string, str2: string): number {
  const s1 = normalizeText(str1);
  const s2 = normalizeText(str2);
  
  if (s1 === s2) return 1;
  if (s1.length === 0 || s2.length === 0) return 0;
  
  // Matriz de distancia de Levenshtein
  const matrix: number[][] = [];
  
  for (let i = 0; i <= s1.length; i++) {
    matrix[i] = [i];
  }
  
  for (let j = 0; j <= s2.length; j++) {
    matrix[0][j] = j;
  }
  
  for (let i = 1; i <= s1.length; i++) {
    for (let j = 1; j <= s2.length; j++) {
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,      // Eliminación
        matrix[i][j - 1] + 1,      // Inserción
        matrix[i - 1][j - 1] + cost // Sustitución
      );
    }
  }
  
  const maxLength = Math.max(s1.length, s2.length);
  const distance = matrix[s1.length][s2.length];
  
  return 1 - (distance / maxLength);
}

/**
 * Calcula un score de similitud compuesto entre un header y un sinónimo
 * Usa múltiples métricas:
 * - Coincidencia exacta: 1.0
 * - Contiene/empieza con: 0.8-0.9
 * - Similitud de Levenshtein
 */
export function calculateSimilarity(header: string, synonym: string): number {
  const normalizedHeader = normalizeText(header);
  const normalizedSynonym = normalizeText(synonym);
  
  // Coincidencia exacta
  if (normalizedHeader === normalizedSynonym) {
    return 1.0;
  }
  
  // Si uno contiene al otro completamente
  if (normalizedHeader.includes(normalizedSynonym) || normalizedSynonym.includes(normalizedHeader)) {
    // Bonus si empieza con el sinónimo (muy probable que sea correcto)
    if (normalizedHeader.startsWith(normalizedSynonym) || normalizedSynonym.startsWith(normalizedHeader)) {
      return 0.9;
    }
    // Si contiene pero no empieza, aún es probable
    return 0.8;
  }
  
  // Verificar si las palabras clave coinciden (split por espacios)
  const headerWords = normalizedHeader.split(/\s+/).filter(w => w.length > 2);
  const synonymWords = normalizedSynonym.split(/\s+/).filter(w => w.length > 2);
  
  if (headerWords.length > 0 && synonymWords.length > 0) {
    // Si todas las palabras del sinónimo están en el header o viceversa
    const allWordsMatch = synonymWords.every(word => 
      headerWords.some(hw => hw.includes(word) || word.includes(hw))
    ) || headerWords.every(word => 
      synonymWords.some(sw => sw.includes(word) || word.includes(sw))
    );
    
    if (allWordsMatch) {
      return 0.7;
    }
    
    // Si al menos la mitad de las palabras coinciden
    const matchingWords = synonymWords.filter(word => 
      headerWords.some(hw => hw.includes(word) || word.includes(hw))
    ).length;
    
    if (matchingWords >= Math.ceil(synonymWords.length / 2)) {
      return 0.6;
    }
  }
  
  // Similitud de Levenshtein como último recurso
  const levenshteinScore = calculateLevenshteinSimilarity(normalizedHeader, normalizedSynonym);
  
  // Si la similitud de Levenshtein es alta, darle un boost
  if (levenshteinScore > 0.6) {
    return Math.max(levenshteinScore, 0.65);
  }
  
  return levenshteinScore;
}

/**
 * Resultado del mapeo de un header individual
 */
export interface HeaderMappingResult {
  /** Header original del archivo */
  header: string;
  /** Índice de la columna en el archivo */
  columnIndex: number;
  /** Campo interno sugerido (null si no hay sugerencia confiable) */
  suggestedField: string | null;
  /** Score de confianza del mapeo (0-1) */
  confidence: number;
  /** Todos los campos posibles con sus scores */
  allMatches: Array<{
    field: string;
    score: number;
  }>;
}

/**
 * Resultado completo del auto-mapeo de headers
 */
export interface AutoMapResult {
  /** Mapeo propuesto: índice de columna -> clave de campo */
  mapping: Record<number, string>;
  /** Detalle de cada header analizado */
  headerResults: HeaderMappingResult[];
  /** Headers que no pudieron mapearse automáticamente */
  unmappedHeaders: string[];
  /** Campos requeridos sin mapear */
  missingRequiredFields: string[];
}

/**
 * Analiza un header individual y encuentra el mejor campo coincidente
 */
export function analyzeHeader(
  header: string,
  columnIndex: number,
  availableFields: string[],
  threshold: number = DEFAULT_CONFIDENCE_THRESHOLD
): HeaderMappingResult {
  const allMatches: Array<{ field: string; score: number }> = [];
  
  for (const fieldKey of availableFields) {
    const synonyms = FIELD_SYNONYMS[fieldKey] || [];
    let bestScore = 0;
    
    // Primero verificar el key directamente (puede ser que el header sea exactamente el key)
    const keyScore = calculateSimilarity(header, fieldKey);
    if (keyScore > bestScore) {
      bestScore = keyScore;
    }
    
    // Buscar la mejor coincidencia entre todos los sinónimos del campo
    for (const synonym of synonyms) {
      const score = calculateSimilarity(header, synonym);
      if (score > bestScore) {
        bestScore = score;
      }
    }
    
    // También verificar el label del campo del esquema
    const fieldSchema = PRODUCT_IMPORT_SCHEMA.find(f => f.key === fieldKey);
    if (fieldSchema) {
      const labelScore = calculateSimilarity(header, fieldSchema.label);
      if (labelScore > bestScore) {
        bestScore = labelScore;
      }
    }
    
    if (bestScore > 0) {
      allMatches.push({ field: fieldKey, score: bestScore });
    }
  }
  
  // Ordenar por score descendente
  allMatches.sort((a, b) => b.score - a.score);
  
  const bestMatch = allMatches[0];
  const suggestedField = bestMatch && bestMatch.score >= threshold ? bestMatch.field : null;
  
  return {
    header,
    columnIndex,
    suggestedField,
    confidence: bestMatch?.score || 0,
    allMatches,
  };
}

/**
 * Auto-mapea una lista de headers del archivo a campos internos del producto
 * 
 * @param headers Lista de headers del archivo
 * @param threshold Umbral de confianza mínimo para aceptar un mapeo
 * @param dynamicFields Campos dinámicos adicionales (precios y stocks)
 * @returns Resultado del auto-mapeo con mapeo propuesto y detalles
 */
export function autoMapHeaders(
  headers: string[],
  threshold: number = DEFAULT_CONFIDENCE_THRESHOLD,
  dynamicFields: Array<{ key: string; label: string; synonyms?: string[] }> = []
): AutoMapResult {
  const mapping: Record<number, string> = {};
  const headerResults: HeaderMappingResult[] = [];
  const unmappedHeaders: string[] = [];
  const mappedFields = new Set<string>();
  
  // Lista de todos los campos disponibles (básicos + dinámicos)
  const allFields = [
    ...PRODUCT_IMPORT_SCHEMA.map(f => f.key),
    ...dynamicFields.map(f => f.key)
  ];
  
  // Crear diccionario de sinónimos para campos dinámicos
  const dynamicSynonyms: Record<string, string[]> = {};
  dynamicFields.forEach(field => {
    const synonyms = field.synonyms || [];
    // Agregar el label exacto como primer sinónimo (máxima prioridad)
    synonyms.unshift(field.label.toLowerCase().trim());
    // Agregar sinónimos basados en el label
    const labelWords = normalizeText(field.label).split(/\s+/);
    synonyms.push(...labelWords.filter(w => w.length > 2));
    // Agregar variaciones comunes
    if (field.key.startsWith('price_')) {
      synonyms.push('precio', 'price', field.label.toLowerCase());
    } else if (field.key.startsWith('stock_')) {
      synonyms.push('stock', 'inventario', 'existencia', field.label.toLowerCase());
    }
    dynamicSynonyms[field.key] = [...new Set(synonyms)];
  });
  
  // Primera pasada: analizar todos los headers
  const analyses = headers.map((header, index) => {
    // Analizar con campos básicos primero
    const basicAnalysis = analyzeHeader(header, index, PRODUCT_IMPORT_SCHEMA.map(f => f.key), threshold);
    
    // Siempre analizar campos dinámicos también (pueden ser más específicos)
    let bestDynamicMatch: { field: string; score: number } | null = null;
    
    if (dynamicFields.length > 0) {
      for (const dynamicField of dynamicFields) {
        const synonyms = dynamicSynonyms[dynamicField.key] || [dynamicField.label];
        let bestScore = 0;
        
        // Limpiar header y label para comparación (eliminar espacios extra y normalizar)
        const cleanHeader = header.trim().replace(/\s+/g, ' ').toLowerCase();
        const cleanLabel = dynamicField.label.trim().replace(/\s+/g, ' ').toLowerCase();
        
        // Primero verificar coincidencia exacta (máxima prioridad)
        // Comparar tanto con espacios normalizados como sin espacios
        if (cleanHeader === cleanLabel) {
          bestScore = 1.0;
        } else {
          // También verificar sin espacios (por si hay diferencias de formato)
          const headerNoSpaces = cleanHeader.replace(/\s+/g, '');
          const labelNoSpaces = cleanLabel.replace(/\s+/g, '');
          if (headerNoSpaces === labelNoSpaces) {
            bestScore = 1.0;
          }
        }
        
        // Si no hay coincidencia exacta, continuar con otras comparaciones
        if (bestScore < 1.0) {
          // Comparar con el label completo normalizado (alta prioridad)
          const labelScore = calculateSimilarity(header, dynamicField.label);
          if (labelScore > bestScore) {
            bestScore = labelScore;
          }
          
          // Si el header contiene el label o viceversa (después de normalizar), darle un boost
          const normalizedHeader = normalizeText(header);
          const normalizedLabel = normalizeText(dynamicField.label);
          
          // Coincidencia exacta después de normalizar
          if (normalizedHeader === normalizedLabel) {
            bestScore = Math.max(bestScore, 1.0);
          } else if (normalizedHeader.includes(normalizedLabel) || normalizedLabel.includes(normalizedHeader)) {
            // Si uno contiene al otro completamente, boost alto
            if (normalizedHeader.startsWith(normalizedLabel) || normalizedLabel.startsWith(normalizedHeader)) {
              bestScore = Math.max(bestScore, 0.95); // Muy alto si empieza con
            } else {
              bestScore = Math.max(bestScore, 0.85); // Alto si contiene
            }
          }
          
          // Verificar si el header contiene palabras clave importantes del label
          // Por ejemplo: "Precio - Precio Público" debería coincidir con "Precio - Precio Público"
          const headerWords = cleanHeader.split(/\s+/).filter(w => w.length > 2);
          const labelWords = cleanLabel.split(/\s+/).filter(w => w.length > 2);
          
          if (labelWords.length > 0) {
            // Si todas las palabras importantes del label están en el header
            const allLabelWordsMatch = labelWords.every(lw => 
              headerWords.some(hw => hw === lw || hw.includes(lw) || lw.includes(hw))
            );
            
            if (allLabelWordsMatch && headerWords.length >= labelWords.length - 1) {
              // Si todas las palabras coinciden, dar un score muy alto
              bestScore = Math.max(bestScore, 0.9);
            }
          }
        }
        
        // Comparar con sinónimos
        for (const synonym of synonyms) {
          const score = calculateSimilarity(header, synonym);
          if (score > bestScore) {
            bestScore = score;
          }
        }
        
        if (bestScore > 0 && (!bestDynamicMatch || bestScore > bestDynamicMatch.score)) {
          bestDynamicMatch = { field: dynamicField.key, score: bestScore };
        }
      }
    }
    
    // Decidir qué match usar: preferir dinámico si tiene score alto o es exacto
    const basicScore = basicAnalysis.confidence;
    const dynamicScore = bestDynamicMatch?.score || 0;
    
    // PRIORIDAD 1: Si el dinámico tiene score perfecto (1.0) o muy alto (>= 0.85), usarlo siempre
    // Esto asegura que coincidencias exactas como "Precio - Precio Público" se detecten
    // Para campos dinámicos, usamos un threshold más bajo (0.7) para ser más permisivos
    const dynamicThreshold = Math.min(threshold, 0.7); // Threshold más bajo para dinámicos
    
    if (bestDynamicMatch && bestDynamicMatch.score >= dynamicThreshold) {
      // Si tiene score muy alto (>= 0.85) o es mejor que el básico, usarlo
      const isHighScore = bestDynamicMatch.score >= 0.85;
      const isBetterThanBasic = !basicAnalysis.suggestedField || bestDynamicMatch.score > basicScore;
      
      if (isHighScore || (isBetterThanBasic && bestDynamicMatch.score >= dynamicThreshold)) {
        return {
          header,
          columnIndex: index,
          suggestedField: bestDynamicMatch.field,
          confidence: bestDynamicMatch.score,
          allMatches: [...basicAnalysis.allMatches, bestDynamicMatch],
        };
      }
    }
    
    // PRIORIDAD 2: Si el básico tiene un match válido, comparar ambos
    if (basicAnalysis.suggestedField && basicScore >= threshold) {
      // Usar dinámico si:
      // 1. Tiene score >= threshold Y es mejor que el básico (aunque sea por poco)
      // 2. El básico es un campo genérico como "price" y el dinámico es más específico
      const isDynamicBetter = bestDynamicMatch && dynamicScore >= dynamicThreshold && dynamicScore > basicScore;
      const isBasicGeneric = basicAnalysis.suggestedField === 'price' && dynamicScore >= dynamicThreshold && dynamicScore > basicScore;
      
      if (isDynamicBetter || isBasicGeneric) {
        return {
          header,
          columnIndex: index,
          suggestedField: bestDynamicMatch!.field,
          confidence: bestDynamicMatch!.score,
          allMatches: [...basicAnalysis.allMatches, bestDynamicMatch!],
        };
      }
      
      // Si no, usar el básico
      return basicAnalysis;
    }
    
    // PRIORIDAD 3: Si el básico no tiene match válido, usar el dinámico si tiene score >= threshold
    if (bestDynamicMatch && bestDynamicMatch.score >= dynamicThreshold) {
      return {
        header,
        columnIndex: index,
        suggestedField: bestDynamicMatch.field,
        confidence: bestDynamicMatch.score,
        allMatches: [...basicAnalysis.allMatches, bestDynamicMatch],
      };
    }
    
    // Si ninguno tiene match válido, retornar el básico (que tendrá suggestedField = null)
    return basicAnalysis;
  });
  
  // Ordenar por score descendente para resolver conflictos
  // (si dos headers quieren el mismo campo, gana el de mayor score)
  const sortedAnalyses = [...analyses].sort((a, b) => b.confidence - a.confidence);
  
  // Segunda pasada: asignar mapeos evitando duplicados
  for (const analysis of sortedAnalyses) {
    if (analysis.suggestedField && !mappedFields.has(analysis.suggestedField)) {
      mapping[analysis.columnIndex] = analysis.suggestedField;
      mappedFields.add(analysis.suggestedField);
    }
  }
  
  // Construir resultados finales
  for (const analysis of analyses) {
    // Actualizar suggestedField basado en el mapeo final
    const finalSuggestedField = mapping[analysis.columnIndex] || null;
    
    headerResults.push({
      ...analysis,
      suggestedField: finalSuggestedField,
    });
    
    if (!finalSuggestedField) {
      unmappedHeaders.push(analysis.header);
    }
  }
  
  // Identificar campos requeridos sin mapear
  const requiredFields = PRODUCT_IMPORT_SCHEMA
    .filter(f => f.required)
    .map(f => f.key);
  
  const missingRequiredFields = requiredFields.filter(f => !mappedFields.has(f));
  
  return {
    mapping,
    headerResults,
    unmappedHeaders,
    missingRequiredFields,
  };
}

/**
 * Obtiene el esquema del campo para un key dado
 */
export function getFieldSchema(fieldKey: string): ProductImportField | undefined {
  return PRODUCT_IMPORT_SCHEMA.find(f => f.key === fieldKey);
}

/**
 * Verifica si un mapeo tiene todos los campos requeridos
 */
export function hasAllRequiredFields(mapping: Record<number, string>): boolean {
  const mappedFields = new Set(Object.values(mapping));
  const requiredFields = PRODUCT_IMPORT_SCHEMA.filter(f => f.required).map(f => f.key);
  
  return requiredFields.every(field => mappedFields.has(field));
}

/**
 * Obtiene los campos requeridos que faltan en un mapeo
 */
export function getMissingRequiredFields(mapping: Record<number, string>): string[] {
  const mappedFields = new Set(Object.values(mapping));
  const requiredFields = PRODUCT_IMPORT_SCHEMA.filter(f => f.required).map(f => f.key);
  
  return requiredFields.filter(field => !mappedFields.has(field));
}

