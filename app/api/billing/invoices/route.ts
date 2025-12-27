import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, getSessionFromRequest, requirePermission } from '@/lib/auth/session';
import { getActiveBranchFromSession, getDefaultBranch } from '@/lib/auth/branch-context';
import { validateBillingAccess } from '@/lib/plan-limits/validate-module-access';
import type { InvoiceResponse, ApiResponse } from '@/lib/billing/types';

/**
 * Transforma una factura de Prisma a InvoiceResponse
 */
function toInvoiceResponse(invoice: {
  id: string;
  uuid: string;
  serie: string | null;
  folio: string | null;
  tipoComprobante: string;
  rfcReceptor: string;
  nombreReceptor: string;
  total: any; // Prisma Decimal
  status: string;
  createdAt: Date;
  cancelledAt: Date | null;
  cancelMotivo: string | null;
  cancelAcuse: string | null;
  saleId: string | null;
  sale: {
    id: string;
    serie: string | null;
    folio: string | null;
  } | null;
  globalData: {
    periodicidad: string;
    meses: string;
    anio: string;
  } | null;
}): InvoiceResponse {
  return {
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
    saleId: invoice.saleId,
    sale: invoice.sale ? {
      id: invoice.sale.id,
      serie: invoice.sale.serie,
      folio: invoice.sale.folio,
    } : null,
    globalData: invoice.globalData ? {
      periodicidad: invoice.globalData.periodicidad,
      meses: invoice.globalData.meses,
      anio: invoice.globalData.anio,
    } : null,
  };
}

/**
 * GET /api/billing/invoices
 * Listar facturas del tenant con filtros opcionales
 * 
 * Query params:
 * - page: número de página (default: 1)
 * - limit: facturas por página (default: 20, max: 100)
 * - status: filtrar por estado (ACTIVE, CANCELLED, PENDING_CANCEL)
 * - rfc: filtrar por RFC del receptor
 * - from: fecha desde (ISO string)
 * - to: fecha hasta (ISO string)
 * - search: búsqueda por UUID, nombre receptor o RFC
 */
export async function GET(request: NextRequest) {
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

    // Obtener sucursal activa de la sesión
    const session = await getSessionFromRequest(request);
    let activeBranch = session ? await getActiveBranchFromSession(session) : null;

    // Si no hay sucursal activa, usar la sucursal por defecto del tenant
    if (!activeBranch) {
      activeBranch = await getDefaultBranch(tenant.id);
    }

    const { searchParams } = new URL(request.url);

    // Paginación
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '20', 10)));
    const skip = (page - 1) * limit;

    // Filtros
    const status = searchParams.get('status');
    const rfc = searchParams.get('rfc');
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    const search = searchParams.get('search');

    // Construir where
    const where: Record<string, unknown> = {
      tenantId: tenant.id,
    };

    // Filtrar por sucursal activa
    if (activeBranch) {
      where.branchId = activeBranch.id;
    }

    if (status) {
      where.status = status;
    }

    if (rfc) {
      where.rfcReceptor = rfc.toUpperCase();
    }

    if (from || to) {
      where.createdAt = {};
      if (from) {
        (where.createdAt as Record<string, unknown>).gte = new Date(from);
      }
      if (to) {
        (where.createdAt as Record<string, unknown>).lte = new Date(to);
      }
    }

    if (search) {
      where.OR = [
        { uuid: { contains: search, mode: 'insensitive' } },
        { nombreReceptor: { contains: search, mode: 'insensitive' } },
        { rfcReceptor: { contains: search.toUpperCase(), mode: 'insensitive' } },
      ];
    }

    // Ejecutar consulta con count
    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          uuid: true,
          serie: true,
          folio: true,
          tipoComprobante: true,
          rfcReceptor: true,
          nombreReceptor: true,
          total: true,
          status: true,
          createdAt: true,
          cancelledAt: true,
          cancelMotivo: true,
          cancelAcuse: true,
          saleId: true,
          sale: {
            select: {
              id: true,
              serie: true,
              folio: true,
            }
          },
          globalData: {
            select: {
              periodicidad: true,
              meses: true,
              anio: true,
            }
          }
        },
      }),
      prisma.invoice.count({ where }),
    ]);

    return NextResponse.json<ApiResponse<{
      invoices: InvoiceResponse[];
      pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
      };
    }>>({
      ok: true,
      data: {
        invoices: invoices.map(toInvoiceResponse),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    console.error('Error listando facturas:', error);
    return NextResponse.json<ApiResponse>(
      { ok: false, error: 'Error al listar las facturas' },
      { status: 500 }
    );
  }
}

