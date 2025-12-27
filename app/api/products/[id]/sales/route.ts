import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, getSessionFromRequest } from '@/lib/auth/session';
import { ProductSalesResponse } from '@/types/product';

// GET /api/products/[id]/sales - Obtener últimas ventas del producto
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

    // Obtener ventas del último mes
    const [sales, total] = await Promise.all([
      prisma.saleItem.findMany({
        where: {
          productId: id,
          tenantId: tenant.id,
          sale: {
            createdAt: {
              gte: oneMonthAgo,
            },
          },
        },
        include: {
          sale: {
            select: {
              id: true,
              createdAt: true,
              customer: {
                select: {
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
          sale: {
            createdAt: 'desc',
          },
        },
        skip,
        take: limit,
      }),
      prisma.saleItem.count({
        where: {
          productId: id,
          tenantId: tenant.id,
          sale: {
            createdAt: {
              gte: oneMonthAgo,
            },
          },
        },
      }),
    ]);

    // Formatear las ventas
    const formattedSales = sales.map(saleItem => ({
      id: saleItem.id,
      saleId: saleItem.saleId,
      quantity: Number(saleItem.qty),
      unitPrice: Number(saleItem.price),
      total: Number(saleItem.total),
      saleDate: saleItem.sale.createdAt,
      branch: {
        id: saleItem.sale.branch.id,
        name: saleItem.sale.branch.name,
        code: saleItem.sale.branch.code,
      },
      sale: {
        id: saleItem.sale.id,
        customerName: saleItem.sale.customer?.name || 'Cliente Anónimo',
      },
    }));

    const response: ProductSalesResponse = {
      success: true,
      sales: formattedSales,
      total,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Error al obtener ventas del producto:', error);
    return NextResponse.json(
      { success: false, error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
