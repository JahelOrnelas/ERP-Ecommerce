/**
 * Generador de PDFs para facturas electrónicas usando Puppeteer
 */

import puppeteer, { Browser, Page } from 'puppeteer';
import QRCode from 'qrcode';
import { prisma } from '../prisma';
import { loadTemplate, renderInvoiceTemplate, prepareInvoiceData, type TemplateConfig } from './templates/template-engine';
import path from 'path';
import { existsSync, readFileSync } from 'fs';

// Instancia global del navegador para reutilización
let browserInstance: Browser | null = null;

/**
 * Obtiene o crea una instancia del navegador Puppeteer
 */
async function getBrowser(): Promise<Browser> {
  if (browserInstance && browserInstance.connected) {
    return browserInstance;
  }

  browserInstance = await puppeteer.launch({
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
    ],
  });

  // Cerrar el navegador cuando el proceso termine
  process.on('exit', async () => {
    if (browserInstance) {
      await browserInstance.close();
    }
  });

  return browserInstance;
}

/**
 * Convierte una URL relativa a base64 para que Puppeteer pueda usarla
 * Si es una URL base64, la retorna sin cambios
 * Si es una URL relativa (empieza con /uploads/), la convierte a base64
 */
function convertImageUrlToBase64(imageUrl: string | null | undefined): string | null {
  if (!imageUrl) return null;

  // Si es base64, retornar sin cambios
  if (imageUrl.startsWith('data:')) {
    return imageUrl;
  }

  // Si es una URL relativa que empieza con /uploads/, convertir a base64
  if (imageUrl.startsWith('/uploads/')) {
    const absolutePath = path.join(process.cwd(), 'public', imageUrl);

    // Verificar que el archivo existe
    if (existsSync(absolutePath)) {
      try {
        // Leer el archivo y convertir a base64
        const fileBuffer = readFileSync(absolutePath);

        // Determinar el tipo MIME basado en la extensión
        const ext = path.extname(absolutePath).toLowerCase();
        let mimeType = 'image/png';
        if (ext === '.jpg' || ext === '.jpeg') mimeType = 'image/jpeg';
        else if (ext === '.webp') mimeType = 'image/webp';
        else if (ext === '.svg') mimeType = 'image/svg+xml';

        // Convertir a base64
        const base64 = fileBuffer.toString('base64');
        return `data:${mimeType};base64,${base64}`;
      } catch (error) {
        console.error(`Error leyendo imagen ${absolutePath}:`, error);
        return null;
      }
    } else {
      console.warn(`Imagen no encontrada en: ${absolutePath}`);
      return null;
    }
  }

  // Si ya es una URL absoluta o file://, intentar convertirla también
  // (por si acaso hay URLs absolutas que necesiten conversión)
  return imageUrl;
}

/**
 * Genera el código QR para el CFDI
 */
async function generateQRCode(invoice: any, emitter: any): Promise<string> {
  // Formato del QR según el SAT:
  // https://verificacfdi.facturaelectronica.sat.gob.mx/default.aspx?&id={UUID}&re={RFC Emisor}&rr={RFC Receptor}&tt={Total}&fe={Últimos 8 caracteres del sello}

  const uuid = invoice.uuid;
  const rfcEmisor = emitter.rfc;
  const rfcReceptor = invoice.rfcReceptor;
  const total = Number(invoice.total).toFixed(6).padStart(17, '0');
  const sello = invoice.selloDigital ? invoice.selloDigital.slice(-8) : '';

  const qrData = `https://verificacfdi.facturaelectronica.sat.gob.mx/default.aspx?&id=${uuid}&re=${rfcEmisor}&rr=${rfcReceptor}&tt=${total}&fe=${sello}`;

  // Generar QR en base64
  const qrBase64 = await QRCode.toDataURL(qrData, {
    errorCorrectionLevel: 'M',
    type: 'image/png',
    width: 200,
    margin: 1,
  });

  // Retornar solo la parte base64 (sin el prefijo data:image/png;base64,)
  return qrBase64.split(',')[1];
}

/**
 * Genera el PDF de una factura
 */
export async function generateInvoicePdf(
  invoiceId: string,
  templateId?: string
): Promise<string> {
  try {
    // 1. Cargar la factura completa con todas sus relaciones
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        emitter: true,
        receptor: true,
        concepts: {
          include: {
            taxes: true,
          },
          orderBy: {
            position: 'asc',
          },
        },
        relatedCfdis: true,
        globalData: true,
      },
    });

    if (!invoice) {
      throw new Error('Factura no encontrada');
    }

    // 2. Obtener la plantilla del tenant o usar la default
    let template;
    if (templateId) {
      template = await prisma.invoiceTemplate.findFirst({
        where: {
          id: templateId,
          tenantId: invoice.tenantId,
        },
      });
    } else {
      template = await prisma.invoiceTemplate.findFirst({
        where: {
          tenantId: invoice.tenantId,
          isDefault: true,
        },
      });
    }

    // Si no hay plantilla, usar valores por defecto
    const templateConfig = template?.config as any || {};

    // Convertir URLs relativas a base64 para Puppeteer
    const logoUrl = convertImageUrlToBase64(template?.logoUrl || null);
    const watermarkUrl = convertImageUrlToBase64(templateConfig.watermarkUrl || null);

    const config: TemplateConfig = {
      layoutVariant: (template?.layoutVariant as TemplateConfig['layoutVariant']) || 'classic-vertical',
      primaryColor: template?.primaryColor || '#000000',
      logoUrl,
      fontFamily: template?.fontFamily || 'Arial, sans-serif',
      fontSizeHeader: template?.fontSizeHeader || 14,
      fontSizeBody: template?.fontSizeBody || 10,
      textAlignment: (template?.textAlignment as TemplateConfig['textAlignment']) || 'left',
      marginTop: templateConfig.marginTop ?? 0.5,
      marginRight: templateConfig.marginRight ?? 0.5,
      marginBottom: templateConfig.marginBottom ?? 0.5,
      marginLeft: templateConfig.marginLeft ?? 0.5,
      lineHeight: templateConfig.lineHeight ?? 1.4,
      watermarkUrl,
      watermarkOpacity: templateConfig.watermarkOpacity ?? 0.3,
      watermarkPosition: templateConfig.watermarkPosition || 'center',
    };

    // 3. Generar el código QR si no existe
    let qrCodeBase64 = invoice.qrCodeBase64;
    if (!qrCodeBase64 && invoice.selloDigital) {
      qrCodeBase64 = await generateQRCode(invoice, invoice.emitter);

      // Guardar el QR en la base de datos para futuras generaciones
      await prisma.invoice.update({
        where: { id: invoiceId },
        data: { qrCodeBase64 },
      });
    }

    // 4. Preparar los datos de la factura
    const invoiceData = prepareInvoiceData(
      { ...invoice, qrCodeBase64 },
      invoice.emitter,
      invoice.receptor,
      invoice.concepts,
      invoice.relatedCfdis,
      invoice.globalData
    );

    // 5. Generar el PDF con Puppeteer
    const browser = await getBrowser();
    const page: Page = await browser.newPage();

    try {
      // Configurar el viewport para que coincida con el tamaño de página Letter
      // Esto asegura que las mediciones sean consistentes con el PDF final
      await page.setViewport({
        width: 816, // 8.5in * 96 DPI
        height: 1056, // 11in * 96 DPI
        deviceScaleFactor: 1,
      });

      // 6. Cargar la plantilla HTML
      const templateHtml = await loadTemplate(config.layoutVariant);

      // 7. Renderizar la plantilla HTML con detección dinámica de paginación
      // Pasamos la página de Puppeteer para que pueda medir el contenido
      const html = await renderInvoiceTemplate(templateHtml, invoiceData, config, page);

      // Validar que el HTML tenga contenido
      if (!html || html.trim().length === 0) {
        throw new Error('El HTML renderizado está vacío');
      }

      // Verificar que el HTML tenga estructura básica
      if (!html.includes('<html') && !html.includes('<!DOCTYPE')) {
        console.warn('El HTML no tiene estructura básica, puede causar problemas');
      }

      // 8. Configurar el contenido HTML (puede que ya esté configurado por las mediciones)
      // Limpiar y reconfigurar para asegurar consistencia
      await page.setContent(html, {
        waitUntil: 'networkidle0', // Esperar a que la red esté inactiva (más confiable que 'load')
        timeout: 30000, // Timeout de 30 segundos
      });

      // Esperar a que todo se renderice completamente
      // Esperar a que las imágenes y recursos se carguen
      await page.evaluate(() => {
        return new Promise<void>((resolve) => {
          // Verificar que todas las imágenes se hayan cargado
          const images = Array.from(document.images);
          const imagePromises = images.map((img) => {
            if (img.complete) return Promise.resolve();
            return new Promise<void>((resolveImg) => {
              img.onload = () => resolveImg();
              img.onerror = () => resolveImg(); // Continuar aunque falle
            });
          });

          Promise.all(imagePromises).then(() => {
            // Esperar un momento adicional para que los estilos se apliquen
            setTimeout(() => resolve(), 300);
          });
        });
      });

      // 9. Generar el PDF con márgenes de 0 porque el padding del body ya proporciona los márgenes
      // El body tiene padding: 0.2in, así que no necesitamos márgenes adicionales en Puppeteer
      // Esto asegura que los márgenes sean consistentes y no se dupliquen
      const pdfData = await page.pdf({
        format: 'Letter', // Tamaño carta (8.5" x 11")
        printBackground: true,
        margin: {
          top: '0in', // Sin margen porque el body tiene padding
          right: '0in', // Sin margen porque el body tiene padding
          bottom: '0in', // Sin margen porque el body tiene padding
          left: '0in', // Sin margen porque el body tiene padding
        },
      });

      // Asegurar que sea un Buffer de Node.js (Puppeteer puede retornar Uint8Array)
      const pdfBuffer = Buffer.isBuffer(pdfData) ? pdfData : Buffer.from(pdfData);

      // Verificar que el PDF se haya generado correctamente
      if (!pdfBuffer || pdfBuffer.length === 0) {
        throw new Error('El buffer del PDF está vacío');
      }

      // Verificar que el PDF tenga el header correcto (%PDF)
      const pdfHeader = pdfBuffer.slice(0, 4).toString('ascii');
      if (pdfHeader !== '%PDF') {
        const headerBytes = Array.from(pdfBuffer.slice(0, 4));
        throw new Error(`El PDF generado no tiene un header válido. Header recibido: ${pdfHeader} (bytes: ${headerBytes.join(',')})`);
      }

      // Convertir a base64
      const pdfBase64 = pdfBuffer.toString('base64');

      // Verificar que el base64 se pueda decodificar correctamente
      try {
        const testBuffer = Buffer.from(pdfBase64, 'base64');
        const testHeader = testBuffer.slice(0, 4).toString('ascii');
        if (testHeader !== '%PDF') {
          throw new Error('El base64 generado no se puede decodificar correctamente');
        }
      } catch (error) {
        console.error('Error verificando el base64:', error);
        throw new Error('El base64 generado no es válido');
      }

      return pdfBase64;
    } finally {
      await page.close();
    }
  } catch (error) {
    console.error('Error generando PDF de factura:', error);
    throw new Error(`Error al generar PDF: ${error instanceof Error ? error.message : 'Error desconocido'}`);
  }
}

/**
 * Cierra el navegador Puppeteer (útil para cleanup en tests o shutdown)
 */
export async function closeBrowser(): Promise<void> {
  if (browserInstance) {
    await browserInstance.close();
    browserInstance = null;
  }
}

/**
 * Genera y guarda el PDF de una factura en la base de datos
 */
export async function generateAndSaveInvoicePdf(
  invoiceId: string,
  templateId?: string
): Promise<string> {
  const pdfBase64 = await generateInvoicePdf(invoiceId, templateId);

  // Guardar el PDF en la base de datos
  await prisma.invoice.update({
    where: { id: invoiceId },
    data: { pdfBase64 },
  });

  return pdfBase64;
}

/**
 * Genera un PDF de prueba con datos mock para verificar la configuración del template
 * No requiere una factura en la base de datos
 */
export async function generateTestInvoicePdf(
  config: TemplateConfig,
  mockData?: any
): Promise<string> {
  try {
    // Datos mock por defecto si no se proporcionan
    const defaultMockData = {
      emisor: {
        rfc: 'ABC123456789',
        razonSocial: 'Mi Empresa S.A. de C.V.',
        nombreComercial: 'Mi Empresa',
        regimenFiscal: '601 - General de Ley Personas Morales',
        domicilioFiscal: '12345',
        telefono: '(55) 1234-5678',
        correo: 'contacto@miempresa.com'
      },
      receptor: {
        rfc: 'XYZ987654321',
        nombre: 'Cliente Ejemplo S.A. de C.V.',
        domicilioFiscal: '54321',
        regimenFiscal: '601 - General de Ley Personas Morales',
        usoCFDI: 'G01 - Adquisición de mercancías',
        calle: 'Av. Ejemplo',
        numeroExterior: '456',
        numeroInterior: 'Int. 2',
        colonia: 'Col. Industrial',
        municipio: 'Ciudad',
        estado: 'Estado',
        codigoPostal: '54321',
        pais: 'México',
        correo: 'cliente@ejemplo.com',
        telefono: '(55) 9876-5432'
      },
      comprobante: {
        uuid: '12345678-1234-1234-1234-123456789012',
        serie: 'A',
        folio: '0001',
        tipoComprobante: 'I - Ingreso',
        fecha: new Date().toLocaleString('es-MX'),
        metodoPago: 'PUE - Pago en una exhibición',
        formaPago: '03 - Transferencia electrónica de fondos',
        lugarExpedicion: '12345',
        moneda: 'MXN',
        tipoCambio: null,
        condicionesPago: 'Contado',
        exportacion: '01 - No aplica'
      },
      conceptos: [
        {
          cantidad: 10,
          unidad: 'Pieza',
          claveUnidad: 'H87',
          claveProdServ: '01010101',
          descripcion: 'Producto de ejemplo con descripción detallada',
          valorUnitario: 100.00,
          importe: 1000.00,
          descuento: 0,
          objetoImp: '02',
          taxes: [
            {
              tipo: 'TRASLADO',
              base: 1000.00,
              impuesto: '002',
              tipoFactor: 'Tasa',
              tasaOCuota: '0.160000',
              importe: 160.00
            }
          ]
        },
        {
          cantidad: 5,
          unidad: 'Servicio',
          claveUnidad: 'E48',
          claveProdServ: '80101500',
          noIdentificacion: 'SERV-001',
          descripcion: 'Servicio de ejemplo profesional',
          valorUnitario: 200.00,
          importe: 1000.00,
          descuento: 50.00,
          objetoImp: '02',
          taxes: [
            {
              tipo: 'TRASLADO',
              base: 950.00,
              impuesto: '002',
              tipoFactor: 'Tasa',
              tasaOCuota: '0.160000',
              importe: 152.00
            },
            {
              tipo: 'TRASLADO',
              base: 950.00,
              impuesto: '003',
              tipoFactor: 'Tasa',
              tasaOCuota: '0.080000',
              importe: 76.00
            }
          ]
        },
        {
          cantidad: 2,
          unidad: 'Unidad',
          claveUnidad: 'C81',
          claveProdServ: '50151501',
          descripcion: 'Producto con IVA solamente',
          valorUnitario: 500.00,
          importe: 1000.00,
          descuento: 0,
          objetoImp: '02',
          taxes: [
            {
              tipo: 'TRASLADO',
              base: 1000.00,
              impuesto: '002',
              tipoFactor: 'Tasa',
              tasaOCuota: '0.160000',
              importe: 160.00
            }
          ]
        },
        {
          cantidad: 3,
          unidad: 'Kilogramo',
          claveUnidad: 'KGM',
          claveProdServ: '10101500',
          descripcion: 'Materia prima para producción',
          valorUnitario: 150.00,
          importe: 450.00,
          descuento: 0,
          objetoImp: '02',
          taxes: [
            {
              tipo: 'TRASLADO',
              base: 450.00,
              impuesto: '002',
              tipoFactor: 'Tasa',
              tasaOCuota: '0.160000',
              importe: 72.00
            }
          ]
        },
        {
          cantidad: 8,
          unidad: 'Metro',
          claveUnidad: 'MTR',
          claveProdServ: '10101600',
          descripcion: 'Material textil de alta calidad',
          valorUnitario: 75.00,
          importe: 600.00,
          descuento: 25.00,
          objetoImp: '02',
          taxes: [
            {
              tipo: 'TRASLADO',
              base: 575.00,
              impuesto: '002',
              tipoFactor: 'Tasa',
              tasaOCuota: '0.160000',
              importe: 92.00
            }
          ]
        },
        {
          cantidad: 1,
          unidad: 'Lote',
          claveUnidad: 'LOT',
          claveProdServ: '80101500',
          descripcion: 'Servicio de consultoría especializada',
          valorUnitario: 5000.00,
          importe: 5000.00,
          descuento: 500.00,
          objetoImp: '02',
          taxes: [
            {
              tipo: 'TRASLADO',
              base: 4500.00,
              impuesto: '002',
              tipoFactor: 'Tasa',
              tasaOCuota: '0.160000',
              importe: 720.00
            }
          ]
        },
        {
          cantidad: 12,
          unidad: 'Pieza',
          claveUnidad: 'H87',
          claveProdServ: '01010101',
          descripcion: 'Componente electrónico estándar',
          valorUnitario: 50.00,
          importe: 600.00,
          descuento: 0,
          objetoImp: '02',
          taxes: [
            {
              tipo: 'TRASLADO',
              base: 600.00,
              impuesto: '002',
              tipoFactor: 'Tasa',
              tasaOCuota: '0.160000',
              importe: 96.00
            }
          ]
        },
        {
          cantidad: 4,
          unidad: 'Caja',
          claveUnidad: 'XBX',
          claveProdServ: '10101700',
          descripcion: 'Embalaje y empaque profesional',
          valorUnitario: 120.00,
          importe: 480.00,
          descuento: 30.00,
          objetoImp: '02',
          taxes: [
            {
              tipo: 'TRASLADO',
              base: 450.00,
              impuesto: '002',
              tipoFactor: 'Tasa',
              tasaOCuota: '0.160000',
              importe: 72.00
            }
          ]
        },
        {
          cantidad: 6,
          unidad: 'Hora',
          claveUnidad: 'HUR',
          claveProdServ: '80101500',
          descripcion: 'Servicio de mantenimiento técnico',
          valorUnitario: 300.00,
          importe: 1800.00,
          descuento: 0,
          objetoImp: '02',
          taxes: [
            {
              tipo: 'TRASLADO',
              base: 1800.00,
              impuesto: '002',
              tipoFactor: 'Tasa',
              tasaOCuota: '0.160000',
              importe: 288.00
            }
          ]
        },
        {
          cantidad: 20,
          unidad: 'Pieza',
          claveUnidad: 'H87',
          claveProdServ: '01010101',
          descripcion: 'Producto de consumo masivo',
          valorUnitario: 25.00,
          importe: 500.00,
          descuento: 0,
          objetoImp: '02',
          taxes: [
            {
              tipo: 'TRASLADO',
              base: 500.00,
              impuesto: '002',
              tipoFactor: 'Tasa',
              tasaOCuota: '0.160000',
              importe: 80.00
            }
          ]
        }
      ],
      subtotal: 12430.00,
      descuento: 605.00,
      total: 14054.80,
      totalConLetra: 'CATORCE MIL CINCUENTA Y CUATRO PESOS 80/100 M.N.',
      impuestos: {
        traslados: [
          {
            nombre: 'IVA',
            impuesto: '002',
            tipoFactor: 'Tasa',
            tasaOCuota: '0.160000',
            importe: 2229.80
          },
          {
            nombre: 'IEPS',
            impuesto: '003',
            tipoFactor: 'Tasa',
            tasaOCuota: '0.080000',
            importe: 76.00
          }
        ],
        retenciones: [],
        totalTraslados: 2305.80,
        totalRetenciones: 0
      },
      relatedCfdis: [
        {
          tipoRelacion: '04 - Sustitución de CFDI previos',
          uuid: '98765432-4321-4321-4321-210987654321'
        }
      ],
      globalData: {
        periodicidad: '01 - Diario',
        meses: '12',
        anio: '2024'
      },
      certificados: {
        noCertificadoEmisor: '20001000000300022815',
        noCertificadoSAT: '00001000000504465028',
        fechaTimbrado: new Date().toLocaleString('es-MX')
      },
      selloDigital: 'ABCD1234EFGH5678IJKL9012MNOP3456QRST7890UVWX1234YZAB5678CDEF9012GHIJ3456KLMN7890OPQR1234STUV5678WXYZ9012ABCD3456EFGH7890IJKL1234MNOP5678QRST9012',
      selloSAT: 'ZYXW9876VUTR5432PONM1098LKJI6543HGFE2109DCBA8765ZYXW4321VUTR0987PONM6543LKJI2109HGFE8765DCBA4321ZYXW0987VUTR6543PONM2109LKJI8765HGFE4321',
      cadenaOriginal: '||1.1|12345678-1234-1234-1234-123456789012|2024-12-03T19:30:00|ABC123456789|ABCD1234EFGH5678IJKL9012MNOP3456QRST7890|20001000000300022815||',
      qrCode: 'https://verificacfdi.facturaelectronica.sat.gob.mx/default.aspx?re=ABC123456789&rr=XYZ987654321&tt=3428.00&id=12345678-1234-1234-1234-123456789012'
    };

    const data = mockData || defaultMockData;

    // FORZAR el uso de defaultMockData con 10 conceptos para PDF de prueba
    const finalData = defaultMockData;
    console.log('USANDO DATOS POR DEFECTO - Número de conceptos:', finalData.conceptos.length);

    // Construir dirección completa del receptor
    let direccionCompleta = '';
    if (finalData.receptor.calle) {
      const partes = [
        finalData.receptor.calle,
        finalData.receptor.numeroExterior,
        finalData.receptor.numeroInterior,
        finalData.receptor.colonia,
        finalData.receptor.municipio,
        finalData.receptor.estado,
        finalData.receptor.codigoPostal,
      ].filter(Boolean);
      direccionCompleta = partes.join(', ');
    }

    // Preparar datos en el formato esperado por prepareInvoiceData
    const mockInvoice = {
      uuid: finalData.comprobante.uuid,
      serie: finalData.comprobante.serie,
      folio: finalData.comprobante.folio,
      tipoComprobante: finalData.comprobante.tipoComprobante,
      fecha: new Date(),
      lugarExpedicion: finalData.comprobante.lugarExpedicion,
      moneda: finalData.comprobante.moneda,
      tipoCambio: finalData.comprobante.tipoCambio,
      metodoPago: finalData.comprobante.metodoPago,
      formaPago: finalData.comprobante.formaPago,
      condicionesPago: finalData.comprobante.condicionesPago,
      exportacion: finalData.comprobante.exportacion,
      subtotal: finalData.subtotal,
      descuento: finalData.descuento,
      total: finalData.total,
      totalConLetra: finalData.totalConLetra,
      noCertificadoEmisor: finalData.certificados.noCertificadoEmisor,
      noCertificadoSAT: finalData.certificados.noCertificadoSAT,
      fechaTimbrado: finalData.certificados.fechaTimbrado ? new Date() : null,
      selloDigital: finalData.selloDigital,
      selloSAT: finalData.selloSAT,
      cadenaOriginal: finalData.cadenaOriginal,
      qrCodeBase64: null as string | null,
    };

    const mockEmitter = finalData.emisor;
    const mockReceptor = {
      ...finalData.receptor,
      direccionCompleta,
    };

    // Convertir conceptos al formato esperado - FORZAR 10 CONCEPTOS
    console.log('Conceptos en finalData:', finalData.conceptos.length);
    const mockConcepts = finalData.conceptos.map((c: any, index: number) => ({
      position: index,
      claveProdServ: c.claveProdServ,
      noIdentificacion: c.noIdentificacion || null,
      cantidad: c.cantidad,
      claveUnidad: c.claveUnidad,
      unidad: c.unidad,
      descripcion: c.descripcion,
      valorUnitario: c.valorUnitario,
      importe: c.importe,
      descuento: c.descuento || null,
      objetoImp: c.objetoImp,
      taxes: c.taxes?.map((t: any) => ({
        tipo: t.tipo,
        base: t.base,
        impuesto: t.impuesto,
        tipoFactor: t.tipoFactor,
        tasaOCuota: t.tasaOCuota,
        importe: t.importe,
      })) || [],
    }));

    const mockRelatedCfdis = finalData.relatedCfdis || [];
    const mockGlobalData = finalData.globalData || null;

    console.log('mockConcepts finales:', mockConcepts.length, 'conceptos');

    // Generar el código QR
    let qrCodeBase64 = null;
    if (mockInvoice.selloDigital) {
      qrCodeBase64 = await generateQRCode(
        {
          ...mockInvoice,
          rfcReceptor: mockReceptor.rfc,
        },
        mockEmitter
      );
    }

    // Preparar los datos de la factura
    console.log('Número de conceptos mock:', mockConcepts.length);
    const invoiceData = prepareInvoiceData(
      { ...mockInvoice, qrCodeBase64 },
      mockEmitter,
      mockReceptor,
      mockConcepts,
      mockRelatedCfdis,
      mockGlobalData
    );
    console.log('Número de conceptos en invoiceData:', invoiceData.conceptos.length);

    // Convertir URLs relativas a base64 para Puppeteer
    const processedConfig: TemplateConfig = {
      ...config,
      logoUrl: convertImageUrlToBase64(config.logoUrl || null),
      watermarkUrl: convertImageUrlToBase64(config.watermarkUrl || null),
    };

    // Generar el PDF con Puppeteer
    console.log('Obteniendo navegador Puppeteer...');
    const browser = await getBrowser();
    console.log('Navegador obtenido, creando página...');
    const page: Page = await browser.newPage();

    try {
      // Configurar el viewport para que coincida con el tamaño de página Letter
      await page.setViewport({
        width: 816, // 8.5in * 96 DPI
        height: 1056, // 11in * 96 DPI
        deviceScaleFactor: 1,
      });

      // Cargar y renderizar la plantilla HTML
      console.log('Cargando plantilla:', processedConfig.layoutVariant);
      const templateHtml = await loadTemplate(processedConfig.layoutVariant);
      console.log('Plantilla cargada, renderizando con detección dinámica...');

      // Renderizar con detección dinámica de paginación
      // Pasamos la página de Puppeteer para que pueda medir el contenido
      const html = await renderInvoiceTemplate(templateHtml, invoiceData, processedConfig, page);
      console.log('HTML renderizado, longitud:', html.length);

      // Configurar el contenido HTML (puede que ya esté configurado por las mediciones)
      console.log('Configurando contenido HTML en la página...');
      await page.setContent(html, {
        waitUntil: 'load',
        timeout: 15000, // Timeout de 15 segundos
      });

      // Esperar un momento para que todo se renderice
      await new Promise(resolve => setTimeout(resolve, 200));
      console.log('Contenido HTML configurado, generando PDF...');

      // Generar el PDF con márgenes de 0 porque el padding del body ya proporciona los márgenes
      // El body tiene padding: 0.25in, así que no necesitamos márgenes adicionales en Puppeteer
      const pdfData = await page.pdf({
        format: 'Letter', // Tamaño carta (8.5" x 11")
        printBackground: true,
        margin: {
          top: '0in', // Sin margen porque el body tiene padding
          right: '0in', // Sin margen porque el body tiene padding
          bottom: '0in', // Sin margen porque el body tiene padding
          left: '0in', // Sin margen porque el body tiene padding
        },
      });

      // Asegurar que sea un Buffer de Node.js
      const pdfBuffer = Buffer.isBuffer(pdfData) ? pdfData : Buffer.from(pdfData);
      console.log('Tipo del PDF generado:', pdfData.constructor.name, 'Es Buffer?', Buffer.isBuffer(pdfBuffer));

      // Verificar que el PDF se haya generado correctamente
      if (!pdfBuffer || pdfBuffer.length === 0) {
        throw new Error('El buffer del PDF está vacío');
      }

      // Verificar que el PDF tenga el header correcto
      // Los bytes 37, 80, 68, 70 en ASCII son '%PDF'
      const pdfHeaderBytes = pdfBuffer.slice(0, 4);
      const headerBytes = Array.from(pdfHeaderBytes);
      const pdfHeader = pdfHeaderBytes.toString('ascii');

      // Verificar que el header sea %PDF (bytes: 37, 80, 68, 70 en decimal)
      const isValidPdf = (headerBytes[0] === 37 && headerBytes[1] === 80 && headerBytes[2] === 68 && headerBytes[3] === 70) ||
        (pdfHeader === '%PDF');

      if (!isValidPdf) {
        console.error('PDF generado con header inválido:', pdfHeader, 'bytes:', headerBytes);
        // Mostrar los primeros bytes para debugging
        const firstBytes = pdfBuffer.slice(0, 20).toString('hex');
        console.error('Primeros bytes (hex):', firstBytes);
        throw new Error(`El PDF generado no tiene un header válido. Header recibido: ${pdfHeader} (bytes: ${headerBytes.join(',')})`);
      }

      console.log('PDF válido generado correctamente, tamaño:', pdfBuffer.length);

      // Verificar que el buffer sea realmente un PDF antes de convertir
      const originalHeader = pdfBuffer.slice(0, 4).toString('ascii');
      const originalHeaderBytes = Array.from(pdfBuffer.slice(0, 4));
      console.log('Header del PDF original antes de convertir a base64:', originalHeader, 'bytes:', originalHeaderBytes);

      if (originalHeader !== '%PDF') {
        throw new Error(`El buffer del PDF no tiene un header válido antes de convertir a base64. Header: ${originalHeader}`);
      }

      // Convertir a base64
      const pdfBase64 = pdfBuffer.toString('base64');
      console.log('PDF convertido a base64, longitud:', pdfBase64.length);

      // Mostrar los primeros caracteres del base64 (deberían ser letras/números, no comas)
      const firstChars = pdfBase64.substring(0, 50);
      console.log('Primeros 50 caracteres del base64 (string):', firstChars);
      console.log('Tipo del base64:', typeof pdfBase64, 'Es string?', typeof pdfBase64 === 'string');

      if (!pdfBase64 || pdfBase64.length === 0) {
        throw new Error('El PDF en base64 está vacío');
      }

      // Verificar que el base64 sea un string válido (solo caracteres base64)
      const base64Regex = /^[A-Za-z0-9+/]*={0,2}$/;
      if (!base64Regex.test(pdfBase64)) {
        console.error('El base64 contiene caracteres inválidos');
        const invalidChars = pdfBase64.match(/[^A-Za-z0-9+/=]/g);
        console.error('Caracteres inválidos encontrados:', invalidChars?.slice(0, 10));
        throw new Error('El base64 generado contiene caracteres inválidos');
      }

      // Verificar que el base64 se pueda decodificar correctamente
      try {
        const testBuffer = Buffer.from(pdfBase64, 'base64');
        const testHeaderBytes = Array.from(testBuffer.slice(0, 4));
        const testHeader = testBuffer.slice(0, 4).toString('ascii');
        console.log('Header después de decodificar base64:', testHeader, 'bytes:', testHeaderBytes);

        if (testHeader !== '%PDF' && !(testHeaderBytes[0] === 37 && testHeaderBytes[1] === 80 && testHeaderBytes[2] === 68 && testHeaderBytes[3] === 70)) {
          console.error('ERROR: El base64 generado no se puede decodificar correctamente. Header:', testHeader, 'bytes:', testHeaderBytes);
          throw new Error('El base64 generado no es válido');
        }
        console.log('Base64 verificado correctamente, se puede decodificar a PDF válido');
      } catch (error) {
        console.error('Error verificando el base64:', error);
        throw new Error('El base64 generado no es válido');
      }

      return pdfBase64;
    } finally {
      await page.close();
    }
  } catch (error) {
    console.error('Error generando PDF de prueba:', error);
    throw new Error(`Error al generar PDF de prueba: ${error instanceof Error ? error.message : 'Error desconocido'}`);
  }
}

