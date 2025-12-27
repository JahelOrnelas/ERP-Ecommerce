import { NextRequest, NextResponse } from 'next/server';
import { getCustomerFromRequest } from '@/lib/auth/catalog-session';
import { prisma } from '@/lib/prisma';

interface RouteContext {
  params: Promise<{ id: string }>;
}

// GET - Obtener una dirección específica
export async function GET(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const customer = await getCustomerFromRequest(request);

    if (!customer) {
      return NextResponse.json(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      );
    }

    const { id } = await context.params;

    const address = await prisma.customerAddress.findFirst({
      where: {
        id,
        customerId: customer.id
      }
    });

    if (!address) {
      return NextResponse.json(
        { ok: false, error: 'Dirección no encontrada' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      address
    });
  } catch (error) {
    console.error('Error en GET /api/catalog/customer/addresses/[id]:', error);
    return NextResponse.json(
      { ok: false, error: 'Error al obtener la dirección' },
      { status: 500 }
    );
  }
}

// PUT - Actualizar una dirección
export async function PUT(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const customer = await getCustomerFromRequest(request);

    if (!customer) {
      return NextResponse.json(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const body = await request.json();

    // Verificar que la dirección pertenece al customer
    const existingAddress = await prisma.customerAddress.findFirst({
      where: {
        id,
        customerId: customer.id
      }
    });

    if (!existingAddress) {
      return NextResponse.json(
        { ok: false, error: 'Dirección no encontrada' },
        { status: 404 }
      );
    }

    // Validar campos requeridos
    if (!body.label || !body.firstName || !body.lastName || !body.street || !body.city || !body.state || !body.postalCode) {
      return NextResponse.json(
        { ok: false, error: 'Faltan campos requeridos' },
        { status: 400 }
      );
    }

    // Si se marca como default, desmarcar las demás
    if (body.isDefault && !existingAddress.isDefault) {
      await prisma.customerAddress.updateMany({
        where: {
          customerId: customer.id,
          isDefault: true,
          id: { not: id }
        },
        data: {
          isDefault: false
        }
      });
    }

    // Actualizar dirección
    const updatedAddress = await prisma.customerAddress.update({
      where: { id },
      data: {
        label: body.label,
        firstName: body.firstName,
        lastName: body.lastName,
        phone: body.phone || null,
        street: body.street,
        numberExterior: body.numberExterior || null,
        numberInterior: body.numberInterior || null,
        colony: body.colony || null,
        city: body.city,
        state: body.state,
        postalCode: body.postalCode,
        references: body.references || null,
        isDefault: body.isDefault !== undefined ? body.isDefault : existingAddress.isDefault,
      }
    });

    return NextResponse.json({
      ok: true,
      address: updatedAddress,
      message: 'Dirección actualizada exitosamente'
    });
  } catch (error: any) {
    console.error('Error en PUT /api/catalog/customer/addresses/[id]:', error);
    
    if (error.code === 'P2025') {
      return NextResponse.json(
        { ok: false, error: 'Dirección no encontrada' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { ok: false, error: 'Error al actualizar la dirección' },
      { status: 500 }
    );
  }
}

// DELETE - Eliminar una dirección
export async function DELETE(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const customer = await getCustomerFromRequest(request);

    if (!customer) {
      return NextResponse.json(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      );
    }

    const { id } = await context.params;

    // Verificar que la dirección pertenece al customer
    const existingAddress = await prisma.customerAddress.findFirst({
      where: {
        id,
        customerId: customer.id
      }
    });

    if (!existingAddress) {
      return NextResponse.json(
        { ok: false, error: 'Dirección no encontrada' },
        { status: 404 }
      );
    }

    // Eliminar dirección
    await prisma.customerAddress.delete({
      where: { id }
    });

    return NextResponse.json({
      ok: true,
      message: 'Dirección eliminada exitosamente'
    });
  } catch (error: any) {
    console.error('Error en DELETE /api/catalog/customer/addresses/[id]:', error);
    
    if (error.code === 'P2025') {
      return NextResponse.json(
        { ok: false, error: 'Dirección no encontrada' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { ok: false, error: 'Error al eliminar la dirección' },
      { status: 500 }
    );
  }
}

// PATCH - Marcar como dirección por defecto
export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const customer = await getCustomerFromRequest(request);

    if (!customer) {
      return NextResponse.json(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      );
    }

    const { id } = await context.params;

    // Verificar que la dirección pertenece al customer
    const existingAddress = await prisma.customerAddress.findFirst({
      where: {
        id,
        customerId: customer.id
      }
    });

    if (!existingAddress) {
      return NextResponse.json(
        { ok: false, error: 'Dirección no encontrada' },
        { status: 404 }
      );
    }

    // Desmarcar todas las direcciones como default
    await prisma.customerAddress.updateMany({
      where: {
        customerId: customer.id,
        isDefault: true
      },
      data: {
        isDefault: false
      }
    });

    // Marcar esta dirección como default
    const updatedAddress = await prisma.customerAddress.update({
      where: { id },
      data: {
        isDefault: true
      }
    });

    return NextResponse.json({
      ok: true,
      address: updatedAddress,
      message: 'Dirección marcada como predeterminada'
    });
  } catch (error: any) {
    console.error('Error en PATCH /api/catalog/customer/addresses/[id]:', error);
    
    if (error.code === 'P2025') {
      return NextResponse.json(
        { ok: false, error: 'Dirección no encontrada' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { ok: false, error: 'Error al actualizar la dirección' },
      { status: 500 }
    );
  }
}
