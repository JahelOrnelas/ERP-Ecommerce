import { NextRequest, NextResponse } from 'next/server';
import { getTenantFromRequest } from '@/lib/auth/session';
import { generateTestInvoicePdf } from '@/lib/billing/pdf-generator';
import type { TemplateConfig } from '@/lib/billing/templates/template-engine';
import type { ApiResponse } from '@/lib/billing/types';

/**
 * POST /api/billing/invoices/test-pdf
 * Genera un PDF de prueba con datos mock para verificar la configuración del template
 * No requiere una factura en la base de datos
 */
export async function POST(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);

    if (!tenant) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      );
    }

    // Obtener la configuración del template desde el body
    const body = await request.json();
    const config: TemplateConfig = body.config;

    if (!config) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'Configuración del template requerida' },
        { status: 400 }
      );
    }

    // Validar que la configuración tenga los campos mínimos
    if (!config.layoutVariant || !config.primaryColor || !config.fontFamily) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'Configuración del template incompleta' },
        { status: 400 }
      );
    }

    // Normalizar layoutVariant para compatibilidad (mapear 'classic' a 'classic-vertical')
    const normalizedLayoutVariant = config.layoutVariant === 'classic' 
      ? 'classic-vertical' 
      : config.layoutVariant;
    
    // Validar que el layoutVariant sea válido
    const validLayoutVariants = ['classic-vertical', 'corporate-color', 'two-columns', 'global-extended'];
    if (!validLayoutVariants.includes(normalizedLayoutVariant)) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: `Layout variant inválido: ${config.layoutVariant}` },
        { status: 400 }
      );
    }

    // Actualizar el config con el layoutVariant normalizado
    config.layoutVariant = normalizedLayoutVariant as TemplateConfig['layoutVariant'];

    // Generar el PDF de prueba
    // Ignorar mockData del frontend y usar siempre los datos por defecto del backend (10 conceptos)
    let pdfBase64: string;
    try {
      pdfBase64 = await generateTestInvoicePdf(config, undefined);
    } catch (error) {
      console.error('Error en generateTestInvoicePdf:', error);
      // Asegurar que el error se propague correctamente
      throw error;
    }

    // Verificar que el PDF se haya generado correctamente
    if (!pdfBase64 || pdfBase64.length === 0) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'El PDF generado está vacío' },
        { status: 500 }
      );
    }

    // Verificar que el base64 sea válido (solo debe contener caracteres base64 válidos)
    const base64Regex = /^[A-Za-z0-9+/]*={0,2}$/;
    if (!base64Regex.test(pdfBase64.replace(/\s/g, ''))) {
      console.error('Base64 inválido detectado. Primeros 100 caracteres:', pdfBase64.substring(0, 100));
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'El base64 generado no es válido' },
        { status: 500 }
      );
    }

    // Limpiar el base64 de posibles caracteres de nueva línea o espacios
    let cleanBase64 = pdfBase64.replace(/\s/g, '');
    console.log('Base64 recibido, longitud original:', pdfBase64.length, 'limpiada:', cleanBase64.length);
    
    // Verificar que la longitud del base64 limpio sea correcta (debe ser múltiplo de 4 o tener padding)
    if (cleanBase64.length % 4 !== 0) {
      console.log('Base64 tiene longitud que no es múltiplo de 4, agregando padding. Longitud:', cleanBase64.length);
      // Agregar padding si es necesario
      const padding = '='.repeat((4 - (cleanBase64.length % 4)) % 4);
      cleanBase64 = cleanBase64 + padding;
      console.log('Base64 con padding agregado, nueva longitud:', cleanBase64.length);
    }

    // Calcular el tamaño esperado del buffer decodificado
    // Base64 codifica 3 bytes en 4 caracteres, así que el tamaño esperado es aproximadamente 3/4 del base64
    const expectedSize = Math.floor(cleanBase64.length * 3 / 4);
    console.log('Tamaño esperado del buffer decodificado:', expectedSize, 'basado en base64 de longitud:', cleanBase64.length);

    // Decodificar el PDF de base64
    let pdfBuffer: Buffer;
    try {
      pdfBuffer = Buffer.from(cleanBase64, 'base64');
      console.log('PDF decodificado, tamaño del buffer:', pdfBuffer.length, 'esperado:', expectedSize);
      
      // Verificar que el tamaño sea razonable (debe estar cerca del esperado, con un margen de error)
      if (Math.abs(pdfBuffer.length - expectedSize) > expectedSize * 0.1) {
        console.warn('El tamaño del buffer decodificado difiere significativamente del esperado');
      }
    } catch (error) {
      console.error('Error decodificando PDF base64:', error);
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'Error al procesar el PDF generado' },
        { status: 500 }
      );
    }

    // Verificar que el buffer tenga contenido válido
    if (!pdfBuffer || pdfBuffer.length === 0) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'El PDF generado está vacío' },
        { status: 500 }
      );
    }

    // Verificar que el PDF tenga el header correcto (%PDF)
    const pdfHeaderBytes = pdfBuffer.slice(0, 4);
    const headerBytes = Array.from(pdfHeaderBytes);
    const pdfHeader = pdfHeaderBytes.toString('ascii');
    console.log('Header del PDF decodificado:', pdfHeader, 'bytes:', headerBytes);
    
    // Verificar que el header sea %PDF (bytes: 37, 80, 68, 70)
    const isValidPdf = (headerBytes[0] === 37 && headerBytes[1] === 80 && headerBytes[2] === 68 && headerBytes[3] === 70) ||
                       (pdfHeader === '%PDF');
    
    if (!isValidPdf) {
      console.error('PDF inválido después de decodificar, header:', pdfHeader, 'bytes:', headerBytes);
      // Mostrar los primeros bytes en hex para debugging
      const firstBytesHex = pdfBuffer.slice(0, 20).toString('hex');
      console.error('Primeros bytes (hex):', firstBytesHex);
      return NextResponse.json<ApiResponse>(
        { ok: false, error: `El PDF generado no es válido. Header: ${pdfHeader}` },
        { status: 500 }
      );
    }

    // Generar nombre del archivo con timestamp
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
    const fileName = `factura-prueba-${config.layoutVariant}-${timestamp}.pdf`;

    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${encodeURIComponent(fileName)}"`,
        'Content-Length': pdfBuffer.length.toString(),
      },
    });
  } catch (error) {
    console.error('Error generando PDF de prueba:', error);
    return NextResponse.json<ApiResponse>(
      {
        ok: false,
        error: 'Error al generar el PDF de prueba',
        message: error instanceof Error ? error.message : 'Error desconocido',
      },
      { status: 500 }
    );
  }
}

