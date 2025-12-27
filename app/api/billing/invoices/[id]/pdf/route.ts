import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, requirePermission } from '@/lib/auth/session';
import { validateBillingAccess } from '@/lib/plan-limits/validate-module-access';
import { generateInvoicePdf } from '@/lib/billing/pdf-generator';
import type { ApiResponse } from '@/lib/billing/types';

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/billing/invoices/[id]/pdf
 * Descargar el PDF de una factura
 * 
 * Si el PDF no existe, lo genera on-demand usando Puppeteer
 * Opcionalmente guarda el PDF generado en la base de datos
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const tenant = await getTenantFromRequest(request);

    if (!tenant) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      );
    }

    // Validar acceso al módulo de facturación
    try {
      await validateBillingAccess(tenant.id);
    } catch (error: any) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: error.message || 'El módulo de facturación no está disponible en tu plan actual' },
        { status: 403 }
      );
    }

    // Validar permiso para ver PDF de facturas
    const permissionError = await requirePermission(request, 'BILLING_VIEW_PDF');
    if (permissionError) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: permissionError.error },
        { status: permissionError.status }
      );
    }

    const { id } = await params;

    // Obtener parámetros de query
    const { searchParams } = new URL(request.url);
    const regenerate = searchParams.get('regenerate') === 'true';
    const save = searchParams.get('save') !== 'false'; // Por defecto guardar

    const invoice = await prisma.invoice.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
      select: {
        uuid: true,
        serie: true,
        folio: true,
        pdfBase64: true,
      },
    });

    if (!invoice) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'Factura no encontrada' },
        { status: 404 }
      );
    }

    let pdfBase64 = invoice.pdfBase64;

    // Si no existe el PDF o se solicita regenerar, generarlo
    if (!pdfBase64 || regenerate) {
      console.log(`Generando PDF para factura ${id}...`);

      try {
        pdfBase64 = await generateInvoicePdf(id);

        // Guardar el PDF en la base de datos si se solicita
        if (save) {
          await prisma.invoice.update({
            where: { id },
            data: { pdfBase64 },
          });
        }
      } catch (error) {
        console.error('Error generando PDF:', error);
        return NextResponse.json<ApiResponse>(
          {
            ok: false,
            error: 'Error al generar el PDF de la factura',
            message: error instanceof Error ? error.message : 'Error desconocido',
          },
          { status: 500 }
        );
      }
    }

    // Decodificar el PDF de base64
    const pdfBuffer = Buffer.from(pdfBase64, 'base64');

    // Generar nombre del archivo
    const fileName = `CFDI_${invoice.uuid}.pdf`;

    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${fileName}"`,
        'Content-Length': pdfBuffer.length.toString(),
      },
    });
  } catch (error) {
    console.error('Error descargando PDF:', error);
    return NextResponse.json<ApiResponse>(
      { ok: false, error: 'Error al descargar el PDF' },
      { status: 500 }
    );
  }
}

