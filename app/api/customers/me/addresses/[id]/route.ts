import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCustomerFromRequest } from '@/lib/auth/catalog-session';
import { UpdateAddressRequest } from '@/types/address';

// GET /api/customers/me/addresses/[id] - Obtener una dirección específica
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const customer = await getCustomerFromRequest(request);
    
    if (!customer) {
      return NextResponse.json(
        { error: 'No autorizado. Debe iniciar sesión como cliente.' },
        { status: 401 }
      );
    }

    const { id } = await params;

    const address = await prisma.customerAddress.findFirst({
      where: {
        id,
        customerId: customer.id,
      },
    });

    if (!address) {
      return NextResponse.json(
        { error: 'Dirección no encontrada' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      address,
    });
  } catch (error) {
    console.error('Error fetching customer address:', error);
    return NextResponse.json(
      { error: 'Error al obtener la dirección' },
      { status: 500 }
    );
  }
}

// PUT /api/customers/me/addresses/[id] - Actualizar dirección
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const customer = await getCustomerFromRequest(request);
    
    if (!customer) {
      return NextResponse.json(
        { error: 'No autorizado. Debe iniciar sesión como cliente.' },
        { status: 401 }
      );
    }

    const { id } = await params;
    const body: Partial<UpdateAddressRequest> = await request.json();

    // Verificar que la dirección pertenece al customer
    const existingAddress = await prisma.customerAddress.findFirst({
      where: {
        id,
        customerId: customer.id,
      },
    });

    if (!existingAddress) {
      return NextResponse.json(
        { error: 'Dirección no encontrada' },
        { status: 404 }
      );
    }

    // Si se marca como default, desmarcar las demás
    if (body.isDefault && !existingAddress.isDefault) {
      await prisma.customerAddress.updateMany({
        where: {
          customerId: customer.id,
          isDefault: true,
          id: { not: id },
        },
        data: {
          isDefault: false,
        },
      });
    }

    // Actualizar la dirección
    const updatedAddress = await prisma.customerAddress.update({
      where: {
        id,
      },
      data: {
        label: body.label,
        firstName: body.firstName,
        lastName: body.lastName,
        phone: body.phone,
        street: body.street,
        numberExterior: body.numberExterior,
        numberInterior: body.numberInterior,
        colony: body.colony,
        city: body.city,
        state: body.state,
        postalCode: body.postalCode,
        references: body.references,
        isDefault: body.isDefault,
      },
    });

    return NextResponse.json({
      success: true,
      address: updatedAddress,
    });
  } catch (error) {
    console.error('Error updating customer address:', error);
    return NextResponse.json(
      { error: 'Error al actualizar la dirección' },
      { status: 500 }
    );
  }
}

// DELETE /api/customers/me/addresses/[id] - Eliminar dirección
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const customer = await getCustomerFromRequest(request);
    
    if (!customer) {
      return NextResponse.json(
        { error: 'No autorizado. Debe iniciar sesión como cliente.' },
        { status: 401 }
      );
    }

    const { id } = await params;

    // Verificar que la dirección pertenece al customer
    const existingAddress = await prisma.customerAddress.findFirst({
      where: {
        id,
        customerId: customer.id,
      },
    });

    if (!existingAddress) {
      return NextResponse.json(
        { error: 'Dirección no encontrada' },
        { status: 404 }
      );
    }

    // Si es la dirección por defecto y hay más direcciones, marcar otra como default
    if (existingAddress.isDefault) {
      const otherAddresses = await prisma.customerAddress.findMany({
        where: {
          customerId: customer.id,
          id: { not: id },
        },
        orderBy: {
          createdAt: 'desc',
        },
        take: 1,
      });

      if (otherAddresses.length > 0) {
        await prisma.customerAddress.update({
          where: {
            id: otherAddresses[0].id,
          },
          data: {
            isDefault: true,
          },
        });
      }
    }

    // Eliminar la dirección
    await prisma.customerAddress.delete({
      where: {
        id,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Dirección eliminada correctamente',
    });
  } catch (error) {
    console.error('Error deleting customer address:', error);
    return NextResponse.json(
      { error: 'Error al eliminar la dirección' },
      { status: 500 }
    );
  }
}

