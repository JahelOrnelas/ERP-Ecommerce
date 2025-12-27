import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { validateStockAvailability } from '@/lib/products/stock-management';
import { getDefaultBranch } from '@/lib/auth/branch-context';

/**
 * POST /api/shop/[subdomain]/validate-cart-stock
 * Valida el stock disponible para los items del carrito antes del checkout
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ subdomain: string }> }
) {
  try {
    const { subdomain } = await params;

    if (!subdomain) {
      return NextResponse.json(
        { error: 'Subdomain es requerido' },
        { status: 400 }
      );
    }

    const body = await req.json();
    const { items } = body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: 'El carrito está vacío' },
        { status: 400 }
      );
    }

    // Obtener el catálogo por subdomain
    const catalog = await prisma.onlineCatalog.findUnique({
      where: { subdomain: subdomain.toLowerCase() },
      include: {
        stockBranch: {
          select: {
            id: true,
          },
        },
      },
    });

    if (!catalog) {
      return NextResponse.json(
        { error: 'Catálogo no encontrado' },
        { status: 404 }
      );
    }

    if (!catalog.isActive) {
      return NextResponse.json(
        { error: 'Catálogo no activo' },
        { status: 403 }
      );
    }

    // Determinar la sucursal de stock
    let stockBranchId = catalog.stockBranchId || catalog.stockBranch?.id;
    if (!stockBranchId) {
      const defaultBranch = await getDefaultBranch(catalog.tenantId);
      stockBranchId = defaultBranch?.id;
    }

    if (!stockBranchId) {
      return NextResponse.json(
        { error: 'No se pudo determinar la sucursal de stock' },
        { status: 500 }
      );
    }

    // Validar stock para cada item del carrito
    const validation = await validateStockAvailability(
      catalog.tenantId,
      stockBranchId,
      items.map((item: { productId: string; qty: number }) => ({
        productId: item.productId,
        qty: item.qty,
      }))
    );

    // Obtener información detallada de los productos con problemas
    const productsWithIssues = await Promise.all(
      validation.errors.map(async (error) => {
        const product = await prisma.product.findUnique({
          where: { id: error.productId },
          select: {
            id: true,
            name: true,
            sku: true,
          },
        });

        return {
          productId: error.productId,
          productName: product?.name || error.productName,
          sku: product?.sku || 'N/A',
          requested: error.requested,
          available: error.available,
          message: error.message,
        };
      })
    );

    return NextResponse.json({
      isValid: validation.isValid,
      errors: productsWithIssues,
    });
  } catch (error) {
    console.error('Error validando stock del carrito:', error);
    return NextResponse.json(
      { error: 'Error al validar el stock del carrito' },
      { status: 500 }
    );
  }
}

