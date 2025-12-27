import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest } from '@/lib/auth/session';
import { emitProductPriceChanged } from '@/lib/sse/database-events';

// GET /api/products/[id]/prices - Obtener precios de un producto
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Verificar que el producto existe y pertenece al tenant
    const product = await prisma.product.findFirst({
      where: {
        id: params.id,
        tenantId: tenant.id,
        deletedAt: null,
      },
    });

    if (!product) {
      return NextResponse.json(
        { error: 'Producto no encontrado' },
        { status: 404 }
      );
    }

    // Obtener precios del producto con información de la lista de precios
    const productPrices = await prisma.productPrice.findMany({
      where: {
        productId: params.id,
        tenantId: tenant.id,
      },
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
      orderBy: {
        priceList: {
          isDefault: 'desc',
        },
      },
    });

    return NextResponse.json({ prices: productPrices });
  } catch (error) {
    console.error('Error al obtener precios del producto:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// POST /api/products/[id]/prices - Agregar o actualizar precios de un producto
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const body = await request.json();
    const { prices } = body;

    // Verificar que el producto existe y pertenece al tenant
    const product = await prisma.product.findFirst({
      where: {
        id: params.id,
        tenantId: tenant.id,
        deletedAt: null,
      },
    });

    if (!product) {
      return NextResponse.json(
        { error: 'Producto no encontrado' },
        { status: 404 }
      );
    }

    // Validar que se proporcionaron precios
    if (!Array.isArray(prices) || prices.length === 0) {
      return NextResponse.json(
        { error: 'Se deben proporcionar al menos un precio' },
        { status: 400 }
      );
    }

    // Validar que cada precio tiene los campos requeridos
    for (const price of prices) {
      if (!price.priceListId || !price.price) {
        return NextResponse.json(
          { error: 'Cada precio debe tener priceListId y price' },
          { status: 400 }
        );
      }
      if (parseFloat(price.price) <= 0) {
        return NextResponse.json(
          { error: 'Todos los precios deben ser mayores a 0' },
          { status: 400 }
        );
      }
    }

    // Obtener lista de precios por defecto
    const defaultPriceList = await prisma.priceList.findFirst({
      where: {
        tenantId: tenant.id,
        isDefault: true,
      },
    });

    if (!defaultPriceList) {
      return NextResponse.json(
        { error: 'No se encontró la lista de precios por defecto' },
        { status: 400 }
      );
    }

    // Verificar que se incluye precio en la lista por defecto
    const hasDefaultPrice = prices.some(p => p.priceListId === defaultPriceList.id);
    if (!hasDefaultPrice) {
      return NextResponse.json(
        { error: 'El producto debe tener un precio en la lista de precios por defecto' },
        { status: 400 }
      );
    }

    // Verificar que las listas de precios existen y están activas
    const priceListIds = prices.map(p => p.priceListId);
    const existingPriceLists = await prisma.priceList.findMany({
      where: {
        tenantId: tenant.id,
        id: { in: priceListIds },
        isActive: true,
      },
    });

    if (existingPriceLists.length !== priceListIds.length) {
      return NextResponse.json(
        { error: 'Alguna lista de precios no existe o no está activa' },
        { status: 400 }
      );
    }

    // Verificar que no hay duplicados en priceListIds
    const uniquePriceListIds = [...new Set(priceListIds)];
    if (uniquePriceListIds.length !== priceListIds.length) {
      return NextResponse.json(
        { error: 'No se puede tener más de un precio por lista de precios' },
        { status: 400 }
      );
    }

    // Obtener precios anteriores para comparar cambios
    const previousPrices = await prisma.productPrice.findMany({
      where: {
        productId: params.id,
        tenantId: tenant.id,
      },
    });

    const previousPriceMap = new Map(
      previousPrices.map(pp => [pp.priceListId, pp.price])
    );

    // Actualizar precios en una transacción
    await prisma.$transaction(async (tx) => {
      // Eliminar precios existentes
      await tx.productPrice.deleteMany({
        where: {
          productId: params.id,
          tenantId: tenant.id,
        },
      });

      // Crear nuevos precios
      await tx.productPrice.createMany({
        data: prices.map(price => ({
          tenantId: tenant.id,
          productId: params.id,
          priceListId: price.priceListId,
          price: parseFloat(price.price),
        })),
      });
    });

    // Emitir eventos SSE para los cambios de precio
    const priceChanges = prices.filter(price => {
      const oldPrice = previousPriceMap.get(price.priceListId);
      const newPrice = parseFloat(price.price);
      return !oldPrice || oldPrice !== newPrice;
    });

    if (priceChanges.length > 0) {
      for (const change of priceChanges) {
        const oldPrice = previousPriceMap.get(change.priceListId);
        emitProductPriceChanged(tenant.id, undefined, {
          productId: params.id,
          sku: product.sku,
          name: product.name,
          priceListId: change.priceListId,
          oldPrice: oldPrice ? parseFloat(oldPrice.toString()) : undefined,
          newPrice: parseFloat(change.price),
        });
      }
    }

    // Obtener los precios actualizados
    const updatedPrices = await prisma.productPrice.findMany({
      where: {
        productId: params.id,
        tenantId: tenant.id,
      },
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
      orderBy: {
        priceList: {
          isDefault: 'desc',
        },
      },
    });

    return NextResponse.json({ prices: updatedPrices });
  } catch (error) {
    console.error('Error al actualizar precios del producto:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
