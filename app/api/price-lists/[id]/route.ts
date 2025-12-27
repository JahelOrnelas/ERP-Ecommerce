import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest } from '@/lib/auth/session';

// GET /api/price-lists/[id] - Obtener detalles de una lista de precios
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const priceList = await prisma.priceList.findFirst({
      where: {
        id: params.id,
        tenantId: tenant.id,
      },
      include: {
        productPrices: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
                isActive: true,
              },
            },
          },
        },
      },
    });

    if (!priceList) {
      return NextResponse.json(
        { error: 'Lista de precios no encontrada' },
        { status: 404 }
      );
    }

    return NextResponse.json({ priceList });
  } catch (error) {
    console.error('Error al obtener lista de precios:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// PUT /api/price-lists/[id] - Actualizar lista de precios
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
    const {
      name,
      isActive
    } = body;

    // Verificar que la lista de precios existe y pertenece al tenant
    const existingPriceList = await prisma.priceList.findFirst({
      where: {
        id: params.id,
        tenantId: tenant.id,
      },
    });

    if (!existingPriceList) {
      return NextResponse.json(
        { error: 'Lista de precios no encontrada' },
        { status: 404 }
      );
    }

    // Validaciones básicas
    if (name !== undefined && (!name || !name.trim())) {
      return NextResponse.json(
        { error: 'El nombre es requerido' },
        { status: 400 }
      );
    }

    // Verificar que el nombre no esté duplicado (si se está cambiando)
    if (name && name.trim() !== existingPriceList.name) {
      const duplicateName = await prisma.priceList.findFirst({
        where: {
          tenantId: tenant.id,
          name: name.trim(),
          id: { not: params.id },
        },
      });

      if (duplicateName) {
        return NextResponse.json(
          { error: 'Ya existe una lista de precios con este nombre' },
          { status: 400 }
        );
      }
    }

    // Construir datos de actualización
    const updateData: any = {};
    if (name !== undefined) updateData.name = name.trim();
    if (isActive !== undefined) updateData.isActive = isActive;

    const updatedPriceList = await prisma.priceList.update({
      where: { id: params.id },
      data: updateData,
    });

    return NextResponse.json({ priceList: updatedPriceList });
  } catch (error) {
    console.error('Error al actualizar lista de precios:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// DELETE /api/price-lists/[id] - Eliminar lista de precios
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Verificar que la lista de precios existe y pertenece al tenant
    const existingPriceList = await prisma.priceList.findFirst({
      where: {
        id: params.id,
        tenantId: tenant.id,
      },
    });

    if (!existingPriceList) {
      return NextResponse.json(
        { error: 'Lista de precios no encontrada' },
        { status: 404 }
      );
    }

    // No permitir eliminar la lista por defecto
    if (existingPriceList.isDefault) {
      return NextResponse.json(
        { error: 'No se puede eliminar la lista de precios por defecto' },
        { status: 400 }
      );
    }

    // Verificar que no haya productos asociados
    const productCount = await prisma.productPrice.count({
      where: {
        priceListId: params.id,
        tenantId: tenant.id,
      },
    });

    if (productCount > 0) {
      return NextResponse.json(
        { error: 'No se puede eliminar una lista de precios que tiene productos asociados' },
        { status: 400 }
      );
    }

    // Eliminar la lista de precios
    await prisma.priceList.delete({
      where: { id: params.id },
    });

    return NextResponse.json({
      success: true,
      message: 'Lista de precios eliminada correctamente'
    });
  } catch (error) {
    console.error('Error al eliminar lista de precios:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
