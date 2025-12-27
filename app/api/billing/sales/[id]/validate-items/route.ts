import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest } from '@/lib/auth/session';
import { validateSaleItemsForInvoicing } from '@/lib/billing/validate-sale-items';
import type { ApiResponse } from '@/lib/billing/types';
import type { SaleItemsValidation } from '@/lib/billing/validate-sale-items';

/**
 * GET /api/billing/sales/[id]/validate-items
 * Valida que todos los productos de una venta tengan Clave SAT
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const tenant = await getTenantFromRequest(request);

    if (!tenant) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      );
    }

    // Verificar que la venta existe y pertenece al tenant
    const sale = await prisma.sale.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
    });

    if (!sale) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'Venta no encontrada' },
        { status: 404 }
      );
    }

    // Validar items de la venta
    const validation = await validateSaleItemsForInvoicing(id, tenant.id);

    return NextResponse.json<ApiResponse<SaleItemsValidation>>(
      {
        ok: true,
        data: validation,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error validating sale items:', error);
    return NextResponse.json<ApiResponse>(
      { ok: false, error: 'Error al validar los productos de la venta' },
      { status: 500 }
    );
  }
}

