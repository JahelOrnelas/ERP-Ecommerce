import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, getSessionFromRequest } from '@/lib/auth/session';

// GET /api/products/[id]/orders - Obtener pedidos que contienen el producto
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

    // Verificar que el producto existe y pertenece al tenant
    const product = await prisma.product.findFirst({
      where: {
        id,
        tenantId: tenant.id,
        deletedAt: null,
      },
      select: {
        id: true,
      },
    });

    if (!product) {
      return NextResponse.json(
        { success: false, error: 'Producto no encontrado' },
        { status: 404 }
      );
    }

    // Obtener parámetros de consulta
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const skip = (page - 1) * limit;

    // Calcular fecha de hace un mes
    const oneMonthAgo = new Date();
    oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);

    // Obtener pedidos del último mes que contienen el producto
    const [orderItems, total] = await Promise.all([
      prisma.orderItem.findMany({
        where: {
          productId: id,
          tenantId: tenant.id,
          order: {
            createdAt: {
              gte: oneMonthAgo,
            },
          },
        },
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              status: true,
              createdAt: true,
              customerName: true,
              customer: {
                select: {
                  id: true,
                  name: true,
                },
              },
              branch: {
                select: {
                  id: true,
                  name: true,
                  code: true,
                },
              },
            },
          },
        },
        orderBy: {
          order: {
            createdAt: 'desc',
          },
        },
        skip,
        take: limit,
      }),
      prisma.orderItem.count({
        where: {
          productId: id,
          tenantId: tenant.id,
          order: {
            createdAt: {
              gte: oneMonthAgo,
            },
          },
        },
      }),
    ]);

    // Formatear los pedidos
    const formattedOrders = orderItems.map(orderItem => ({
      id: orderItem.id,
      orderId: orderItem.orderId,
      quantity: Number(orderItem.qty),
      unitPrice: Number(orderItem.price),
      total: Number(orderItem.total),
      orderDate: orderItem.order.createdAt,
      order: {
        id: orderItem.order.id,
        orderNumber: orderItem.order.orderNumber,
        status: orderItem.order.status,
        customerName: orderItem.order.customerName || orderItem.order.customer?.name || 'Cliente Anónimo',
      },
      branch: {
        id: orderItem.order.branch.id,
        name: orderItem.order.branch.name,
        code: orderItem.order.branch.code,
      },
    }));

    return NextResponse.json({
      success: true,
      orders: formattedOrders,
      total,
    });
  } catch (error) {
    console.error('Error al obtener pedidos del producto:', error);
    return NextResponse.json(
      { success: false, error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

