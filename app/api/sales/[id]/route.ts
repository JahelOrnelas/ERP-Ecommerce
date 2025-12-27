import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, getSessionFromRequest, requirePermission } from '@/lib/auth/session';
import { getUserAllowedBranches } from '@/lib/auth/branch-context';

// GET /api/sales/[id] - Obtener venta específica
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Validar permiso para ver ventas
    const permissionError = await requirePermission(request, 'SALES_VIEW');
    if (permissionError) {
      return NextResponse.json(
        { error: permissionError.error },
        { status: permissionError.status }
      );
    }

    // Obtener venta con validación de sucursal
    const sale = await prisma.sale.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
    });

    if (!sale) {
      return NextResponse.json(
        { success: false, error: 'Venta no encontrada' },
        { status: 404 }
      );
    }

    // Validar acceso a la sucursal de la venta
    if (sale.branchId) {
      const allowedBranches = await getUserAllowedBranches(session, tenant.id);
      const allowedBranchIds = allowedBranches.map(b => b.id);
      
      if (allowedBranchIds.length > 0 && !allowedBranchIds.includes(sale.branchId)) {
        return NextResponse.json(
          { success: false, error: 'No tienes acceso a esta venta' },
          { status: 403 }
        );
      }
    }

    // Obtener venta completa con relaciones
    const saleWithRelations = await prisma.sale.findUnique({
      where: { id: sale.id },
      include: {
        saleItems: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
                imageUrl: true,
              },
            },
          },
          orderBy: {
            createdAt: 'asc',
          },
        },
        payments: {
          orderBy: {
            createdAt: 'asc',
          },
        },
        customer: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        branch: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        user: {
          select: {
            id: true,
            displayName: true,
            email: true,
          },
        },
        order: {
          select: {
            id: true,
            orderNumber: true,
            status: true,
            total: true,
          },
        },
        invoice: {
          select: {
            id: true,
            folio: true,
            serie: true,
            total: true,
          },
        },
        cashboxSession: {
          select: {
            id: true,
            openedAt: true,
            closedAt: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      sale: saleWithRelations,
    });
  } catch (error) {
    console.error('Error al obtener venta:', error);
    return NextResponse.json(
      { success: false, error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

