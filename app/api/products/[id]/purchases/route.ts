import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, getSessionFromRequest } from '@/lib/auth/session';
import { ProductPurchasesResponse } from '@/types/product';

// GET /api/products/[id]/purchases - Obtener últimas compras del producto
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

    // Obtener compras del último mes
    const [purchases, total] = await Promise.all([
      prisma.purchaseItem.findMany({
        where: {
          productId: id,
          tenantId: tenant.id,
          purchase: {
            purchaseDate: {
              gte: oneMonthAgo,
            },
          },
        },
        include: {
          purchase: {
            select: {
              id: true,
              purchaseNumber: true,
              purchaseDate: true,
              supplier: {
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
          purchase: {
            purchaseDate: 'desc',
          },
        },
        skip,
        take: limit,
      }),
      prisma.purchaseItem.count({
        where: {
          productId: id,
          tenantId: tenant.id,
          purchase: {
            purchaseDate: {
              gte: oneMonthAgo,
            },
          },
        },
      }),
    ]);

    // Formatear las compras
    const formattedPurchases = purchases.map(purchaseItem => ({
      id: purchaseItem.id,
      purchaseId: purchaseItem.purchaseId,
      quantity: Number(purchaseItem.qty),
      unitPrice: Number(purchaseItem.price),
      total: Number(purchaseItem.total),
      purchaseDate: purchaseItem.purchase.purchaseDate,
      branch: {
        id: purchaseItem.purchase.branch.id,
        name: purchaseItem.purchase.branch.name,
        code: purchaseItem.purchase.branch.code,
      },
      purchase: {
        id: purchaseItem.purchase.id,
        purchaseNumber: purchaseItem.purchase.purchaseNumber,
        supplierName: purchaseItem.purchase.supplier.name,
      },
    }));

    const response: ProductPurchasesResponse = {
      success: true,
      purchases: formattedPurchases,
      total,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Error al obtener compras del producto:', error);
    return NextResponse.json(
      { success: false, error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

