import { NextRequest, NextResponse } from 'next/server';
import { getCustomerFromRequest } from '@/lib/auth/catalog-session';
import { prisma } from '@/lib/prisma';

// GET - Listar direcciones del customer
export async function GET(request: NextRequest) {
  try {
    const customer = await getCustomerFromRequest(request);

    if (!customer) {
      return NextResponse.json(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      );
    }

    const addresses = await prisma.customerAddress.findMany({
      where: {
        customerId: customer.id
      },
      orderBy: [
        { isDefault: 'desc' },
        { createdAt: 'desc' }
      ]
    });

    return NextResponse.json({
      ok: true,
      addresses
    });
  } catch (error) {
    console.error('Error en GET /api/catalog/customer/addresses:', error);
    return NextResponse.json(
      { ok: false, error: 'Error al obtener las direcciones' },
      { status: 500 }
    );
  }
}

// POST - Crear nueva dirección
export async function POST(request: NextRequest) {
  try {
    const customer = await getCustomerFromRequest(request);

    if (!customer) {
      return NextResponse.json(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      );
    }

    const body = await request.json();

    // Validar campos requeridos
    if (!body.label || !body.firstName || !body.lastName || !body.street || !body.city || !body.state || !body.postalCode) {
      return NextResponse.json(
        { ok: false, error: 'Faltan campos requeridos' },
        { status: 400 }
      );
    }

    // Si se marca como default, desmarcar las demás
    if (body.isDefault) {
      await prisma.customerAddress.updateMany({
        where: {
          customerId: customer.id,
          isDefault: true
        },
        data: {
          isDefault: false
        }
      });
    }

    // Crear nueva dirección
    const newAddress = await prisma.customerAddress.create({
      data: {
        customerId: customer.id,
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
        isDefault: body.isDefault || false,
      }
    });

    return NextResponse.json({
      ok: true,
      address: newAddress,
      message: 'Dirección creada exitosamente'
    }, { status: 201 });
  } catch (error: any) {
    console.error('Error en POST /api/catalog/customer/addresses:', error);
    return NextResponse.json(
      { ok: false, error: 'Error al crear la dirección' },
      { status: 500 }
    );
  }
}
