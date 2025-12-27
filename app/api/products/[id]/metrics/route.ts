import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, getSessionFromRequest } from '@/lib/auth/session';
import { ProductMetricsResponse } from '@/types/product';

// GET /api/products/[id]/metrics - Obtener métricas del producto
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

    // Obtener métricas del producto
    const [
      totalSoldResult,
      totalRevenueResult,
      stockResult,
      branchesWithStockResult,
      averagePriceResult,
      lastSaleResult,
      salesThisMonthResult,
      revenueThisMonthResult
    ] = await Promise.all([
      // Total vendido (cantidad)
      prisma.saleItem.aggregate({
        where: {
          productId: id,
          tenantId: tenant.id,
        },
        _sum: {
          qty: true,
        },
      }),

      // Ingresos totales generados
      prisma.saleItem.aggregate({
        where: {
          productId: id,
          tenantId: tenant.id,
        },
        _sum: {
          total: true,
        },
      }),

      // Stock total (suma de todas las sucursales)
      prisma.productStock.aggregate({
        where: {
          productId: id,
          tenantId: tenant.id,
        },
        _sum: {
          stock: true,
        },
      }),

      // Número de sucursales con stock disponible
      prisma.productStock.count({
        where: {
          productId: id,
          tenantId: tenant.id,
          stock: {
            gt: 0,
          },
        },
      }),

      // Precio promedio
      prisma.productPrice.aggregate({
        where: {
          productId: id,
          tenantId: tenant.id,
        },
        _avg: {
          price: true,
        },
      }),

      // Última venta
      prisma.saleItem.findFirst({
        where: {
          productId: id,
          tenantId: tenant.id,
        },
        orderBy: {
          sale: {
            createdAt: 'desc',
          },
        },
        select: {
          sale: {
            select: {
              createdAt: true,
            },
          },
        },
      }),

      // Ventas del mes actual
      prisma.saleItem.aggregate({
        where: {
          productId: id,
          tenantId: tenant.id,
          sale: {
            createdAt: {
              gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
            },
          },
        },
        _sum: {
          qty: true,
        },
      }),

      // Ingresos del mes actual
      prisma.saleItem.aggregate({
        where: {
          productId: id,
          tenantId: tenant.id,
          sale: {
            createdAt: {
              gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
            },
          },
        },
        _sum: {
          total: true,
        },
      }),
    ]);

    const metrics = {
      totalSold: Number(totalSoldResult._sum.qty || 0),
      totalRevenue: Number(totalRevenueResult._sum.total || 0),
      totalStock: Number(stockResult._sum.stock || 0),
      branchesWithStock: branchesWithStockResult,
      averagePrice: Number(averagePriceResult._avg.price || 0),
      lastSaleDate: lastSaleResult?.sale?.createdAt || null,
      salesThisMonth: Number(salesThisMonthResult._sum.qty || 0),
      revenueThisMonth: Number(revenueThisMonthResult._sum.total || 0),
    };

    const response: ProductMetricsResponse = {
      success: true,
      metrics,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Error al obtener métricas del producto:', error);
    return NextResponse.json(
      { success: false, error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
