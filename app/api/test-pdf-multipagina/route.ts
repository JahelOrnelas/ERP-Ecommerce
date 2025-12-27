/**
 * Endpoint temporal para probar la generación de PDFs multipágina
 * Este endpoint genera PDFs de prueba con las 3 plantillas
 */

import { NextRequest, NextResponse } from 'next/server';
import { generateTestInvoicePdf } from '@/lib/billing/pdf-generator';
import type { TemplateConfig } from '@/lib/billing/templates/template-engine';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const variant = searchParams.get('variant') || 'classic-vertical';
    
    console.log(`\n=== Generando PDF de prueba con plantilla: ${variant} ===\n`);
    
    const configs: Record<string, TemplateConfig> = {
      'classic-vertical': {
        layoutVariant: 'classic-vertical',
        primaryColor: '#2563eb',
        logoUrl: null,
        fontFamily: 'Arial, sans-serif',
        fontSizeHeader: 14,
        fontSizeBody: 10,
        textAlignment: 'left',
      },
      'corporate-color': {
        layoutVariant: 'corporate-color',
        primaryColor: '#059669',
        logoUrl: null,
        fontFamily: 'Arial, sans-serif',
        fontSizeHeader: 14,
        fontSizeBody: 10,
        textAlignment: 'left',
      },
      'two-columns': {
        layoutVariant: 'two-columns',
        primaryColor: '#7c3aed',
        logoUrl: null,
        fontFamily: 'Arial, sans-serif',
        fontSizeHeader: 14,
        fontSizeBody: 10,
        textAlignment: 'left',
      },
    };
    
    const config = configs[variant] || configs['classic-vertical'];
    
    console.log('Configuración:', JSON.stringify(config, null, 2));
    
    // Generar el PDF
    const pdfBase64 = await generateTestInvoicePdf(config);
    
    console.log(`PDF generado exitosamente. Tamaño base64: ${pdfBase64.length} caracteres`);
    
    // Convertir a buffer
    const pdfBuffer = Buffer.from(pdfBase64, 'base64');
    
    console.log(`Tamaño del PDF: ${(pdfBuffer.length / 1024).toFixed(2)} KB`);
    
    // Retornar el PDF
    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="factura-prueba-${variant}-${new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-')}.pdf"`,
        'Content-Length': pdfBuffer.length.toString(),
      },
    });
  } catch (error) {
    console.error('Error generando PDF de prueba:', error);
    return NextResponse.json(
      {
        error: 'Error al generar PDF de prueba',
        message: error instanceof Error ? error.message : 'Error desconocido',
        stack: error instanceof Error ? error.stack : undefined,
      },
      { status: 500 }
    );
  }
}

