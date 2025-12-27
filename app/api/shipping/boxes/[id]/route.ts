import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest, getTenantFromRequest } from '@/lib/auth/session';

// PUT /api/shipping/boxes/[id] - Actualizar caja
export async function PUT(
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

    // Verificar que la caja existe y pertenece al tenant
    const existingBox = await prisma.shippingBox.findFirst({
      where: {
        id,
        shippingConfig: {
          tenantId: tenant.id,
        },
      },
    });

    if (!existingBox) {
      return NextResponse.json({ error: 'Caja no encontrada' }, { status: 404 });
    }

    const body = await request.json();
    const { name, weight, length, height, width, isActive } = body;

    // Validaciones
    if (name !== undefined && (!name || !name.trim())) {
      return NextResponse.json(
        { error: 'El nombre de la caja no puede estar vacío' },
        { status: 400 }
      );
    }

    if (weight !== undefined && weight <= 0) {
      return NextResponse.json(
        { error: 'El peso máximo debe ser mayor a 0' },
        { status: 400 }
      );
    }

    if (
      (length !== undefined && length <= 0) ||
      (height !== undefined && height <= 0) ||
      (width !== undefined && width <= 0)
    ) {
      return NextResponse.json(
        { error: 'Las dimensiones deben ser mayores a 0' },
        { status: 400 }
      );
    }

    // Actualizar la caja
    const updatedBox = await prisma.shippingBox.update({
      where: { id },
      data: {
        ...(name !== undefined && { name: name.trim() }),
        ...(weight !== undefined && { weight: parseFloat(weight) }),
        ...(length !== undefined && { length: parseFloat(length) }),
        ...(height !== undefined && { height: parseFloat(height) }),
        ...(width !== undefined && { width: parseFloat(width) }),
        ...(isActive !== undefined && { isActive }),
      },
    });

    return NextResponse.json({
      success: true,
      box: updatedBox,
    });
  } catch (error) {
    console.error('Error al actualizar caja de envío:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// DELETE /api/shipping/boxes/[id] - Eliminar caja
export async function DELETE(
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

    // Verificar que la caja existe y pertenece al tenant
    const existingBox = await prisma.shippingBox.findFirst({
      where: {
        id,
        shippingConfig: {
          tenantId: tenant.id,
        },
      },
      include: {
        shippingConfig: true,
      },
    });

    if (!existingBox) {
      return NextResponse.json({ error: 'Caja no encontrada' }, { status: 404 });
    }

    // Validar que no queden menos de 3 cajas activas si la configuración está habilitada
    if (existingBox.shippingConfig.isEnabled) {
      const activeBoxesCount = await prisma.shippingBox.count({
        where: {
          shippingConfigId: existingBox.shippingConfigId,
          isActive: true,
          id: { not: id },
        },
      });

      if (activeBoxesCount < 3) {
        return NextResponse.json(
          {
            error:
              'No puedes eliminar esta caja porque dejarías menos de 3 cajas activas. Desactiva los envíos primero o añade más cajas.',
          },
          { status: 400 }
        );
      }
    }

    // Verificar que no haya envíos activos usando esta caja
    const shipmentsUsingBox = await prisma.orderShipment.count({
      where: {
        boxId: id,
        status: {
          notIn: ['DELIVERED', 'CANCELLED', 'RETURNED'],
        },
      },
    });

    if (shipmentsUsingBox > 0) {
      return NextResponse.json(
        {
          error: `No puedes eliminar esta caja porque hay ${shipmentsUsingBox} envío(s) activo(s) usándola`,
        },
        { status: 400 }
      );
    }

    // Eliminar la caja
    await prisma.shippingBox.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      message: 'Caja eliminada correctamente',
    });
  } catch (error) {
    console.error('Error al eliminar caja de envío:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

