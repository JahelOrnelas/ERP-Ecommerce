import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, requirePermission } from '@/lib/auth/session';
import { validateBillingAccess } from '@/lib/plan-limits/validate-module-access';
import type { InvoiceResponse, ApiResponse } from '@/lib/billing/types';

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/billing/invoices/[id]
 * Obtener detalle de una factura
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

    // Validar permiso para ver facturas
    const permissionError = await requirePermission(request, 'BILLING_VIEW');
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
      include: {
        emitter: {
          select: {
            id: true,
            rfc: true,
            razonSocial: true,
          },
        },
        sale: {
          select: {
            id: true,
            total: true,
            createdAt: true,
          },
        },
      },
    });

    if (!invoice) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'Factura no encontrada' },
        { status: 404 }
      );
    }

    const response: InvoiceResponse & {
      emitter: { id: string; rfc: string; razonSocial: string };
      sale?: { id: string; total: string; createdAt: Date } | null;
    } = {
      id: invoice.id,
      uuid: invoice.uuid,
      serie: invoice.serie,
      folio: invoice.folio,
      tipoComprobante: invoice.tipoComprobante,
      rfcReceptor: invoice.rfcReceptor,
      nombreReceptor: invoice.nombreReceptor,
      total: invoice.total.toString(),
      status: invoice.status,
      createdAt: invoice.createdAt,
      cancelledAt: invoice.cancelledAt,
      cancelMotivo: invoice.cancelMotivo,
      cancelAcuse: invoice.cancelAcuse,
      emitter: invoice.emitter,
      sale: invoice.sale ? {
        id: invoice.sale.id,
        total: invoice.sale.total.toString(),
        createdAt: invoice.sale.createdAt,
      } : null,
    };

    return NextResponse.json<ApiResponse<typeof response>>({
      ok: true,
      data: response,
    });
  } catch (error) {
    console.error('Error obteniendo factura:', error);
    return NextResponse.json<ApiResponse>(
      { ok: false, error: 'Error al obtener la factura' },
      { status: 500 }
    );
  }
}

