import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCustomerFromRequest } from '@/lib/auth/catalog-session';
import { CreateAddressRequest } from '@/types/address';

// GET /api/customers/me/addresses - Obtener direcciones del cliente autenticado
export async function GET(request: NextRequest) {
  try {
    const customer = await getCustomerFromRequest(request);
    
    if (!customer) {
      return NextResponse.json(
        { error: 'No autorizado. Debe iniciar sesión como cliente.' },
        { status: 401 }
      );
    }

    // Obtener todas las direcciones del customer, ordenadas por isDefault
    const addresses = await prisma.customerAddress.findMany({
      where: {
        customerId: customer.id,
      },
      orderBy: [
        { isDefault: 'desc' },
        { createdAt: 'desc' },
      ],
    });

    return NextResponse.json({
      success: true,
      addresses,
    });
  } catch (error) {
    console.error('Error fetching customer addresses:', error);
    return NextResponse.json(
      { error: 'Error al obtener las direcciones' },
      { status: 500 }
    );
  }
}

// POST /api/customers/me/addresses - Crear nueva dirección
export async function POST(request: NextRequest) {
  try {
    const customer = await getCustomerFromRequest(request);
    
    if (!customer) {
      return NextResponse.json(
        { error: 'No autorizado. Debe iniciar sesión como cliente.' },
        { status: 401 }
      );
    }

    const body: CreateAddressRequest = await request.json();

    // Validar campos requeridos
    if (!body.label || !body.firstName || !body.lastName || !body.street || !body.city || !body.state || !body.postalCode) {
      return NextResponse.json(
        { error: 'Faltan campos requeridos: label, firstName, lastName, street, city, state, postalCode' },
        { status: 400 }
      );
    }

    // Si se marca como default, desmarcar las demás
    if (body.isDefault) {
      await prisma.customerAddress.updateMany({
        where: {
          customerId: customer.id,
          isDefault: true,
        },
        data: {
          isDefault: false,
        },
      });
    }

    // Si es la primera dirección, marcarla como default automáticamente
    const existingAddresses = await prisma.customerAddress.count({
      where: {
        customerId: customer.id,
      },
    });

    const isDefault = body.isDefault ?? (existingAddresses === 0);

    // Crear la nueva dirección
    const newAddress = await prisma.customerAddress.create({
      data: {
        customerId: customer.id,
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
        isDefault,
      },
    });

    return NextResponse.json({
      success: true,
      address: newAddress,
    }, { status: 201 });
  } catch (error) {
    console.error('Error creating customer address:', error);
    return NextResponse.json(
      { error: 'Error al crear la dirección' },
      { status: 500 }
    );
  }
}

