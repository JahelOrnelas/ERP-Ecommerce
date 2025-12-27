import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, getSessionFromRequest } from '@/lib/auth/session';
import { getUserAllowedBranches } from '@/lib/auth/branch-context';

// GET /api/sales/[id]/history - Obtener historial de la venta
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

    // Verificar que la venta existe y pertenece al tenant
    const sale = await prisma.sale.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
      select: {
        id: true,
        branchId: true,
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

    // Obtener historial de auditoría de la venta
    const auditLogs = await prisma.auditLog.findMany({
      where: {
        entity: 'Sale',
        entityId: id,
        tenantId: tenant.id,
      },
      include: {
        actorTenantUser: {
          select: {
            id: true,
            displayName: true,
            email: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    // Formatear historial
    const history = auditLogs.map(log => ({
      id: log.id,
      action: log.action,
      timestamp: log.createdAt.toISOString(),
      actorName: log.actorTenantUser?.displayName || 'Sistema',
      description: getActionDescription(log.action, log.meta),
      meta: log.meta,
    }));

    // Si no hay historial de auditoría, crear una entrada básica con la creación
    if (history.length === 0) {
      const saleData = await prisma.sale.findUnique({
        where: { id },
        select: {
          createdAt: true,
          user: {
            select: {
              displayName: true,
            },
          },
        },
      });

      if (saleData) {
        history.push({
          id: `created-${id}`,
          action: 'CREAR_VENTA',
          timestamp: saleData.createdAt.toISOString(),
          actorName: saleData.user?.displayName || 'Sistema',
          description: 'Venta creada',
          meta: null,
        });
      }
    }

    return NextResponse.json({
      success: true,
      history,
    });
  } catch (error) {
    console.error('Error al obtener historial de la venta:', error);
    return NextResponse.json(
      { success: false, error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

function getActionDescription(action: string, meta: any): string {
  const descriptions: Record<string, string> = {
    'CREAR_VENTA': 'Venta creada',
    'ACTUALIZAR_VENTA': 'Venta actualizada',
    'CANCELAR_VENTA': 'Venta cancelada',
    'AGREGAR_PAGO': 'Pago agregado',
    'ELIMINAR_PAGO': 'Pago eliminado',
  };

  if (meta?.notes) {
    return `${descriptions[action] || action}: ${meta.notes}`;
  }

  return descriptions[action] || action;
}

