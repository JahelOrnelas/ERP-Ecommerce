import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getSessionFromRequest, getSessionFromCookie } from '@/lib/auth/session';

const prisma = new PrismaClient();

// GET /api/categories/[id]/products - Obtener productos de una categoría
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const session = await getSessionFromRequest(request);
    let tenantId;

    if (!session?.tenantUser?.tenantId) {
      return NextResponse.json({ error: 'No autorizado - sesión requerida' }, { status: 401 });
    }
    tenantId = session.tenantUser.tenantId;

    const { searchParams } = new URL(request.url);
    const includeDescendants = searchParams.get('includeDescendants') === 'true';

    // Verificar que la categoría existe y pertenece al tenant
    const category = await prisma.category.findFirst({
      where: {
        id: id,
        tenantId,
      },
    });

    if (!category) {
      return NextResponse.json(
        { success: false, error: 'Categoría no encontrada' },
        { status: 404 }
      );
    }

    let products;

    if (includeDescendants) {
      // Obtener IDs de todas las categorías descendientes (incluyendo la actual)
      const closures = await prisma.categoryClosure.findMany({
        where: { ancestorId: id },
        select: { descendantId: true },
      });

      const categoryIds = closures.map((c) => c.descendantId);

      products = await prisma.product.findMany({
        where: {
          tenantId,
          categoryId: { in: categoryIds },
          deletedAt: null,
        },
        orderBy: [{ name: 'asc' }],
        include: {
          category: {
            select: {
              id: true,
              name: true,
              path: true,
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
          },
          stocks: {
            include: {
              branch: {
                select: {
                  id: true,
                  name: true,
                  code: true,
                  isDefault: true,
                },
              },
            },
          },
        },
      });
    } else {
      // Solo productos directos de esta categoría
      products = await prisma.product.findMany({
        where: {
          tenantId,
          categoryId: id,
          deletedAt: null,
        },
        orderBy: [{ name: 'asc' }],
        include: {
          category: {
            select: {
              id: true,
              name: true,
              path: true,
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
          },
          stocks: {
            include: {
              branch: {
                select: {
                  id: true,
                  name: true,
                  code: true,
                  isDefault: true,
                },
              },
            },
          },
        },
      });
    }

    // Obtener sucursal activa del usuario
    const userSession = await getSessionFromCookie();
    let activeBranchId = null;
    if (userSession) {
      const sessionData = await prisma.session.findUnique({
        where: { id: userSession.id },
        select: { activeBranchId: true }
      });
      activeBranchId = sessionData?.activeBranchId;
    }

    // Obtener lista de precios por defecto
    const defaultPriceList = await prisma.priceList.findFirst({
      where: {
        tenantId,
        isDefault: true,
        isActive: true
      },
      select: { id: true }
    });

    // Formatear productos con stock y precio calculados
    const formattedProducts = products.map((product) => {
      // Obtener stock de la sucursal activa
      const activeStock = activeBranchId
        ? product.stocks.find(stock => stock.branch.id === activeBranchId)
        : product.stocks.find(stock => stock.branch.isDefault);

      // Obtener precio de la lista por defecto
      const defaultPrice = defaultPriceList
        ? product.productPrices.find(pp => pp.priceList.id === defaultPriceList.id)
        : product.productPrices.find(pp => pp.priceList.isDefault);

      return {
        ...product,
        // Agregar campos calculados para la tabla
        stock: activeStock ? parseFloat(activeStock.stock.toString()) : 0,
        minStock: activeStock ? parseFloat((activeStock.minStock || 0).toString()) : 0,
        price: defaultPrice ? parseFloat(defaultPrice.price.toString()) : 0,
        // Remover las relaciones intermedias
        productPrices: undefined,
        stocks: undefined,
      };
    });

    return NextResponse.json({
      success: true,
      products: formattedProducts,
      includeDescendants,
    });
  } catch (error: any) {
    console.error('Error al obtener productos de categoría:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al obtener productos de categoría' },
      { status: 500 }
    );
  }
}

