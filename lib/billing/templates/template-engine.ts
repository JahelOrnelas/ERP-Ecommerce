/**
 * Motor de plantillas para generar HTML de facturas
 * Reemplaza variables en la plantilla HTML con datos del CFDI y configuración
 */

import { readFile } from 'fs/promises';
import { join } from 'path';
import type { Page } from 'puppeteer';
import type { CompleteInvoiceData, InvoiceConceptData } from '../types';

export interface TemplateConfig {
  primaryColor: string;
  logoUrl?: string | null;
  fontFamily: string;
  fontSizeHeader: number;
  fontSizeBody: number;
  textAlignment: 'left' | 'center' | 'right';
  layoutVariant: 'classic-vertical' | 'corporate-color' | 'two-columns' | 'global-extended';
  marginTop?: number;
  marginRight?: number;
  marginBottom?: number;
  marginLeft?: number;
  watermarkUrl?: string | null;
  watermarkOpacity?: number;
  watermarkPosition?: 'center' | 'repeat';
  lineHeight?: number;
}

/**
 * Carga la plantilla HTML desde el archivo correspondiente
 */
export async function loadTemplate(variant: TemplateConfig['layoutVariant']): Promise<string> {
  const templatePath = join(process.cwd(), 'lib', 'billing', 'templates', `${variant}.html`);
  return await readFile(templatePath, 'utf-8');
}

/**
 * Escapa caracteres HTML para prevenir inyección
 */
function escapeHtml(text: string | null | undefined): string {
  if (!text) return '';
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Formatea un número como moneda
 */
function formatCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined) return '0.00';
  return value.toFixed(2);
}

/**
 * Renderiza bloques condicionales {{#if variable}}...{{/if}}
 * Procesa múltiples veces para manejar condicionales anidados
 */
function renderConditionals(html: string, data: any): string {
  let result = html;
  let previousResult = '';
  let iterations = 0;
  const maxIterations = 10; // Prevenir loops infinitos

  // Procesar hasta que no haya más cambios o se alcance el máximo de iteraciones
  while (result !== previousResult && iterations < maxIterations) {
    previousResult = result;
    // Procesar bloques {{#if variable}}...{{/if}}
    const ifRegex = /\{\{#if\s+([^}]+)\}\}([\s\S]*?)\{\{\/if\}\}/g;

    result = result.replace(ifRegex, (match, variable, content) => {
      const value = getNestedValue(data, variable.trim());
      // Mostrar el contenido si el valor existe y no es falsy
      if (value && value !== '' && value !== 'null' && value !== 'undefined' && value !== false && value !== 0) {
        return content;
      }
      return '';
    });

    iterations++;
  }

  return result;
}

/**
 * Obtiene un valor anidado de un objeto usando notación de punto
 */
function getNestedValue(obj: any, path: string): any {
  return path.split('.').reduce((current, key) => current?.[key], obj);
}

/**
 * Renderiza loops {{#each array}}...{{/each}}
 */
function renderLoops(html: string, data: any): string {
  // Regex mejorado que maneja correctamente loops anidados y condicionales dentro del loop
  // Busca {{#each}} y luego encuentra el {{/each}} correspondiente contando los anidados
  const eachStartRegex = /\{\{#each\s+([^}]+)\}\}/g;

  let matchCount = 0;
  let result = html;
  let match;

  // Procesar todos los matches de {{#each}}
  while ((match = eachStartRegex.exec(html)) !== null) {
    matchCount++;
    const arrayPath = match[1].trim();
    const startIndex = match.index;
    const startLength = match[0].length;

    // Buscar el {{/each}} correspondiente, contando los anidados
    let depth = 1;
    let searchIndex = startIndex + startLength;
    let endIndex = -1;

    while (depth > 0 && searchIndex < html.length) {
      const nextEach = html.indexOf('{{#each', searchIndex);
      const nextEndEach = html.indexOf('{{/each}}', searchIndex);

      if (nextEndEach === -1) break;

      if (nextEach !== -1 && nextEach < nextEndEach) {
        depth++;
        searchIndex = nextEach + 7;
      } else {
        depth--;
        if (depth === 0) {
          endIndex = nextEndEach;
        } else {
          searchIndex = nextEndEach + 10;
        }
      }
    }

    if (endIndex === -1) {
      console.warn(`renderLoops - No se encontró {{/each}} correspondiente para {{#each ${arrayPath}}}`);
      continue;
    }

    // Extraer el template completo
    const template = html.substring(startIndex + startLength, endIndex);
    const fullMatch = html.substring(startIndex, endIndex + 10);

    // Procesar el loop
    const array = getNestedValue(data, arrayPath);

    if (arrayPath === 'conceptos') {
      console.log(`renderLoops - Match ${matchCount}: Procesando conceptos. Array recibido:`, array?.length || 0, 'elementos');
      console.log('renderLoops - Template a procesar (primeros 200 chars):', template.substring(0, 200));
    }

    if (!Array.isArray(array) || array.length === 0) {
      if (arrayPath === 'conceptos') {
        console.warn('renderLoops - Array de conceptos vacío o no es array!', array);
      }
      // Reemplazar el loop completo con cadena vacía
      result = result.replace(fullMatch, '');
      continue;
    }

    const loopResult = array.map((item, index) => {
      let itemHtml = template;

      // Procesar loops anidados primero
      itemHtml = renderLoops(itemHtml, item);

      // Procesar condicionales dentro del loop
      itemHtml = renderConditionals(itemHtml, item);

      // Reemplazar variables del item
      itemHtml = replaceVariables(itemHtml, item);

      if (arrayPath === 'conceptos' && index < 3) {
        console.log(`renderLoops - Concepto ${index + 1} procesado, HTML generado (primeros 150 chars):`, itemHtml.substring(0, 150));
      }

      return itemHtml;
    }).join('');

    if (arrayPath === 'conceptos') {
      console.log('renderLoops - Resultado generado para conceptos:', loopResult.length, 'caracteres');
      const trCount = (loopResult.match(/<tr>/g) || []).length;
      console.log('renderLoops - Número de <tr> en el resultado:', trCount);
      if (trCount !== array.length) {
        console.error(`ERROR: Se esperaban ${array.length} <tr> pero se generaron ${trCount}`);
      }
    }

    // Reemplazar el loop completo con el resultado
    result = result.replace(fullMatch, loopResult);

    // Reiniciar el regex para buscar desde el principio (porque el HTML cambió)
    eachStartRegex.lastIndex = 0;
    // Continuar procesando recursivamente el HTML modificado
    return renderLoops(result, data);
  }

  if (matchCount > 0) {
    console.log(`renderLoops - Total de matches procesados: ${matchCount}`);
  }

  return result;
}

/**
 * Reemplaza variables simples {{variable}}
 */
function replaceVariables(html: string, data: any): string {
  const varRegex = /\{\{([^#\/][^}]*)\}\}/g;

  return html.replace(varRegex, (match, variable) => {
    const trimmedVar = variable.trim();

    // Ignorar si es un condicional o loop
    if (trimmedVar.startsWith('#') || trimmedVar.startsWith('/')) {
      return match;
    }

    const value = getNestedValue(data, trimmedVar);

    if (value === null || value === undefined || value === '') {
      return '';
    }

    // Si es un número, formatearlo
    if (typeof value === 'number') {
      return formatCurrency(value);
    }

    // Para objetoImp, mantener como string sin formatear (no es un número monetario)
    // Debe ir ANTES de la verificación de números para evitar formateo como moneda
    if (trimmedVar === 'objetoImp') {
      return escapeHtml(String(value));
    }

    // Si es un string que parece un número, intentar formatearlo
    if (typeof value === 'string' && /^\d+\.?\d*$/.test(value.trim())) {
      const numValue = parseFloat(value);
      if (!isNaN(numValue)) {
        return formatCurrency(numValue);
      }
    }

    // Para fontFamily y textAlignment (y otros valores CSS), no escapar HTML
    // ya que están en contexto CSS, no HTML
    if (trimmedVar === 'fontFamily' || trimmedVar === 'textAlignment' || trimmedVar === 'primaryColor') {
      return String(value);
    }

    return escapeHtml(String(value));
  });
}

/**
 * Calcula cuántos conceptos caben por página basado en el layout
 * Esto es una estimación conservadora
 */
function estimateConceptsPerPage(layoutVariant: string): number {
  // Con las optimizaciones de espacio, ahora caben más conceptos por página
  // Altura útil: 11in - márgenes (0.5in) - encabezado (1.5in) - pie (2in) = ~7in
  // Cada concepto ocupa aproximadamente 25-35px con los espacios optimizados
  switch (layoutVariant) {
    case 'global-extended':
      return 20; // Conceptos más grandes pero con espacio optimizado
    case 'two-columns':
      return 25; // Layout más compacto
    case 'corporate-color':
      return 25; // Más espacio vertical optimizado
    case 'classic-vertical':
    default:
      return 25; // Estándar con espacios optimizados
  }
}

/**
 * Mide la altura real del contenido renderizado usando Puppeteer
 * Retorna la altura en píxeles y si el contenido cabe en la página
 * IMPORTANTE: Usa la misma configuración que se usará para generar el PDF
 */
async function measureContentHeight(
  html: string,
  page: Page
): Promise<{ height: number; fits: boolean }> {
  try {
    // Configurar el viewport para que coincida exactamente con el tamaño de página Letter
    // Puppeteer usa 96 DPI para el viewport del navegador
    // Letter: 8.5" x 11" = 816px x 1056px a 96 DPI
    await page.setViewport({
      width: 816, // 8.5in * 96 DPI
      height: 1056, // 11in * 96 DPI
      deviceScaleFactor: 1,
    });

    // Configurar el contenido HTML
    // Usar 'load' para esperar a que el DOM y recursos estén cargados
    await page.setContent(html, {
      waitUntil: 'load',
      timeout: 15000, // Timeout de 15 segundos
    });

    // Esperar a que las imágenes se carguen completamente (especialmente QR codes)
    await page.evaluate(() => {
      return Promise.all(
        Array.from(document.images).map((img) => {
          if (img.complete) return Promise.resolve();
          return new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = resolve; // Resolver incluso si hay error para no bloquear
            setTimeout(resolve, 1000); // Timeout de 1 segundo por imagen
          });
        })
      );
    });

    // Esperar un momento adicional para que el contenido se renderice completamente
    // Esto es importante para layouts complejos con flexbox/grid
    await new Promise(resolve => setTimeout(resolve, 300));

    // Medir la altura del contenido de manera más precisa
    // Usar getBoundingClientRect para obtener medidas más precisas
    const measurements = await page.evaluate(() => {
      const body = document.body;
      const html = document.documentElement;

      // Forzar un reflow para asegurar que las medidas sean precisas
      body.offsetHeight;

      // Obtener todas las medidas posibles del contenido
      const bodyScrollHeight = body.scrollHeight;
      const bodyOffsetHeight = body.offsetHeight;
      const bodyRect = body.getBoundingClientRect();
      const htmlScrollHeight = html.scrollHeight;
      const htmlOffsetHeight = html.offsetHeight;
      const htmlClientHeight = html.clientHeight;
      const htmlRect = html.getBoundingClientRect();

      // También medir cualquier contenedor de página y secciones principales
      // Algunos layouts tienen estructuras más complejas (flexbox, grids) que pueden afectar la medición
      // CRÍTICO: Incluir elementos del footer (QR, sellos, leyenda) que pueden estar fuera del viewport
      const pageContainers = document.querySelectorAll('div[style*="min-height"], div[style*="page-break"], body > div, .banda-superior, .header, .header-superior, .conceptos-section, .conceptos-table, .pie-section, .qr-container, .leyenda, .footer, .totales-section, .certificados-info, .sellos-section');
      let maxContainerHeight = 0;
      let maxContainerRect = 0;
      let totalContentHeight = 0;
      let footerHeight = 0;

      pageContainers.forEach((container) => {
        if (container instanceof HTMLElement) {
          const height = Math.max(container.scrollHeight, container.offsetHeight);
          maxContainerHeight = Math.max(maxContainerHeight, height);
          const rect = container.getBoundingClientRect();
          maxContainerRect = Math.max(maxContainerRect, rect.height);

          // Sumar alturas de contenedores principales para layouts complejos
          if (container.classList.contains('conceptos-section') || container.classList.contains('conceptos-table')) {
            totalContentHeight += rect.height;
          }

          // Capturar altura de elementos del footer específicamente
          if (container.classList.contains('pie-section') ||
            container.classList.contains('qr-container') ||
            container.classList.contains('leyenda') ||
            container.classList.contains('footer') ||
            container.classList.contains('certificados-info') ||
            container.classList.contains('sellos-section')) {
            footerHeight += Math.max(rect.height, container.scrollHeight);
          }
        }
      });

      // Medir también elementos del footer por selector de clase o ID
      // Esto captura elementos que pueden no estar en pageContainers
      // Incluir TODOS los selectores posibles de footer para cada plantilla
      const footerElements = document.querySelectorAll(`
        .pie-section, .qr-container, .leyenda, .footer, 
        .certificados-info, .sellos-section, .certificados-section,
        .totales-section, .totales-box, .importe-letra, .total-letra,
        .related-section, .related-cfdis, .related-banda,
        [class*="qr"], [class*="sello"], [class*="leyenda"],
        [class*="certificado"], [class*="total"]
      `.replace(/\s+/g, ' ').trim());
      let maxFooterBottom = 0;
      const bodyTop = document.body.getBoundingClientRect().top;

      footerElements.forEach((element) => {
        if (element instanceof HTMLElement) {
          const rect = element.getBoundingClientRect();
          const scrollHeight = element.scrollHeight;
          footerHeight = Math.max(footerHeight, rect.height, scrollHeight);

          // Calcular la posición absoluta del elemento desde el top del body
          const elementBottom = rect.bottom - bodyTop;
          maxFooterBottom = Math.max(maxFooterBottom, elementBottom);
        }
      });

      // Para layouts complejos, también medir la altura del último elemento visible
      const lastElement = document.body.lastElementChild;
      let lastElementHeight = 0;
      if (lastElement instanceof HTMLElement) {
        const lastRect = lastElement.getBoundingClientRect();
        lastElementHeight = lastRect.bottom - bodyTop;
      }

      // CRÍTICO: Medir específicamente la leyenda (último elemento del footer)
      // que puede estar en diferentes ubicaciones según la plantilla
      const leyendaElements = document.querySelectorAll('.leyenda, [class*="leyenda"]');
      let maxLeyendaBottom = 0;
      leyendaElements.forEach((element) => {
        if (element instanceof HTMLElement) {
          const rect = element.getBoundingClientRect();
          const elementBottom = rect.bottom - bodyTop;
          maxLeyendaBottom = Math.max(maxLeyendaBottom, elementBottom);
        }
      });

      // Si encontramos la leyenda, usar su posición como referencia final
      if (maxLeyendaBottom > 0) {
        lastElementHeight = Math.max(lastElementHeight, maxLeyendaBottom);
      }

      // Calcular la altura total del contenido incluyendo el footer
      // El scrollHeight del body es la medida más confiable porque incluye todo el contenido
      // incluso si está fuera del viewport
      // Si hay elementos del footer medidos, usar la posición más baja como altura total
      // Incluir la posición de la leyenda si fue encontrada
      let calculatedHeight = Math.max(
        bodyScrollHeight,
        maxFooterBottom > 0 ? maxFooterBottom : bodyScrollHeight,
        lastElementHeight,
        maxLeyendaBottom > 0 ? maxLeyendaBottom : 0
      );

      // CRÍTICO: bodyScrollHeight es la medida MÁS confiable
      // Incluye TODO el contenido, incluso elementos fuera del viewport (footer, leyenda, etc.)
      // Usar bodyScrollHeight como medida principal, y solo usar otras medidas como respaldo
      const contentHeight = Math.max(
        bodyScrollHeight, // PRINCIPAL - incluye TODO el contenido
        calculatedHeight, // Respaldo - altura calculada incluyendo footer
        lastElementHeight, // Respaldo - último elemento visible
        bodyOffsetHeight,
        htmlScrollHeight
      );

      // Logging para debug - verificar que se está capturando el footer
      console.log(`[DEBUG] Medición de altura:`);
      console.log(`  - bodyScrollHeight: ${bodyScrollHeight}px`);
      console.log(`  - maxFooterBottom: ${maxFooterBottom}px`);
      console.log(`  - footerHeight: ${footerHeight}px`);
      console.log(`  - maxLeyendaBottom: ${maxLeyendaBottom}px`);
      console.log(`  - lastElementHeight: ${lastElementHeight}px`);
      console.log(`  - calculatedHeight: ${calculatedHeight}px`);
      console.log(`  - contentHeight final: ${contentHeight}px`);
      console.log(`  - viewportHeight: ${window.innerHeight || 1056}px`);

      // Altura disponible en una página Letter (11in) con márgenes de 0.25in cada lado
      // El viewport es 1056px (11in * 96 DPI)
      // Márgenes: 0.25in top + 0.25in bottom = 0.5in = 48px (a 96 DPI)
      // Altura disponible = 1056 - 48 = 1008px
      // PERO: Puppeteer cuando genera PDF usa 72 DPI, no 96 DPI
      // Necesitamos convertir: 11in = 792px (72 DPI), márgenes = 36px (72 DPI)
      // Altura disponible = 792 - 36 = 756px (72 DPI)
      // 
      // Sin embargo, el navegador mide a 96 DPI, así que necesitamos convertir:
      // Si el contenido mide X px a 96 DPI, en 72 DPI será: X * (72/96) = X * 0.75
      // Altura disponible a 96 DPI = 756 / 0.75 = 1008px

      const viewportHeight = window.innerHeight || 1056;
      // IMPORTANTE: El body tiene padding de 0.2in (19.2px) en cada lado
      // El bodyScrollHeight ya incluye este padding, así que necesitamos comparar
      // el scrollHeight con el viewport completo menos un margen de seguridad

      // Los márgenes están en el padding del body (0.2in cada lado)
      // 0.2in = 19.2px a 96 DPI
      const marginTopPx = 0.2 * 96; // 0.2in en píxeles a 96 DPI = 19.2px
      const marginBottomPx = 0.2 * 96; // 0.2in en píxeles a 96 DPI = 19.2px
      const availableHeight = viewportHeight - marginTopPx - marginBottomPx; // 1056 - 19.2 - 19.2 = 1017.6px

      // Margen de seguridad conservador para evitar desbordamientos
      // El PDF real puede tener pequeñas diferencias de renderizado
      // Aumentado a 80px para ser más conservador y evitar que elementos del footer (especialmente la leyenda) se desborden
      const safetyMargin = 80; // Margen de seguridad de 80px (aumentado de 60px para ser más estricto)
      const safeAvailableHeight = availableHeight - safetyMargin; // 1017.6 - 80 = 937.6px

      // El contenido cabe si su altura es menor o igual a la altura disponible segura
      const fits = contentHeight <= safeAvailableHeight;

      return {
        height: contentHeight,
        availableHeight: safeAvailableHeight, // ~958px (1017.6 - 60)
        viewportHeight: viewportHeight,
        marginTop: marginTopPx,
        marginBottom: marginBottomPx,
        safetyMargin: safetyMargin,
        fits: fits
      };
    });

    console.log(`Medición detallada:`);
    console.log(`  - Altura contenido: ${measurements.height.toFixed(0)}px`);
    console.log(`  - Altura viewport: ${measurements.viewportHeight.toFixed(0)}px`);
    console.log(`  - Márgenes (top+bottom): ${(measurements.marginTop + measurements.marginBottom).toFixed(0)}px`);
    console.log(`  - Margen de seguridad: ${measurements.safetyMargin.toFixed(0)}px`);
    console.log(`  - Altura disponible segura: ${measurements.availableHeight.toFixed(0)}px`);
    console.log(`  - ¿Cabe?: ${measurements.fits} (${measurements.fits ? 'SÍ' : 'NO'})`);
    console.log(`  - Diferencia: ${(measurements.height - measurements.availableHeight).toFixed(0)}px ${measurements.fits ? '(dentro del límite)' : '(EXCEDE)'}`);

    return {
      height: measurements.height,
      fits: measurements.fits
    };
  } catch (error) {
    console.error('Error midiendo altura del contenido:', error);
    // En caso de error, asumir que no cabe (conservador)
    return { height: Infinity, fits: false };
  }
}

/**
 * Calcula dinámicamente cuántos conceptos caben en una página
 * Usa un enfoque híbrido: estimación inicial + verificación con Puppeteer
 */
export async function calculateOptimalConceptsPerPage(
  templateHtml: string,
  invoiceData: CompleteInvoiceData,
  config: TemplateConfig,
  page: Page | null,
  allConcepts: InvoiceConceptData[]
): Promise<number> {
  // Si no hay página de Puppeteer disponible, usar estimación
  if (!page) {
    console.log('No hay página de Puppeteer disponible, usando estimación');
    return estimateConceptsPerPage(config.layoutVariant);
  }

  const estimatedConcepts = estimateConceptsPerPage(config.layoutVariant);

  // SIEMPRE medir si hay página disponible, incluso con pocos conceptos
  // Las estimaciones pueden ser incorrectas y es mejor verificar realmente
  // Solo saltar la medición si hay muy pocos conceptos (menos de 3)
  if (allConcepts.length <= 2) {
    console.log('Muy pocos conceptos (2 o menos), no se requiere medición');
    return allConcepts.length;
  }

  // Si hay pocos conceptos pero más de 2, hacer una medición rápida primero
  // para verificar si realmente caben todos
  if (allConcepts.length <= estimatedConcepts) {
    console.log(`Verificando si ${allConcepts.length} conceptos caben realmente...`);

    // Crear una página de prueba con todos los conceptos
    // Renderizar como si fuera la última página para incluir totales, QR, sellos
    // (esto es más conservador y asegura que todo quepa)
    const testHtml = renderInvoicePage(
      templateHtml,
      invoiceData,
      config,
      allConcepts,
      1,
      1,
      true // isLastPage = true para incluir todo
    );

    // Medir si cabe
    const measurement = await measureContentHeight(testHtml, page);

    if (measurement.fits) {
      console.log(`✓ Todos los ${allConcepts.length} conceptos caben en una página`);
      return allConcepts.length;
    } else {
      console.log(`✗ Los ${allConcepts.length} conceptos NO caben (altura: ${measurement.height.toFixed(0)}px)`);

      // Calcular directamente cuántos conceptos caben basándose en la proporción
      // Si X conceptos = Y px, entonces Z conceptos = (disponible/Y) * X
      // Usar la altura disponible segura del cálculo de medición
      // Actualizado para coincidir con el nuevo safetyMargin de 60px y padding de 0.2in
      const availableHeight = 958; // Altura disponible segura (~1017.6 - 60)
      const ratio = availableHeight / measurement.height;

      // Calcular estimación inicial
      // Usar Math.floor para ser conservador inicialmente, pero luego ajustar
      let estimatedFit = Math.floor(allConcepts.length * ratio);

      // Si el ratio es muy cercano a 1 (0.95+), significa que casi todos caben
      // En ese caso, ser más permisivo y usar el total menos 1
      if (ratio >= 0.95 && estimatedFit < allConcepts.length) {
        estimatedFit = allConcepts.length - 1;
      }

      // Asegurar que sea al menos 1 y menos o igual que el total
      let quickEstimate = Math.max(1, Math.min(estimatedFit, allConcepts.length));

      console.log(`Cálculo rápido: ${allConcepts.length} conceptos = ${measurement.height.toFixed(0)}px, ratio=${ratio.toFixed(2)}, entonces ~${quickEstimate} conceptos deberían caber`);

      // Verificar rápidamente con el cálculo estimado (solo una verificación)
      if (quickEstimate >= 1 && quickEstimate <= allConcepts.length) {
        const testConcepts = allConcepts.slice(0, quickEstimate);
        // Renderizar como última página para ser conservador
        const testHtml2 = renderInvoicePage(
          templateHtml,
          invoiceData,
          config,
          testConcepts,
          1,
          1,
          true // isLastPage = true
        );

        const measurement2 = await measureContentHeight(testHtml2, page);

        if (measurement2.fits) {
          console.log(`✓ ${quickEstimate} conceptos caben correctamente`);
          return quickEstimate;
        } else {
          // Si no cabe, reducir conservadoramente
          const overflow = measurement2.height - availableHeight;
          console.log(`El cálculo estimó mal: desborda por ${overflow.toFixed(0)}px`);

          // Reducir 2 conceptos para ser más conservador (asegurar que el footer quepa)
          const reduced = Math.max(1, quickEstimate - 2);
          console.log(`Reduciendo a ${reduced} conceptos (reducción conservadora de 2)`);

          return reduced;
        }
      }

      // Si el cálculo rápido falla completamente, continuar con búsqueda binaria pero más rápida
    }
  }

  console.log('Calculando número óptimo de conceptos por página...');
  console.log(`Estimación inicial: ${estimatedConcepts} conceptos`);
  console.log(`Total de conceptos: ${allConcepts.length}`);

  // Usar búsqueda binaria para encontrar el número óptimo
  let min = 1;
  let max = allConcepts.length;
  let optimal = 1;
  let lastFits = false;
  let bestFit = 0; // Guardar el mejor número que sabemos que cabe

  // Empezar con la estimación como punto inicial, pero ser más conservador
  // Reducir la estimación inicial en un 20% para empezar más seguro
  let testCount = Math.max(1, Math.floor(estimatedConcepts * 0.8));
  testCount = Math.min(testCount, max);

  const maxIterations = 8; // Reducir iteraciones para ser más rápido
  let iterations = 0;

  while (iterations < maxIterations && min <= max) {
    iterations++;
    testCount = Math.max(min, Math.min(testCount, max));

    if (testCount < 1) {
      break;
    }

    // Crear una página de prueba con testCount conceptos
    const testConcepts = allConcepts.slice(0, testCount);
    const testHtml = renderInvoicePage(
      templateHtml,
      invoiceData,
      config,
      testConcepts,
      1,
      1,
      true
    );

    // Medir si cabe
    const measurement = await measureContentHeight(testHtml, page);
    const fits = measurement.fits;

    console.log(`Iteración ${iterations}: ${testCount} conceptos - Altura: ${measurement.height.toFixed(0)}px - Cabe: ${fits}`);

    if (fits) {
      // Cabe, este es un candidato válido
      optimal = testCount;
      bestFit = testCount; // Guardar el mejor que sabemos que cabe
      lastFits = true;

      // Si ya probamos el máximo y cabe, no hay más que buscar
      if (testCount >= allConcepts.length) {
        console.log('Todos los conceptos caben en una página');
        break;
      }

      // Intentar aumentar: buscar en la mitad superior
      min = testCount + 1;

      // Si min > max, ya encontramos el límite
      if (min > max) {
        break;
      }

      testCount = Math.floor((min + max) / 2);
    } else {
      // No cabe, buscar en la mitad inferior
      max = testCount - 1;
      lastFits = false;

      if (max < min) {
        // Ya encontramos el límite
        console.log('Límite encontrado: max < min');
        break;
      }

      // Buscar en la mitad inferior
      testCount = Math.floor((min + max) / 2);

      // Si testCount es 0 o negativo, usar el mejor que sabemos que cabe
      if (testCount < 1 && bestFit > 0) {
        console.log(`Usando mejor ajuste conocido: ${bestFit} conceptos`);
        optimal = bestFit;
        break;
      }
    }
  }

  // Asegurar que al menos quepa 1 concepto
  if (optimal < 1) {
    optimal = 1;
  }

  // Si la última prueba no cabía, usar el mejor que sabemos que cabe
  if (!lastFits) {
    if (bestFit > 0) {
      console.log(`Última prueba no cabía, usando mejor ajuste: ${bestFit} conceptos`);
      optimal = bestFit;
    } else if (optimal > 1) {
      // Si no tenemos un mejor ajuste guardado, reducir en 1
      console.log(`Última prueba no cabía, reduciendo en 1: ${optimal - 1} conceptos`);
      optimal = optimal - 1;
    }
  }

  // Asegurar que optimal sea al menos 1
  optimal = Math.max(1, optimal);

  // CRÍTICO: Reducir en 1-2 conceptos adicionales para ser más conservador
  // Esto asegura que el footer (QR, sellos, leyenda) siempre quepa en la página
  // incluso con pequeñas variaciones en el renderizado del PDF
  // PERO: No aplicar reducción si hay muy pocos conceptos (para facturas globales)
  if (optimal > 1 && allConcepts.length > 5) {
    // Solo aplicar reducción conservadora si hay más de 5 conceptos totales
    // Para facturas globales con pocos conceptos, no reducir para evitar páginas separadas
    const reduction = optimal > 10 ? 3 : (optimal > 5 ? 2 : 1);
    const conservativeOptimal = Math.max(1, optimal - reduction);
    console.log(`Aplicando reducción conservadora: ${optimal} -> ${conservativeOptimal} conceptos (reducción de ${reduction})`);
    optimal = conservativeOptimal;
  } else if (optimal > 1 && allConcepts.length <= 5) {
    // Para facturas con 5 o menos conceptos, ser menos conservador
    // Solo reducir 1 concepto si hay más de 3, o no reducir si hay 3 o menos
    if (optimal > 3) {
      optimal = Math.max(1, optimal - 1);
      console.log(`Reducción mínima para pocos conceptos: ${optimal} conceptos`);
    } else {
      console.log(`Sin reducción para pocos conceptos: ${optimal} conceptos (total: ${allConcepts.length})`);
    }
  }

  console.log(`Número óptimo calculado: ${optimal} conceptos por página (de ${allConcepts.length} totales)`);
  return optimal;
}

/**
 * Divide los conceptos en páginas
 */
function paginateConcepts(
  concepts: InvoiceConceptData[],
  conceptsPerPage: number
): InvoiceConceptData[][] {
  if (concepts.length <= conceptsPerPage) {
    return [concepts];
  }

  const pages: InvoiceConceptData[][] = [];
  for (let i = 0; i < concepts.length; i += conceptsPerPage) {
    pages.push(concepts.slice(i, i + conceptsPerPage));
  }

  return pages;
}

/**
 * Renderiza una página de la factura (puede ser página completa o continuación)
 */
function renderInvoicePage(
  templateHtml: string,
  invoiceData: CompleteInvoiceData,
  config: TemplateConfig,
  pageConcepts: InvoiceConceptData[],
  pageNumber: number,
  totalPages: number,
  isLastPage: boolean
): string {
  // Clonar los datos y asignar solo los conceptos de esta página
  // TODAS las páginas deben tener el mismo diseño completo (totales, QR, sellos, etc.)
  // Solo cambian los conceptos entre páginas
  const pageData: CompleteInvoiceData = {
    ...invoiceData,
    conceptos: pageConcepts,
    // TODAS las páginas tienen los mismos totales, QR y sellos
    impuestos: invoiceData.impuestos,
    totalConLetra: invoiceData.totalConLetra,
    relatedCfdis: invoiceData.relatedCfdis,
    selloDigital: invoiceData.selloDigital,
    selloSAT: invoiceData.selloSAT,
    cadenaOriginal: invoiceData.cadenaOriginal,
    qrCodeBase64: invoiceData.qrCodeBase64,
    certificados: {
      noCertificadoEmisor: invoiceData.noCertificadoEmisor || undefined,
      noCertificadoSAT: invoiceData.noCertificadoSAT || undefined,
      fechaTimbrado: invoiceData.fechaTimbrado || undefined,
    },
  };

  // Preparar datos combinados
  const data = {
    ...pageData,
    ...config,
    // Asegurar que los valores numéricos estén formateados
    subtotal: formatCurrency(invoiceData.subtotal),
    total: formatCurrency(invoiceData.total),
    descuento: invoiceData.descuento ? formatCurrency(invoiceData.descuento) : null,
    tipoCambio: invoiceData.tipoCambio ? formatCurrency(invoiceData.tipoCambio) : null,
    // Información de paginación
    pageNumber,
    totalPages,
    isLastPage,
    showFooter: isLastPage,
  };

  console.log('renderInvoicePage - Conceptos en pageData:', pageData.conceptos.length);
  console.log('renderInvoicePage - Conceptos en data:', data.conceptos?.length || 0);

  let html = templateHtml;

  // Agregar estilos de marca de agua al body si existe
  if (config.watermarkUrl) {
    const watermarkStyle = `position: relative; overflow: hidden;`;

    const watermarkDiv = `<div style="position: absolute; top: 0; left: 0; right: 0; bottom: 0; background-image: url('${config.watermarkUrl}'); background-repeat: ${config.watermarkPosition === 'repeat' ? 'repeat' : 'no-repeat'}; background-position: ${config.watermarkPosition === 'repeat' ? '0 0' : 'center'}; background-size: ${config.watermarkPosition === 'repeat' ? 'auto' : 'contain'}; opacity: ${config.watermarkOpacity || 0.3}; pointer-events: none; z-index: 0;"></div>`;

    const contentWrapper = `<div style="position: relative; z-index: 1;">`;
    const contentWrapperClose = `</div>`;

    // Agregar estilo al body y marca de agua
    html = html.replace(/<body([^>]*)>/i, `<body$1 style="${watermarkStyle}">${watermarkDiv}${contentWrapper}`);

    // Cerrar el wrapper antes del cierre del body
    html = html.replace(/<\/body>/i, `${contentWrapperClose}</body>`);
  }

  // Agregar line-height como variable CSS si existe
  if (config.lineHeight) {
    html = html.replace(/<style>/i, `<style>\n    :root { --line-height: ${config.lineHeight}; }\n`);
  }

  // Agregar estilos de página para Puppeteer (page-breaks automáticos)
  // Puppeteer respeta automáticamente los page-breaks CSS cuando genera el PDF
  if (!html.includes('page-break')) {
    html = html.replace(/<style>/i, `<style>\n    .page-break { page-break-after: always; page-break-inside: avoid; }\n    .invoice-page { page-break-inside: avoid; }\n    @media print { \n      .page-break { page-break-after: always; }\n      .invoice-page { page-break-inside: avoid; }\n    }\n    /* Puppeteer respeta automáticamente los page-breaks al generar el PDF */\n`);
  }

  // No necesitamos eliminar secciones manualmente, los condicionales {{#if isLastPage}} se encargan

  // Procesar múltiples veces para manejar condicionales y loops anidados
  let iterations = 0;
  const maxIterations = 5;
  let previousHtml = '';

  while (html !== previousHtml && iterations < maxIterations) {
    previousHtml = html;

    // 1. Procesar loops (incluyendo loops anidados)
    const htmlBeforeLoops = html;
    html = renderLoops(html, data);
    if (html !== htmlBeforeLoops) {
      console.log(`Iteración ${iterations + 1}: Loops procesados, cambios detectados`);
    }

    // 2. Procesar condicionales
    html = renderConditionals(html, data);

    iterations++;
  }

  // Verificar cuántos conceptos quedaron en el HTML final
  const conceptosCount = (html.match(/<tr>/g) || []).length;
  console.log('HTML final - Número de <tr> encontrados (deberían ser 10):', conceptosCount);

  // 3. Reemplazar variables simples (al final, después de procesar condicionales y loops)
  html = replaceVariables(html, data);

  // 4. Procesar una vez más los condicionales y loops por si quedaron algunos sin procesar
  html = renderLoops(html, data);
  html = renderConditionals(html, data);
  html = replaceVariables(html, data);

  // 5. Limpiar cualquier código de plantilla que quede sin procesar (última pasada)
  // Solo limpiar variables simples y bloques de template que no se procesaron
  const htmlBeforeClean = html;
  const conceptosBeforeClean = (htmlBeforeClean.match(/<tr>/g) || []).length;
  console.log('HTML antes de limpieza - Número de <tr>:', conceptosBeforeClean);

  // Limpiar bloques de template sin procesar ({{#if}}, {{#each}}, {{/if}}, {{/each}})
  // PERO solo si están completos y no fueron procesados
  let cleanIterations = 0;
  while (cleanIterations < 3) {
    const beforeClean = html;

    // Limpiar bloques {{#if}}...{{/if}} sin procesar
    html = html.replace(/\{\{#if\s+[^}]+\}\}[\s\S]*?\{\{\/if\}\}/g, '');

    // Limpiar bloques {{#each}}...{{/each}} sin procesar
    html = html.replace(/\{\{#each\s+[^}]+\}\}[\s\S]*?\{\{\/each\}\}/g, '');

    // Limpiar etiquetas sueltas de template
    html = html.replace(/\{\{#[^}]+\}\}/g, '');
    html = html.replace(/\{\{\/[^}]+\}\}/g, '');

    // Limpiar variables simples que no se reemplazaron
    html = html.replace(/\{\{([^#\/][^}]*)\}\}/g, '');

    if (html === beforeClean) break;
    cleanIterations++;
  }

  const conceptosAfterClean = (html.match(/<tr>/g) || []).length;
  console.log('HTML después de limpieza - Número de <tr>:', conceptosAfterClean);

  // Verificar si quedaron loops sin procesar (esto sería un error)
  const remainingLoops = html.match(/\{\{#each[^}]+\}\}/g);
  const remainingEndLoops = html.match(/\{\{\/each\}\}/g);
  if ((remainingLoops && remainingLoops.length > 0) || (remainingEndLoops && remainingEndLoops.length > 0)) {
    console.warn('ADVERTENCIA: Quedaron loops sin procesar:', {
      starts: remainingLoops,
      ends: remainingEndLoops
    });
  }

  // Agregar información de paginación en el encabezado si hay múltiples páginas
  // Buscar y agregar en diferentes ubicaciones dependiendo del layout
  // IMPORTANTE: Esto se ejecuta DESPUÉS de que Handlebars procesa el template,
  // así que buscamos el HTML real generado, no las variables de Handlebars
  if (totalPages > 1) {
    const pageInfo = `<p style="font-size: 8pt; margin-top: 5px; color: #666; text-align: right;"><strong>Página:</strong> ${pageNumber} de ${totalPages}</p>`;

    // Verificar si ya se agregó la paginación (para evitar duplicados)
    if (html.includes(`Página: ${pageNumber} de ${totalPages}`)) {
      console.log(`Paginación ya existe en el HTML para página ${pageNumber}`);
    } else {
      let paginationAdded = false;

      // Para classic-vertical: después de "Lugar de Expedición" en comprobante-info
      // Buscar el patrón: <p><strong>Lugar de Expedición:</strong> ...</p> seguido de </div> que cierra comprobante-info
      const classicVerticalPattern = /(<p><strong>Lugar de Expedición:<\/strong>[^<]*<\/p>)\s*(<\/div>\s*<\/div>\s*<!-- Datos del Emisor)/i;
      if (classicVerticalPattern.test(html)) {
        html = html.replace(classicVerticalPattern, `$1\n      ${pageInfo}\n      $2`);
        console.log(`Paginación agregada a classic-vertical: Página ${pageNumber} de ${totalPages}`);
        paginationAdded = true;
      }

      // Para corporate-color: después de "Lugar de Expedición" en banda-emisor
      // Buscar el patrón dentro de banda-emisor
      if (!paginationAdded) {
        const corporateColorPattern = /(<div class="[^"]*banda-emisor[^"]*">[\s\S]*?<p><strong>Lugar de Expedición:<\/strong>[^<]*<\/p>)\s*(<\/div>\s*<\/div>\s*<!-- Segunda Banda)/i;
        if (corporateColorPattern.test(html)) {
          html = html.replace(corporateColorPattern, `$1\n      ${pageInfo}\n      $2`);
          console.log(`Paginación agregada a corporate-color: Página ${pageNumber} de ${totalPages}`);
          paginationAdded = true;
        }
      }

      // Para two-columns: después de "Lugar de Expedición" en header-right
      if (!paginationAdded) {
        const twoColumnsPattern = /(<div class="[^"]*header-right[^"]*">[\s\S]*?<p><strong>Lugar de Expedición:<\/strong>[^<]*<\/p>)\s*(<\/div>\s*<\/div>\s*<!-- Contenido Principal)/i;
        if (twoColumnsPattern.test(html)) {
          html = html.replace(twoColumnsPattern, `$1\n      ${pageInfo}\n      $2`);
          console.log(`Paginación agregada a two-columns: Página ${pageNumber} de ${totalPages}`);
          paginationAdded = true;
        }
      }

      // Para global-extended: después de "Hora" en encabezado-right
      if (!paginationAdded) {
        const globalExtendedPattern = /(<div class="[^"]*encabezado-right[^"]*">[\s\S]*?<p><strong>Hora:<\/strong>[^<]*<\/p>)\s*(<\/div>\s*<\/div>\s*<!-- Fila 2)/i;
        if (globalExtendedPattern.test(html)) {
          html = html.replace(globalExtendedPattern, `$1\n      ${pageInfo}\n      $2`);
          console.log(`Paginación agregada a global-extended: Página ${pageNumber} de ${totalPages}`);
          paginationAdded = true;
        }
      }

      // Si ninguno de los anteriores funcionó, intentar patrones más genéricos
      // Buscar "Lugar de Expedición" seguido de comentario de paginación o cierre de div
      if (!paginationAdded) {
        const genericLugarPattern = /(<p><strong>Lugar de Expedición:<\/strong>[^<]*<\/p>)\s*(<!-- Información de paginación|<\/div>)/i;
        if (genericLugarPattern.test(html)) {
          html = html.replace(genericLugarPattern, `$1\n      ${pageInfo}\n      $2`);
          console.log(`Paginación agregada con patrón genérico (Lugar): Página ${pageNumber} de ${totalPages}`);
          paginationAdded = true;
        }
      }

      // También intentar con "Hora" para global-extended
      if (!paginationAdded) {
        const genericHoraPattern = /(<p><strong>Hora:<\/strong>[^<]*<\/p>)\s*(<!-- Información de paginación|<\/div>)/i;
        if (genericHoraPattern.test(html)) {
          html = html.replace(genericHoraPattern, `$1\n      ${pageInfo}\n      $2`);
          console.log(`Paginación agregada con patrón genérico (Hora): Página ${pageNumber} de ${totalPages}`);
          paginationAdded = true;
        }
      }

      // Si aún no se agregó, intentar buscar cualquier comentario de paginación
      if (!paginationAdded) {
        html = html.replace(
          /(<!-- Información de paginación se agregará automáticamente si hay múltiples páginas -->)/i,
          `${pageInfo}\n      $1`
        );
        console.log(`Paginación agregada usando comentario: Página ${pageNumber} de ${totalPages}`);
      }
    }
  }

  // No necesitamos agregar page-break aquí porque se maneja al combinar las páginas
  // Cada página se renderiza completa con su marca de agua

  return html;
}

/**
 * Renderiza la plantilla HTML con los datos proporcionados
 * Si hay muchos conceptos, divide en múltiples páginas automáticamente
 * @param templateHtml - HTML de la plantilla
 * @param invoiceData - Datos completos de la factura
 * @param config - Configuración del template
 * @param page - Página de Puppeteer opcional para mediciones dinámicas
 */
export async function renderInvoiceTemplate(
  templateHtml: string,
  invoiceData: CompleteInvoiceData,
  config: TemplateConfig,
  page?: Page | null
): Promise<string> {
  console.log('renderInvoiceTemplate - Número de conceptos recibidos:', invoiceData.conceptos.length);

  // Calcular cuántos conceptos caben por página (dinámicamente si hay página de Puppeteer)
  let conceptsPerPage: number;

  if (page) {
    // Usar cálculo dinámico con Puppeteer
    console.log('Usando cálculo dinámico de conceptos por página...');
    conceptsPerPage = await calculateOptimalConceptsPerPage(
      templateHtml,
      invoiceData,
      config,
      page,
      invoiceData.conceptos
    );
  } else {
    // Usar estimación estática
    conceptsPerPage = estimateConceptsPerPage(config.layoutVariant);
    console.log('Conceptos por página estimados:', conceptsPerPage);
  }

  // Si hay pocos conceptos, renderizar normalmente
  // Para facturas globales con pocos conceptos (2-3), siempre renderizar en una sola página
  if (invoiceData.conceptos.length <= conceptsPerPage || invoiceData.conceptos.length <= 3) {
    console.log(`Renderizando una sola página con todos los conceptos (${invoiceData.conceptos.length} conceptos)`);
    return renderInvoicePage(
      templateHtml,
      invoiceData,
      config,
      invoiceData.conceptos,
      1,
      1,
      true
    );
  }

  console.log('Dividiendo en múltiples páginas...');

  // Dividir conceptos en páginas
  const conceptPages = paginateConcepts(invoiceData.conceptos, conceptsPerPage);
  const totalPages = conceptPages.length;
  console.log(`Dividido en ${totalPages} páginas. Conceptos por página:`, conceptPages.map(p => p.length));

  // Renderizar cada página
  // TODAS las páginas deben tener el mismo diseño completo (totales, QR, sellos, etc.)
  // Solo cambian los conceptos entre páginas
  // Esto asegura que todas las páginas tengan el mismo formato y diseño
  const pagesHtml = conceptPages.map((pageConcepts, index) => {
    const pageNumber = index + 1;
    // TODAS las páginas se renderizan con isLastPage = true para mantener el diseño completo
    // Esto significa que todas las páginas tendrán: emisor, receptor, conceptos, totales, QR, sellos
    // La única diferencia entre páginas es el subset de conceptos que se muestra
    const isLastPage = true; // Siempre true para mantener diseño completo en todas las páginas
    console.log(`Renderizando página ${pageNumber} de ${totalPages} con ${pageConcepts.length} conceptos`);

    return renderInvoicePage(
      templateHtml,
      invoiceData,
      config,
      pageConcepts,
      pageNumber,
      totalPages,
      isLastPage
    );
  });

  // Combinar todas las páginas en un solo HTML
  // Cada página debe mantener su marca de agua completa
  if (pagesHtml.length === 1) {
    return pagesHtml[0];
  }

  // Usar el HTML de la primera página como base (head, styles, etc.)
  const firstPageHtml = pagesHtml[0];
  let htmlStart = firstPageHtml.match(/^([\s\S]*?)<body[^>]*>/i)?.[0] || '';
  const htmlEnd = firstPageHtml.match(/<\/body>([\s\S]*?)$/i)?.[1] || '';

  // Asegurar que la fuente se aplique correctamente en el head
  // Si el head no tiene la fuente configurada, agregarla
  if (htmlStart && !htmlStart.includes(`font-family: ${config.fontFamily}`)) {
    // Buscar el tag <style> y agregar la fuente si no está
    if (htmlStart.includes('<style>')) {
      htmlStart = htmlStart.replace(
        /<style>/i,
        `<style>\n    body, * { font-family: ${config.fontFamily} !important; }\n`
      );
    }
  }

  // Extraer el contenido completo del body de cada página (incluyendo marca de agua)
  // Cada página necesita su propio contenedor que mantenga el padding del body original
  const bodyContents = pagesHtml.map((html, index) => {
    // Usar un regex más robusto que capture todo el contenido del body, incluso con elementos anidados
    const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    if (bodyMatch && bodyMatch[1].trim()) {
      const bodyContent = bodyMatch[1].trim();

      // Validar que el contenido no esté vacío
      if (!bodyContent || bodyContent.length < 100) {
        console.warn(`[WARNING] Página ${index + 1} tiene contenido muy corto o vacío:`, bodyContent.length, 'caracteres');
      }

      // Extraer los estilos del body original para mantener consistencia
      const bodyTagMatch = html.match(/<body([^>]*)>/i);
      const bodyStyles = bodyTagMatch ? bodyTagMatch[1] : '';

      // Cada página necesita su propio wrapper que mantenga el padding original del body
      // El body original tiene padding: 0.2in, así que el wrapper también debe tenerlo
      // para mantener los márgenes consistentes en todos los lados
      // Usar width: 100% para que ocupe todo el ancho disponible y el padding se aplique correctamente
      // NO usar min-height para evitar páginas en blanco - dejar que el contenido determine la altura
      const baseWrapperStyle = 'position: relative; width: 100%; padding: 0.2in; box-sizing: border-box; margin: 0;';
      // Solo agregar page-break-before en páginas después de la primera
      // NO agregar page-break en la primera página para evitar páginas en blanco
      const pageWrapperStyle = index > 0
        ? `page-break-before: always; page-break-inside: avoid; ${baseWrapperStyle}`
        : baseWrapperStyle;

      console.log(`[DEBUG] Página ${index + 1}: ${bodyContent.length} caracteres, page-break: ${index > 0 ? 'sí' : 'no'}`);

      return `<div class="invoice-page" style="${pageWrapperStyle}">${bodyContent}</div>`;
    } else {
      console.error(`[ERROR] No se pudo extraer el contenido del body de la página ${index + 1}`);
      return '';
    }
  }).filter(content => content.trim().length > 0); // Filtrar páginas vacías

  // Combinar todos los bodies
  const combinedBody = bodyContents.join('\n');
  console.log(`[DEBUG] Páginas combinadas: ${bodyContents.length} páginas válidas. Total de contenido:`, combinedBody.length, 'caracteres');

  // Validar que tenemos al menos una página válida
  if (bodyContents.length === 0) {
    throw new Error('No se pudo generar ninguna página válida');
  }

  // Validar que el contenido combinado no esté vacío
  if (combinedBody.trim().length < 100) {
    throw new Error('El contenido combinado está vacío o es demasiado corto');
  }

  // Crear un nuevo body sin padding porque cada página wrapper ya tiene padding: 0.2in
  // Aplicar la fuente del config para mantener consistencia
  // También aplicar la fuente en un estilo global para asegurar que se herede
  const fontFamilyStyle = `<style type="text/css">body, body * { font-family: ${config.fontFamily} !important; }</style>`;
  // Agregar estilos adicionales para evitar páginas en blanco y asegurar page-breaks correctos
  const pageBreakStyle = `<style type="text/css">
    .invoice-page {
      page-break-inside: avoid;
      break-inside: avoid;
    }
    @media print {
      .invoice-page {
        page-break-inside: avoid;
        break-inside: avoid;
      }
    }
  </style>`;
  const newBody = `<body style="margin: 0; padding: 0; width: 100%; box-sizing: border-box; font-family: ${config.fontFamily};">${combinedBody}</body>`;

  // Insertar los estilos (fuente y page-breaks) en el head si no están ya
  let finalHtmlStart = htmlStart;
  const allStyles = `${fontFamilyStyle}\n${pageBreakStyle}`;
  if (!htmlStart.includes('font-family') || !htmlStart.includes('invoice-page')) {
    // Insertar después del último </style> o antes de </head>
    if (htmlStart.includes('</style>')) {
      finalHtmlStart = htmlStart.replace(/(<\/style>)/i, `$1\n${allStyles}`);
    } else if (htmlStart.includes('</head>')) {
      finalHtmlStart = htmlStart.replace(/(<\/head>)/i, `${allStyles}\n$1`);
    } else {
      finalHtmlStart = htmlStart + allStyles;
    }
  }

  return `${finalHtmlStart}${newBody}${htmlEnd}`;
}

/**
 * Obtiene el nombre legible de un impuesto basado en su código
 */
function getImpuestoNombre(codigo: string): string {
  const impuestosMap: Record<string, string> = {
    '001': 'ISR',
    '002': 'IVA',
    '003': 'IEPS',
  };
  return impuestosMap[codigo] || codigo;
}

/**
 * Prepara los datos de la factura para el renderizado
 */
export function prepareInvoiceData(invoice: any, emitter: any, receptor: any, concepts: any[], relatedCfdis: any[], globalData: any): CompleteInvoiceData {
  // Calcular totales de impuestos
  const impuestosTraslados: any[] = [];
  const impuestosRetenciones: any[] = [];

  console.log('[prepareInvoiceData] Procesando conceptos:', concepts.length);
  concepts.forEach((concept, conceptIndex) => {
    console.log(`[prepareInvoiceData] Concepto ${conceptIndex + 1}:`, {
      descripcion: concept.descripcion?.substring(0, 50),
      tieneTaxes: !!concept.taxes,
      esArray: Array.isArray(concept.taxes),
      cantidadTaxes: concept.taxes?.length || 0
    });
    
    if (concept.taxes && Array.isArray(concept.taxes)) {
      concept.taxes.forEach((tax: any, taxIndex: number) => {
        console.log(`[prepareInvoiceData] Tax ${taxIndex + 1} del concepto ${conceptIndex + 1}:`, {
          tipo: tax.tipo,
          impuesto: tax.impuesto,
          importe: tax.importe,
          tipoFactor: tax.tipoFactor,
          tasaOCuota: tax.tasaOCuota
        });
        
        // Verificar que el impuesto tenga importe válido (no null, no undefined, no 0 si es necesario)
        // Los importes pueden ser Decimal de Prisma, así que convertirlos correctamente
        let importeValue = 0;
        if (tax.importe !== null && tax.importe !== undefined) {
          // Si es un Decimal de Prisma, usar toString() y luego parseFloat
          if (typeof tax.importe === 'object' && 'toString' in tax.importe) {
            importeValue = parseFloat(tax.importe.toString());
          } else {
            importeValue = Number(tax.importe);
          }
        }
        
        // También verificar la base para calcular el importe si no existe
        if (importeValue === 0 && tax.base) {
          let baseValue = 0;
          if (typeof tax.base === 'object' && 'toString' in tax.base) {
            baseValue = parseFloat(tax.base.toString());
          } else {
            baseValue = Number(tax.base);
          }
          
          // Si hay tasaOCuota y tipoFactor, calcular el importe
          if (tax.tipoFactor === 'Tasa' && tax.tasaOCuota) {
            const tasa = parseFloat(tax.tasaOCuota);
            if (!isNaN(tasa) && baseValue > 0) {
              importeValue = baseValue * tasa;
              console.log(`[prepareInvoiceData] Importe calculado desde base: ${importeValue} = ${baseValue} * ${tasa}`);
            }
          }
        }
        
        console.log(`[prepareInvoiceData] Importe procesado: ${importeValue} (original: ${tax.importe}, base: ${tax.base})`);
        
        if (tax.tipo === 'TRASLADO' && importeValue > 0) {
          // Convertir tasaOCuota a número para comparación (puede venir como string "0.160000" o Decimal)
          let tasaNumOriginal = 0;
          if (tax.tasaOCuota) {
            if (typeof tax.tasaOCuota === 'object' && 'toString' in tax.tasaOCuota) {
              tasaNumOriginal = parseFloat(tax.tasaOCuota.toString());
            } else {
              tasaNumOriginal = parseFloat(tax.tasaOCuota.toString());
            }
          }
          
          // Buscar impuesto existente comparando código y tasa numérica (no la formateada)
          const existing = impuestosTraslados.find(t => {
            // Comparar código de impuesto
            const mismoImpuesto = t.impuestoCodigo === tax.impuesto || 
                                 (t.impuestoCodigo === undefined && getImpuestoNombre(tax.impuesto) === t.impuesto);
            
            // Comparar tasa numérica (convertir la formateada de vuelta a número si es necesario)
            let tasaExistente = 0;
            if (typeof t.tasaOCuota === 'string' && t.tasaOCuota.includes('%')) {
              // Si está formateada como "16%", extraer el número
              tasaExistente = parseFloat(t.tasaOCuota.replace('%', '')) / 100;
            } else if (t.tasaOCuota) {
              tasaExistente = parseFloat(t.tasaOCuota.toString());
            }
            
            // Comparar con tolerancia para evitar problemas de precisión
            const mismaTasa = Math.abs(tasaExistente - tasaNumOriginal) < 0.000001;
            
            return mismoImpuesto && mismaTasa;
          });
          
          if (existing) {
            existing.importe += importeValue;
            console.log(`[prepareInvoiceData] Impuesto existente actualizado: ${existing.impuesto} ${existing.tasaOCuota}, nuevo importe: ${existing.importe}`);
          } else {
            // Mapear código de impuesto a nombre legible
            const impuestoNombre = getImpuestoNombre(tax.impuesto);
            // Formatear tasaOCuota para que sea más legible (convertir 0.160000 a 16%)
            let tasaFormateada = tax.tasaOCuota || '0.000000';
            if (tax.tipoFactor === 'Tasa' && tasaFormateada) {
              const tasaNum = parseFloat(tasaFormateada.toString());
              if (!isNaN(tasaNum)) {
                tasaFormateada = `${(tasaNum * 100).toFixed(0)}%`;
              }
            }
            impuestosTraslados.push({
              impuesto: impuestoNombre, // Usar nombre legible en lugar de código
              impuestoCodigo: tax.impuesto, // Guardar código original por si se necesita
              tipoFactor: tax.tipoFactor || 'Tasa',
              tasaOCuota: tasaFormateada,
              importe: importeValue,
            });
            console.log(`[prepareInvoiceData] Nuevo impuesto agregado: ${impuestoNombre} ${tasaFormateada}, importe: ${importeValue}`);
          }
        } else if (tax.tipo === 'RETENCION' && importeValue > 0) {
          const existing = impuestosRetenciones.find(t => t.impuesto === tax.impuesto);
          if (existing) {
            existing.importe += importeValue;
          } else {
            const impuestoNombre = getImpuestoNombre(tax.impuesto);
            impuestosRetenciones.push({
              impuesto: impuestoNombre,
              impuestoCodigo: tax.impuesto,
              importe: importeValue,
            });
          }
        }
      });
    }
  });

  const totalTraslados = impuestosTraslados.reduce((sum, t) => sum + t.importe, 0);
  const totalRetenciones = impuestosRetenciones.reduce((sum, t) => sum + t.importe, 0);
  
  console.log('[prepareInvoiceData] Resumen de impuestos:', {
    traslados: impuestosTraslados.length,
    retenciones: impuestosRetenciones.length,
    totalTraslados,
    totalRetenciones,
    detalleTraslados: impuestosTraslados.map(t => ({ impuesto: t.impuesto, importe: t.importe }))
  });

  // Construir dirección completa del receptor si existe
  let direccionCompleta = '';
  if (receptor && receptor.calle) {
    const partes = [
      receptor.calle,
      receptor.numeroExterior,
      receptor.numeroInterior,
      receptor.colonia,
      receptor.municipio,
      receptor.estado,
      receptor.codigoPostal,
    ].filter(Boolean);
    direccionCompleta = partes.join(', ');
  } else if (receptor && receptor.domicilioFiscal) {
    // Si no hay calle pero hay domicilio fiscal, usar ese
    direccionCompleta = receptor.domicilioFiscal;
  }

  return {
    uuid: invoice.uuid,
    serie: invoice.serie,
    folio: invoice.folio,
    tipoComprobante: invoice.tipoComprobante,
    fecha: invoice.fecha ? new Date(invoice.fecha).toLocaleString('es-MX') : '',
    lugarExpedicion: invoice.lugarExpedicion,
    moneda: invoice.moneda || 'MXN',
    tipoCambio: invoice.tipoCambio ? Number(invoice.tipoCambio) : null,
    metodoPago: invoice.metodoPago,
    formaPago: invoice.formaPago,
    condicionesPago: invoice.condicionesPago,
    exportacion: invoice.exportacion,
    subtotal: Number(invoice.subtotal),
    descuento: invoice.descuento ? Number(invoice.descuento) : null,
    total: Number(invoice.total),
    totalConLetra: invoice.totalConLetra,
    emisor: {
      rfc: emitter.rfc,
      razonSocial: emitter.razonSocial,
      nombreComercial: emitter.nombreComercial,
      regimenFiscal: emitter.regimenFiscal,
      domicilioFiscal: emitter.domicilioFiscal,
      correo: emitter.correo,
      telefono: emitter.telefono,
    },
    receptor: receptor ? {
      rfc: receptor.rfc || invoice.rfcReceptor || '',
      nombre: receptor.nombre || invoice.nombreReceptor || '',
      regimenFiscal: receptor.regimenFiscal || '',
      usoCFDI: receptor.usoCFDI || '',
      domicilioFiscal: receptor.domicilioFiscal || '',
      calle: receptor.calle || null,
      numeroExterior: receptor.numeroExterior || null,
      numeroInterior: receptor.numeroInterior || null,
      colonia: receptor.colonia || null,
      municipio: receptor.municipio || null,
      estado: receptor.estado || null,
      codigoPostal: receptor.codigoPostal || null,
      pais: receptor.pais || 'México',
      correo: receptor.correo || null,
      telefono: receptor.telefono || null,
      direccionCompleta,
    } : {
      rfc: invoice.rfcReceptor || '',
      nombre: invoice.nombreReceptor || '',
      regimenFiscal: '',
      usoCFDI: '',
      domicilioFiscal: '',
      calle: null,
      numeroExterior: null,
      numeroInterior: null,
      colonia: null,
      municipio: null,
      estado: null,
      codigoPostal: null,
      pais: 'México',
      correo: null,
      telefono: null,
      direccionCompleta: '',
    },
    conceptos: concepts.map(c => {
      // Calcular el total de impuestos para este concepto
      const totalImpuestos = c.taxes?.reduce((sum: number, t: any) => {
        return sum + (t.importe ? Number(t.importe) : 0);
      }, 0) || 0;

      return {
        position: c.position,
        claveProdServ: c.claveProdServ,
        noIdentificacion: c.noIdentificacion,
        cantidad: Number(c.cantidad), // Pasar como número para que el template-engine lo formatee
        claveUnidad: c.claveUnidad,
        unidad: c.unidad,
        descripcion: c.descripcion,
        valorUnitario: Number(c.valorUnitario), // Pasar como número
        importe: Number(c.importe), // Pasar como número
        descuento: c.descuento ? Number(c.descuento) : null, // Pasar como número
        objetoImp: c.objetoImp,
        totalImpuestos: totalImpuestos, // Total de impuestos calculado
        taxes: c.taxes?.map((t: any) => ({
          tipo: t.tipo,
          base: Number(t.base), // Pasar como número
          impuesto: t.impuesto,
          tipoFactor: t.tipoFactor,
          tasaOCuota: t.tasaOCuota,
          importe: t.importe ? Number(t.importe) : null, // Pasar como número
        })) || [],
      };
    }),
    relatedCfdis: relatedCfdis.map(rc => ({
      tipoRelacion: rc.tipoRelacion,
      uuid: rc.uuid,
    })),
    globalData: globalData ? {
      periodicidad: globalData.periodicidad,
      meses: globalData.meses,
      anio: globalData.anio,
    } : null,
    noCertificadoEmisor: invoice.noCertificadoEmisor,
    noCertificadoSAT: invoice.noCertificadoSAT,
    fechaTimbrado: invoice.fechaTimbrado ? new Date(invoice.fechaTimbrado).toLocaleString('es-MX') : null,
    selloDigital: invoice.selloDigital,
    selloSAT: invoice.selloSAT,
    cadenaOriginal: invoice.cadenaOriginal,
    qrCodeBase64: invoice.qrCodeBase64,
    impuestos: {
      traslados: impuestosTraslados,
      retenciones: impuestosRetenciones,
      totalTraslados,
      totalRetenciones,
    },
  };
}

