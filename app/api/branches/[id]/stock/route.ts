import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest } from '@/lib/auth/session';

// GET /api/branches/[id]/stock - Obtener stock de una sucursal específica
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Verificar que la sucursal existe y pertenece al tenant
    const branch = await prisma.branch.findFirst({
      where: {
        id: params.id,
        tenantId: tenant.id,
      },
    });

    if (!branch) {
      return NextResponse.json(
        { error: 'Sucursal no encontrada' },
        { status: 404 }
      );
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search');
    const categoryId = searchParams.get('categoryId');
    const isActive = searchParams.get('isActive');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');
    const skip = (page - 1) * limit;

    // Construir filtros para productos
    const productWhere: any = {
      tenantId: tenant.id,
      deletedAt: null,
    };

    if (search) {
      productWhere.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
        { barcode: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (categoryId) {
      productWhere.categoryId = categoryId;
    }

    if (isActive !== null && isActive !== undefined) {
      productWhere.isActive = isActive === 'true';
    }

    // Obtener productos con su stock en la sucursal específica
    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where: productWhere,
        skip,
        take: limit,
        orderBy: [{ createdAt: 'desc' }],
        include: {
          category: {
            select: {
              id: true,
              name: true,
              path: true,
            },
          },
          stocks: {
            where: {
              branchId: params.id,
              tenantId: tenant.id,
            },
          },
          productPrices: {
            include: {
              priceList: {
                select: {
                  id: true,
                  name: true,
                  isDefault: true,
                  isActive: true,
                },
              },
            },
            where: {
              priceList: {
                isActive: true,
              },
            },
          },
        },
      }),
      prisma.product.count({ where: productWhere }),
    ]);

    // Formatear respuesta
    const formattedProducts = products.map((product) => {
      const branchStock = product.stocks[0] || null;
      return {
        ...product,
        branchStock: branchStock ? {
          stock: branchStock.stock,
          minStock: branchStock.minStock,
        } : {
          stock: 0,
          minStock: null,
        },
        prices: product.productPrices.map((pp) => ({
          priceList: pp.priceList,
          price: pp.price,
        })),
        // Remover las relaciones intermedias
        stocks: undefined,
        productPrices: undefined,
      };
    });

    return NextResponse.json({
      products: formattedProducts,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      branch: {
        id: branch.id,
        name: branch.name,
        code: branch.code,
      },
    });
  } catch (error) {
    console.error('Error al obtener stock de la sucursal:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
