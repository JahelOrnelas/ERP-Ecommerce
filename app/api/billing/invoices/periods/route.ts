import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, getSessionFromRequest } from '@/lib/auth/session';
import { getActiveBranchFromSession, getDefaultBranch } from '@/lib/auth/branch-context';
import type { ApiResponse } from '@/lib/billing/types';

/**
 * GET /api/billing/invoices/periods
 * Obtener periodos mensuales con datos de facturación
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

    // Obtener sucursal activa de la sesión
    const session = await getSessionFromRequest(request);
    let activeBranch = session ? await getActiveBranchFromSession(session) : null;
    if (!activeBranch) {
      activeBranch = await getDefaultBranch(tenant.id);
    }

    // Obtener todas las ventas del tenant (filtradas por sucursal activa)
    const sales = await prisma.sale.findMany({
      where: {
        tenantId: tenant.id,
        ...(activeBranch ? { branchId: activeBranch.id } : {}),
        status: {
          notIn: ['CANCELED', 'RETURNED']
        }
      },
      select: {
        id: true,
        total: true,
        isInvoiced: true,
        createdAt: true,
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    // Obtener todas las facturas del tenant (filtradas por sucursal activa)
    const invoices = await prisma.invoice.findMany({
      where: {
        tenantId: tenant.id,
        ...(activeBranch ? { branchId: activeBranch.id } : {}),
      },
      select: {
        id: true,
        total: true,
        createdAt: true,
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    // Agrupar por mes y año
    const periodsMap = new Map<string, {
      year: number;
      month: number;
      period: string;
      availableToInvoice: number;
      invoiced: number;
      invoiceCount: number;
    }>();

    // Procesar ventas
    sales.forEach(sale => {
      const date = new Date(sale.createdAt);
      const year = date.getFullYear();
      const month = date.getMonth() + 1;
      const periodKey = `${year}-${month.toString().padStart(2, '0')}`;
      const periodLabel = date.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
      const capitalizedLabel = periodLabel.charAt(0).toUpperCase() + periodLabel.slice(1);

      if (!periodsMap.has(periodKey)) {
        periodsMap.set(periodKey, {
          year,
          month,
          period: capitalizedLabel,
          availableToInvoice: 0,
          invoiced: 0,
          invoiceCount: 0
        });
      }

      const period = periodsMap.get(periodKey)!;
      if (!sale.isInvoiced) {
        period.availableToInvoice += parseFloat(sale.total.toString());
      }
    });

    // Procesar facturas
    invoices.forEach(invoice => {
      const date = new Date(invoice.createdAt);
      const year = date.getFullYear();
      const month = date.getMonth() + 1;
      const periodKey = `${year}-${month.toString().padStart(2, '0')}`;

      if (periodsMap.has(periodKey)) {
        const period = periodsMap.get(periodKey)!;
        period.invoiced += parseFloat(invoice.total.toString());
        period.invoiceCount += 1;
      } else {
        // Si hay facturas sin ventas en ese mes, crear el periodo
        const periodLabel = date.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
        const capitalizedLabel = periodLabel.charAt(0).toUpperCase() + periodLabel.slice(1);
        periodsMap.set(periodKey, {
          year,
          month,
          period: capitalizedLabel,
          availableToInvoice: 0,
          invoiced: parseFloat(invoice.total.toString()),
          invoiceCount: 1
        });
      }
    });

    // Convertir a array y ordenar por fecha descendente
    const periods = Array.from(periodsMap.values())
      .sort((a, b) => {
        if (a.year !== b.year) return b.year - a.year;
        return b.month - a.month;
      });

    return NextResponse.json<ApiResponse<{
      periods: typeof periods;
    }>>({
      ok: true,
      data: {
        periods
      },
    });
  } catch (error) {
    console.error('Error obteniendo periodos:', error);
    return NextResponse.json<ApiResponse>(
      { ok: false, error: 'Error al obtener los periodos' },
      { status: 500 }
    );
  }
}
