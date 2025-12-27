import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest } from '@/lib/auth/session';
import { validateCustomerForInvoicing } from '@/lib/billing/validate-customer';
import type { ApiResponse } from '@/lib/billing/types';
import type { ReceptorValidation } from '@/lib/billing/validate-customer';

/**
 * GET /api/billing/customers/[id]/validate
 * Valida que un cliente tenga los datos necesarios para facturación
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

    // Obtener el cliente
    const customer = await prisma.customer.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
    });

    if (!customer) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'Cliente no encontrado' },
        { status: 404 }
      );
    }

    // Validar datos del cliente
    const validation = validateCustomerForInvoicing(customer);

    return NextResponse.json<ApiResponse<ReceptorValidation>>(
      {
        ok: true,
        data: validation,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error validating customer:', error);
    return NextResponse.json<ApiResponse>(
      { ok: false, error: 'Error al validar el cliente' },
      { status: 500 }
    );
  }
}

