import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, getSessionFromRequest } from '@/lib/auth/session';
import { getUserAllowedBranches } from '@/lib/auth/branch-context';
import { getOrderHistory } from '@/lib/audit/order-audit';
import { OrderHistoryResponse } from '@/types/order';

// GET /api/orders/[id]/history - Obtener historial del pedido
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

    // Verificar que el pedido existe y pertenece al tenant
    const order = await prisma.order.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
      select: {
        id: true,
        branchId: true,
      },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: 'Pedido no encontrado' },
        { status: 404 }
      );
    }

    // Validar acceso a la sucursal del pedido
    if (order.branchId) {
      const allowedBranches = await getUserAllowedBranches(session, tenant.id);
      const allowedBranchIds = allowedBranches.map(b => b.id);
      
      if (allowedBranchIds.length > 0 && !allowedBranchIds.includes(order.branchId)) {
        return NextResponse.json(
          { success: false, error: 'No tienes acceso a este pedido' },
          { status: 403 }
        );
      }
    }

    // Obtener historial del pedido
    const history = await getOrderHistory(id, tenant.id);

    const response: OrderHistoryResponse = {
      success: true,
      history,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Error al obtener historial del pedido:', error);
    return NextResponse.json(
      { success: false, error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
