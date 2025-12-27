import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, getSessionFromRequest } from '@/lib/auth/session';
import { getUserAllowedBranches } from '@/lib/auth/branch-context';
import { ReservedStockResponse } from '@/types/order';

// GET /api/orders/[id]/reserved-stock - Obtener productos en apartado relacionados con el pedido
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
      include: {
        orderItems: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
              },
            },
          },
        },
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

    // Solo procesar si es un pedido ONLINE y no está entregado o cancelado
    if (order.source !== 'ONLINE' || order.status === 'DELIVERED' || order.status === 'CANCELLED') {
      return NextResponse.json({
        success: true,
        items: [],
      } as ReservedStockResponse);
    }

    // Obtener configuración del catálogo para determinar sucursal de stock
    const catalog = await prisma.onlineCatalog.findUnique({
      where: { tenantId: tenant.id },
      include: {
        stockBranch: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    let stockBranchId: string | undefined = catalog?.stockBranchId || catalog?.stockBranch?.id;
    
    if (!stockBranchId) {
      const { getDefaultBranch } = await import('@/lib/auth/branch-context');
      const defaultBranch = await getDefaultBranch(tenant.id);
      stockBranchId = defaultBranch?.id;
    }

    if (!stockBranchId) {
      return NextResponse.json({
        success: true,
        items: [],
      } as ReservedStockResponse);
    }

    // Obtener productos en apartado para los productos del pedido
    const productIds = order.orderItems.map(item => item.productId);
    
    const reservedStocks = await prisma.productStock.findMany({
      where: {
        tenantId: tenant.id,
        branchId: stockBranchId,
        productId: {
          in: productIds,
        },
        apartado: {
          gt: 0,
        },
      },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            sku: true,
          },
        },
        branch: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    // Mapear a formato de respuesta
    const items = reservedStocks.map(stock => {
      // Encontrar el item del pedido correspondiente
      const orderItem = order.orderItems.find(item => item.productId === stock.productId);
      const reservedQty = orderItem ? Number(orderItem.qty) : 0;

      return {
        id: stock.id,
        productId: stock.productId,
        productName: stock.product.name,
        productSku: stock.product.sku,
        branchId: stock.branchId,
        branchName: stock.branch.name,
        reservedQty: reservedQty,
        availableStock: Number(stock.stock),
        totalStock: Number(stock.stock) + Number(stock.apartado),
      };
    });

    const response: ReservedStockResponse = {
      success: true,
      items,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Error al obtener productos en apartado:', error);
    return NextResponse.json(
      { success: false, error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

