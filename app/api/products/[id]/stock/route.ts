import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest } from '@/lib/auth/session';
import { emitProductStockChanged, emitBulkStockChanges } from '@/lib/sse/database-events';

// GET /api/products/[id]/stock - Obtener stock de un producto por sucursales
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

    // Obtener stock del producto por sucursales
    const productStocks = await prisma.productStock.findMany({
      where: {
        productId: params.id,
        tenantId: tenant.id,
      },
      include: {
        branch: {
          select: {
            id: true,
            name: true,
            code: true,
            isDefault: true,
            status: true,
          },
        },
      },
      orderBy: {
        branch: {
          isDefault: 'desc',
        },
      },
    });

    // También obtener todas las sucursales para mostrar las que no tienen stock definido
    const allBranches = await prisma.branch.findMany({
      where: {
        tenantId: tenant.id,
        status: 'ACTIVE',
      },
      select: {
        id: true,
        name: true,
        code: true,
        isDefault: true,
        status: true,
      },
      orderBy: [
        { isDefault: 'desc' },
        { createdAt: 'asc' }
      ],
    });

    // Crear un mapa de stock existente
    const stockMap = new Map();
    productStocks.forEach(stock => {
      stockMap.set(stock.branchId, stock);
    });

    // Crear respuesta con todas las sucursales
    const stocksWithBranches = allBranches.map(branch => {
      const existingStock = stockMap.get(branch.id);
      return {
        branch,
        stock: existingStock ? existingStock.stock : 0,
        apartado: existingStock ? existingStock.apartado : 0,
        minStock: existingStock ? existingStock.minStock : null,
        hasStockRecord: !!existingStock,
      };
    });

    return NextResponse.json({ stocks: stocksWithBranches });
  } catch (error) {
    console.error('Error al obtener stock del producto:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// PUT /api/products/[id]/stock - Actualizar stock de un producto por sucursales
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const body = await request.json();
    const { stocks } = body;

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

    // Validar que se proporcionaron stocks
    if (!Array.isArray(stocks)) {
      return NextResponse.json(
        { error: 'Se deben proporcionar los stocks como un array' },
        { status: 400 }
      );
    }

    // Validar que cada stock tiene los campos requeridos
    for (const stock of stocks) {
      if (!stock.branchId) {
        return NextResponse.json(
          { error: 'Cada stock debe tener branchId' },
          { status: 400 }
        );
      }
      if (stock.stock !== undefined && parseFloat(stock.stock) < 0) {
        return NextResponse.json(
          { error: 'El stock no puede ser negativo' },
          { status: 400 }
        );
      }
      if (stock.minStock !== undefined && stock.minStock !== null && parseFloat(stock.minStock) < 0) {
        return NextResponse.json(
          { error: 'El stock mínimo no puede ser negativo' },
          { status: 400 }
        );
      }
    }

    // Verificar que las sucursales existen
    const branchIds = stocks.map(s => s.branchId);
    const existingBranches = await prisma.branch.findMany({
      where: {
        tenantId: tenant.id,
        id: { in: branchIds },
        status: 'ACTIVE',
      },
    });

    if (existingBranches.length !== branchIds.length) {
      return NextResponse.json(
        { error: 'Alguna sucursal no existe o no está activa' },
        { status: 400 }
      );
    }

    // Obtener stocks anteriores para comparar cambios y validar apartados
    const previousStocks = await prisma.productStock.findMany({
      where: {
        productId: params.id,
        tenantId: tenant.id,
      },
    });

    const previousStockMap = new Map(
      previousStocks.map(ps => [ps.branchId, { stock: ps.stock, apartado: ps.apartado }])
    );

    // Validar que el nuevo stock no sea menor que el apartado actual
    for (const stock of stocks) {
      if (stock.stock !== undefined && stock.branchId) {
        const previousStockData = previousStockMap.get(stock.branchId);
        const currentApartado = previousStockData?.apartado || 0;
        const newStock = parseFloat(stock.stock || 0);
        
        if (newStock < currentApartado) {
          return NextResponse.json(
            { error: `El stock no puede ser menor que la cantidad apartada (${currentApartado}). Hay ${currentApartado} unidades apartadas actualmente.` },
            { status: 400 }
          );
        }
      }
    }

    // Actualizar stocks en una transacción
    await prisma.$transaction(async (tx) => {
      // Eliminar stocks existentes
      await tx.productStock.deleteMany({
        where: {
          productId: params.id,
          tenantId: tenant.id,
        },
      });

      // Crear nuevos stocks (solo para los que tienen valores definidos)
      const stocksToCreate = stocks.filter(stock =>
        stock.stock !== undefined || stock.minStock !== undefined
      );

      if (stocksToCreate.length > 0) {
        await tx.productStock.createMany({
          data: stocksToCreate.map(stock => {
            const previousStockData = previousStockMap.get(stock.branchId);
            // Mantener el apartado existente si no se proporciona uno nuevo
            const apartadoToKeep = previousStockData?.apartado || 0;
            
            return {
              tenantId: tenant.id,
              productId: params.id,
              branchId: stock.branchId,
              stock: parseFloat(stock.stock || 0),
              apartado: apartadoToKeep, // Mantener apartados existentes
              minStock: stock.minStock ? parseFloat(stock.minStock) : null,
            };
          }),
        });
      }
    });

    // Emitir eventos SSE para los cambios de stock
    const stockChanges = stocks
      .filter(stock => {
        const previousData = previousStockMap.get(stock.branchId);
        const oldStock = previousData?.stock || 0;
        const newStock = parseFloat(stock.stock || 0);
        return oldStock !== newStock;
      })
      .map(stock => {
        const previousData = previousStockMap.get(stock.branchId);
        const oldStockValue = previousData?.stock || 0;
        return {
          productId: params.id,
          sku: product.sku,
          branchId: stock.branchId,
          oldStock: typeof oldStockValue === 'number' ? oldStockValue : parseFloat(oldStockValue.toString() || '0'),
          newStock: parseFloat(stock.stock || 0),
        };
      });

    if (stockChanges.length > 0) {
      // Emitir evento para cada sucursal afectada
      for (const change of stockChanges) {
        emitProductStockChanged(tenant.id, change.branchId, change);
      }
    }

    // Obtener los stocks actualizados con apartados
    const updatedStocks = await prisma.productStock.findMany({
      where: {
        productId: params.id,
        tenantId: tenant.id,
      },
      include: {
        branch: {
          select: {
            id: true,
            name: true,
            code: true,
            isDefault: true,
            status: true,
          },
        },
      },
      orderBy: {
        branch: {
          isDefault: 'desc',
        },
      },
    });

    // Formatear respuesta incluyendo apartados
    const formattedStocks = updatedStocks.map(stock => ({
      branch: stock.branch,
      stock: stock.stock,
      apartado: stock.apartado,
      minStock: stock.minStock,
      hasStockRecord: true,
    }));

    return NextResponse.json({ stocks: formattedStocks });
  } catch (error) {
    console.error('Error al actualizar stock del producto:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
