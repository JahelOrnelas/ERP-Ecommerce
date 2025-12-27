/**
 * Generador de plantillas Excel para importación de productos
 * Crea plantillas básicas y completas con ejemplos de datos
 */

import * as XLSX from 'xlsx';
import { PRODUCT_IMPORT_SCHEMA } from './product-import-schema';

/**
 * Campos adicionales para la plantilla completa
 * Estos son campos que están en PRODUCT_IMPORT_SCHEMA pero se muestran después de precios/stocks
 * en la plantilla completa para mejor organización
 */
const getExtendedFields = () => {
  // Campos que van después de precios y stocks en la plantilla completa
  return PRODUCT_IMPORT_SCHEMA.filter(f =>
    ['ivaRate', 'iepsRate', 'category', 'brand', 'model', 'year', 'color', 'size', 'includeOnline'].includes(f.key)
    // Nota: claveSat va antes de precios, no en extendedFields
  );
};

const getImageField = () => {
  // Campo de imágenes que va después de campos básicos y antes de precios
  return PRODUCT_IMPORT_SCHEMA.find(f => f.key === 'images');
};

/**
 * Genera datos de ejemplo para la plantilla
 * IMPORTANTE: Los valores deben estar en el mismo orden que los headers generados
 */
function generateExampleData(
  basic: boolean = false,
  priceLists: Array<{ id: string; name: string; isDefault: boolean }> = [],
  branches: Array<{ id: string; name: string; code: string; isDefault: boolean }> = []
): any[][] {
  // Obtener campos en el mismo orden que generateHeaders()
  // Campos básicos (sin price, sin images y sin los que van al final en plantilla completa)
  const baseFields = PRODUCT_IMPORT_SCHEMA.filter(f =>
    f.key !== 'price' &&
    f.key !== 'images' &&
    !['ivaRate', 'iepsRate', 'category', 'brand', 'model', 'year', 'color', 'size', 'includeOnline', 'claveSat', 'claveUnidad'].includes(f.key)
  );

  // Campo de imágenes (va después de campos básicos, antes de precios)
  const imageField = getImageField();

  // Campo claveSat (va después de campos básicos, antes de precios)
  const claveSatField = PRODUCT_IMPORT_SCHEMA.find(f => f.key === 'claveSat');

  // Campo claveUnidad (va después de claveSat, antes de precios)
  const claveUnidadField = PRODUCT_IMPORT_SCHEMA.find(f => f.key === 'claveUnidad');

  // Campos extendidos (solo para plantilla completa, en el orden correcto)
  const extendedFields = basic ? [] : getExtendedFields();

  // Determinar qué listas de precios y sucursales incluir (en el mismo orden que generateHeaders)
  // IMPORTANTE: Este orden debe coincidir exactamente con el orden usado en generateHeaders()
  const activePriceLists = basic
    ? priceLists.filter(pl => pl.isDefault)
    : [...priceLists]; // Mantener el mismo orden que priceLists

  const activeBranches = basic
    ? branches.filter(b => b.isDefault)
    : [...branches]; // Mantener el mismo orden que branches

  // Función helper para generar valores de precio en el orden correcto
  const generatePriceValues = (basePrice: number, offset: number = 0): number[] => {
    return activePriceLists.map((pl, i) => basePrice + (i * 10) + offset);
  };

  // Función helper para generar valores de stock en el orden correcto
  const generateStockValues = (baseStock: number, offset: number = 0): number[] => {
    return activeBranches.map((b, i) => baseStock + (i * 5) + offset);
  };

  // Función helper para construir una fila completa en el orden correcto
  const buildRow = (
    values: Record<string, any>,
    priceOffset: number = 0,
    stockOffset: number = 0
  ) => {
    const row: any[] = [];

    // 1. Campos básicos (en el orden del esquema)
    baseFields.forEach(field => {
      row.push(values[field.key] ?? '');
    });

    // 2. Campo de imágenes (después de campos básicos, antes de precios)
    if (imageField) {
      row.push(values[imageField.key] ?? '');
    }

    // 2.5. Campo claveSat (después de imágenes, antes de precios)
    if (claveSatField) {
      row.push(values[claveSatField.key] ?? '');
    }

    // 2.6. Campo claveUnidad (después de claveSat, antes de precios)
    if (claveUnidadField) {
      row.push(values[claveUnidadField.key] ?? '');
    }

    // 3. Precios (en el mismo orden que activePriceLists)
    row.push(...generatePriceValues(100.00, priceOffset));

    // 4. Stocks (en el mismo orden que activeBranches)
    row.push(...generateStockValues(10, stockOffset));

    // 5. Campos extendidos (solo en plantilla completa, en el orden correcto)
    if (!basic) {
      extendedFields.forEach(field => {
        row.push(values[field.key] ?? '');
      });
    }

    return row;
  };

  if (basic) {
    return [
      buildRow({
        sku: 'PROD001',
        name: 'Producto Ejemplo 1',
        description: 'Descripción del producto ejemplo',
        cost: 50.00,
        barcode: '1234567890123',
        isActive: 'Si',
        hasTax: 'No',
        weight: 0.5,
        images: 'https://ejemplo.com/img1.jpg,https://ejemplo.com/img2.jpg',
        claveSat: '01010101',
        claveUnidad: 'H87',
      }, 0, 0),
      buildRow({
        sku: 'PROD002',
        name: 'Producto Ejemplo 2',
        description: 'Otra descripción de ejemplo',
        cost: 75.50,
        barcode: '1234567890124',
        isActive: 'Si',
        hasTax: 'No',
        weight: 1.2,
        images: 'https://ejemplo.com/img3.jpg',
        claveSat: '10101500',
        claveUnidad: 'MTR',
      }, 50, 5),
      buildRow({
        sku: 'PROD003',
        name: 'Producto Ejemplo 3',
        description: '',
        cost: 30.00,
        barcode: '',
        isActive: 'Si',
        hasTax: 'Si',
        weight: 0.3,
        claveSat: '',
        claveUnidad: '',
      }, -40, -5),
    ];
  } else {
    return [
      buildRow({
        sku: 'PROD001',
        name: 'Producto Ejemplo 1',
        description: 'Descripción detallada del producto ejemplo',
        cost: 50.00,
        barcode: '1234567890123',
        isActive: 'Si',
        hasTax: 'No',
        weight: 0.5,
        images: 'https://ejemplo.com/img1.jpg,https://ejemplo.com/img2.jpg',
        claveSat: '01010101',
        claveUnidad: 'H87',
        ivaRate: '16',
        iepsRate: '0',
        category: 'Electrónica',
        brand: 'Samsung',
        model: 'Galaxy S21',
        year: '2024',
        color: 'Negro',
        size: 'M',
        includeOnline: 'No',
      }, 0, 0),
      buildRow({
        sku: 'PROD002',
        name: 'Producto Ejemplo 2',
        description: 'Otra descripción de ejemplo',
        cost: 75.50,
        barcode: '1234567890124',
        isActive: 'Si',
        hasTax: 'No',
        weight: 1.2,
        images: 'https://ejemplo.com/img3.jpg,https://ejemplo.com/img4.jpg,https://ejemplo.com/img5.jpg',
        claveSat: '10101500',
        claveUnidad: 'KGM',
        ivaRate: '16',
        iepsRate: '0',
        category: 'Ropa',
        brand: 'Nike,Adidas',
        model: 'Air Max,Ultraboost',
        year: '2023,2024',
        color: 'Blanco,Negro',
        size: 'S,M,L',
        includeOnline: 'Si',
      }, 50, 5),
      buildRow({
        sku: 'PROD003',
        name: 'Producto Ejemplo 3',
        description: '',
        cost: 30.00,
        barcode: '',
        isActive: 'Si',
        hasTax: 'Si',
        weight: 0.3,
        images: '',
        claveSat: '',
        claveUnidad: '',
        ivaRate: '16',
        iepsRate: '0',
        category: 'Hogar',
        brand: 'LG',
        model: 'Smart TV',
        year: '2024',
        color: 'Plata',
        size: '',
        includeOnline: 'No',
      }, -40, -5),
    ];
  }
}

/**
 * Genera los headers para la plantilla
 */
function generateHeaders(
  basic: boolean = false,
  priceLists: Array<{ id: string; name: string; isDefault: boolean }> = [],
  branches: Array<{ id: string; name: string; code: string; isDefault: boolean }> = []
): string[] {
  // Campos básicos (sin price, sin images y sin los que van al final en plantilla completa)
  const baseHeaders = PRODUCT_IMPORT_SCHEMA
    .filter(field =>
      field.key !== 'price' &&
      field.key !== 'images' &&
      !['ivaRate', 'iepsRate', 'category', 'brand', 'model', 'year', 'color', 'size', 'includeOnline', 'claveSat', 'claveUnidad'].includes(field.key)
    )
    .map(field => field.label);

  // Campo de imágenes (después de campos básicos, antes de precios)
  const imageField = getImageField();
  const imageHeader = imageField ? [imageField.label] : [];

  // Campo claveSat (después de imágenes, antes de precios)
  const claveSatField = PRODUCT_IMPORT_SCHEMA.find(f => f.key === 'claveSat');
  const claveSatHeader = claveSatField ? [claveSatField.label] : [];

  // Campo claveUnidad (después de claveSat, antes de precios)
  const claveUnidadField = PRODUCT_IMPORT_SCHEMA.find(f => f.key === 'claveUnidad');
  const claveUnidadHeader = claveUnidadField ? [claveUnidadField.label] : [];

  // Agregar campos dinámicos de precios (en el mismo orden que se usarán en los datos)
  const activePriceLists = basic
    ? priceLists.filter(pl => pl.isDefault)
    : [...priceLists];
  const priceHeaders = activePriceLists.map(pl => `Precio - ${pl.name}`);

  // Agregar campos dinámicos de stock (en el mismo orden que se usarán en los datos)
  const activeBranches = basic
    ? branches.filter(b => b.isDefault)
    : [...branches];
  const stockHeaders = activeBranches.map(b => `Stock - ${b.name}`);

  if (basic) {
    return [...baseHeaders, ...imageHeader, ...claveSatHeader, ...claveUnidadHeader, ...priceHeaders, ...stockHeaders];
  }

  // Agregar campos extendidos para plantilla completa (en el orden correcto)
  const extendedHeaders = getExtendedFields().map(f => f.label);
  return [...baseHeaders, ...imageHeader, ...claveSatHeader, ...claveUnidadHeader, ...priceHeaders, ...stockHeaders, ...extendedHeaders];
}

/**
 * Crea una hoja de información/instrucciones para la plantilla
 */
function createInstructionsSheet(basic: boolean = false): XLSX.WorkSheet {
  const instructions: any[][] = [];

  instructions.push(['INSTRUCCIONES DE USO DE LA PLANTILLA']);
  instructions.push([]);
  instructions.push(['Esta plantilla le ayudará a importar productos al sistema.']);
  instructions.push([]);

  instructions.push(['CAMPOS REQUERIDOS (deben tener valor):']);
  const requiredFields = PRODUCT_IMPORT_SCHEMA.filter(f => f.required && f.key !== 'price');
  requiredFields.forEach(field => {
    instructions.push([`- ${field.label}: ${field.description || 'Campo requerido'}`]);
  });
  instructions.push(['- Precio: Debe especificar al menos un precio en alguna lista de precios']);

  instructions.push([]);
  instructions.push(['CAMPOS OPCIONALES:']);
  const optionalFields = PRODUCT_IMPORT_SCHEMA.filter(f => !f.required && f.key !== 'price');
  optionalFields.forEach(field => {
    instructions.push([`- ${field.label}: ${field.description || 'Campo opcional'}`]);
  });

  instructions.push([]);
  instructions.push(['IMÁGENES:']);
  instructions.push(['- El campo "Imágenes" permite importar URLs de imágenes separadas por comas']);
  instructions.push(['- Formato: https://ejemplo.com/img1.jpg,https://ejemplo.com/img2.jpg']);
  instructions.push(['- Las URLs deben ser válidas (deben comenzar con http:// o https://)']);
  instructions.push(['- Máximo 8 imágenes por producto']);
  instructions.push(['- Si una URL es inválida, se omitirá pero no bloqueará la importación']);
  instructions.push(['- El campo es opcional (puede dejarlo vacío)']);

  instructions.push([]);
  instructions.push(['PRECIOS Y STOCKS:']);
  instructions.push(['- Los precios se asignan por lista de precios (ej: "Precio - Lista General")']);
  instructions.push(['- Los stocks se asignan por sucursal (ej: "Stock - Sucursal Centro")']);
  instructions.push(['- Debe especificar al menos un precio válido']);
  instructions.push(['- Los stocks son opcionales (si no se especifica, se inicializa en 0)']);

  if (!basic) {
    instructions.push([]);
    instructions.push(['CAMPOS ADICIONALES (Características):']);
    getExtendedFields().forEach(field => {
      instructions.push([`- ${field.label}: ${field.description || 'Campo opcional'}`]);
    });
    instructions.push([]);
    instructions.push(['NOTA: Para campos de características (Marca, Modelo, Año, Color, Talla):']);
    instructions.push(['- Puede dejar el campo vacío si no aplica']);
    instructions.push(['- Para múltiples valores, sepárelos con comas (ej: "Negro,Blanco")']);
    instructions.push(['- Los valores deben existir previamente en el sistema']);
  }

  instructions.push([]);
  instructions.push(['FORMATOS DE DATOS:']);
  instructions.push(['- Números decimales: Use punto (.) como separador decimal (ej: 100.50)']);
  instructions.push(['- Valores booleanos (Si/No): Use "Si" o "No"']);
  instructions.push(['- Fechas: No se incluyen en esta plantilla']);

  instructions.push([]);
  instructions.push(['IMPORTANTE:']);
  instructions.push(['- No elimine la fila de encabezados']);
  instructions.push(['- Puede eliminar las filas de ejemplo antes de agregar sus datos']);
  instructions.push(['- Asegúrese de que los SKU sean únicos']);
  instructions.push(['- Los precios y costos deben ser mayores a 0']);

  const ws = XLSX.utils.aoa_to_sheet(instructions);

  // Ajustar ancho de columna
  ws['!cols'] = [{ wch: 80 }];

  return ws;
}

/**
 * Genera una plantilla Excel básica
 */
export async function generateBasicTemplate(): Promise<Blob> {
  // Obtener listas de precios y sucursales del servidor
  const schemaResponse = await fetch('/api/products/import/schema');
  const schema = schemaResponse.ok ? await schemaResponse.json() : { priceLists: [], branches: [] };

  const headers = generateHeaders(true, schema.priceLists || [], schema.branches || []);
  const exampleData = generateExampleData(true, schema.priceLists || [], schema.branches || []);

  // Crear workbook
  const wb = XLSX.utils.book_new();

  // Hoja de datos (PRIMERA hoja)
  const data = [headers, ...exampleData];
  const ws = XLSX.utils.aoa_to_sheet(data);

  // Ajustar ancho de columnas
  ws['!cols'] = headers.map((_, i) => {
    const header = headers[i];
    if (header === 'Nombre') return { wch: 30 };
    if (header === 'Descripción') return { wch: 40 };
    if (header === 'Imágenes') return { wch: 50 };
    if (header.startsWith('Precio -')) return { wch: 18 };
    if (header.startsWith('Stock -')) return { wch: 18 };
    return { wch: 15 };
  });

  XLSX.utils.book_append_sheet(wb, ws, 'Productos');

  // Hoja de instrucciones (SEGUNDA hoja)
  const instructionsSheet = createInstructionsSheet(true);
  XLSX.utils.book_append_sheet(wb, instructionsSheet, 'Instrucciones');

  // Generar archivo
  const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

/**
 * Genera una plantilla Excel completa con todas las características
 */
export async function generateCompleteTemplate(): Promise<Blob> {
  // Obtener listas de precios y sucursales del servidor
  const schemaResponse = await fetch('/api/products/import/schema');
  const schema = schemaResponse.ok ? await schemaResponse.json() : { priceLists: [], branches: [] };

  const headers = generateHeaders(false, schema.priceLists || [], schema.branches || []);
  const exampleData = generateExampleData(false, schema.priceLists || [], schema.branches || []);

  // Crear workbook
  const wb = XLSX.utils.book_new();

  // Hoja de datos (PRIMERA hoja)
  const data = [headers, ...exampleData];
  const ws = XLSX.utils.aoa_to_sheet(data);

  // Ajustar ancho de columnas
  ws['!cols'] = headers.map((_, i) => {
    const header = headers[i];
    if (header === 'Nombre') return { wch: 30 };
    if (header === 'Descripción') return { wch: 40 };
    if (header === 'Imágenes') return { wch: 50 };
    if (header.startsWith('Precio -')) return { wch: 18 };
    if (header.startsWith('Stock -')) return { wch: 18 };
    // Campos extendidos
    if (header === 'Categoría' || header === 'Marca' || header === 'Modelo') return { wch: 20 };
    return { wch: 15 };
  });

  XLSX.utils.book_append_sheet(wb, ws, 'Productos');

  // Hoja de instrucciones (SEGUNDA hoja)
  const instructionsSheet = createInstructionsSheet(false);
  XLSX.utils.book_append_sheet(wb, instructionsSheet, 'Instrucciones');

  // Generar archivo
  const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

/**
 * Descarga una plantilla Excel
 */
export async function downloadTemplate(templateType: 'basic' | 'complete'): Promise<void> {
  try {
    const blob = templateType === 'basic'
      ? await generateBasicTemplate()
      : await generateCompleteTemplate();

    const filename = templateType === 'basic'
      ? 'plantilla-productos-basica.xlsx'
      : 'plantilla-productos-completa.xlsx';

    // Crear link de descarga
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  } catch (error) {
    console.error('Error al generar plantilla:', error);
    throw error;
  }
}

