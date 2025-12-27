import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, requirePermission } from '@/lib/auth/session';
import { validateBillingAccess } from '@/lib/plan-limits/validate-module-access';
import type { ApiResponse } from '@/lib/billing/types';

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/billing/invoices/[id]/xml
 * Descargar el XML de una factura timbrada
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

    // Validar permiso para ver XML de facturas
    const permissionError = await requirePermission(request, 'BILLING_VIEW_XML');
    if (permissionError) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: permissionError.error },
        { status: permissionError.status }
      );
    }

    const { id } = await params;

    const invoice = await prisma.invoice.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
      select: {
        uuid: true,
        xmlBase64: true,
      },
    });

    if (!invoice) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'Factura no encontrada' },
        { status: 404 }
      );
    }

    if (!invoice.xmlBase64) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'El XML de la factura no está disponible' },
        { status: 404 }
      );
    }

    // Decodificar el XML de base64
    const xmlBuffer = Buffer.from(invoice.xmlBase64, 'base64');

    // Generar nombre del archivo
    const fileName = `CFDI_${invoice.uuid}.xml`;

    return new NextResponse(xmlBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/xml',
        'Content-Disposition': `attachment; filename="${fileName}"`,
        'Content-Length': xmlBuffer.length.toString(),
      },
    });
  } catch (error) {
    console.error('Error descargando XML:', error);
    return NextResponse.json<ApiResponse>(
      { ok: false, error: 'Error al descargar el XML' },
      { status: 500 }
    );
  }
}
