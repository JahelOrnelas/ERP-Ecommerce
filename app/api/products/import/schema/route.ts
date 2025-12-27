import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest } from '@/lib/auth/session';

/**
 * GET /api/products/import/schema - Obtiene el esquema dinámico de importación
 * Incluye campos básicos + columnas dinámicas para listas de precios y sucursales
 */
export async function GET(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Obtener listas de precios activas
    const priceLists = await prisma.priceList.findMany({
      where: {
        tenantId: tenant.id,
        isActive: true,
      },
      orderBy: [
        { isDefault: 'desc' },
        { createdAt: 'asc' }
      ],
      select: {
        id: true,
        name: true,
        isDefault: true,
      }
    });

    // Obtener sucursales activas
    const branches = await prisma.branch.findMany({
      where: {
        tenantId: tenant.id,
        status: 'ACTIVE',
      },
      orderBy: [
        { isDefault: 'desc' },
        { createdAt: 'asc' }
      ],
      select: {
        id: true,
        name: true,
        code: true,
        isDefault: true,
      }
    });

    // Construir campos dinámicos de precios (nombres más cortos)
    const priceFields = priceLists.map(pl => ({
      key: `price_${pl.id}`,
      label: `Precio - ${pl.name}`,
      priceListId: pl.id,
      priceListName: pl.name,
      isDefault: pl.isDefault,
      type: 'decimal' as const,
      required: pl.isDefault, // Solo la lista por defecto es requerida
      description: `Precio en la lista "${pl.name}"`,
      min: 0.01,
    }));

    // Construir campos dinámicos de stock (nombres más cortos)
    const stockFields = branches.map(branch => ({
      key: `stock_${branch.id}`,
      label: `Stock - ${branch.name}`,
      branchId: branch.id,
      branchName: branch.name,
      branchCode: branch.code,
      isDefault: branch.isDefault,
      type: 'decimal' as const,
      required: false,
      description: `Stock en la sucursal "${branch.name}"`,
      min: 0,
      defaultValue: 0,
    }));

    return NextResponse.json({
      priceLists,
      branches,
      priceFields,
      stockFields,
    });
  } catch (error) {
    console.error('Error al obtener esquema de importación:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

