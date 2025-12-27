import { NextRequest, NextResponse } from 'next/server';
import { getCustomerFromRequest } from '@/lib/auth/catalog-session';
import { prisma } from '@/lib/prisma';

// GET - Obtener información completa del customer autenticado
export async function GET(request: NextRequest) {
  try {
    const customer = await getCustomerFromRequest(request);

    if (!customer) {
      return NextResponse.json(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      );
    }

    // Obtener información completa del customer
    const customerData = await prisma.customer.findUnique({
      where: { id: customer.id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        taxId: true,
        street: true,
        numberExterior: true,
        numberInterior: true,
        colony: true,
        betweenStreets: true,
        references: true,
        city: true,
        state: true,
        postalCode: true,
        regimenFiscal: true,
        usoCFDI: true,
        tenantId: true,
        createdAt: true,
        updatedAt: true,
      }
    });

    if (!customerData) {
      return NextResponse.json(
        { ok: false, error: 'Cliente no encontrado' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      customer: customerData
    });
  } catch (error) {
    console.error('Error en GET /api/catalog/customer:', error);
    return NextResponse.json(
      { ok: false, error: 'Error al obtener información del cliente' },
      { status: 500 }
    );
  }
}

// PUT - Actualizar datos del customer (excepto email)
export async function PUT(request: NextRequest) {
  try {
    const customer = await getCustomerFromRequest(request);

    if (!customer) {
      return NextResponse.json(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      );
    }

    const body = await request.json();

    // Campos permitidos para actualizar (NO incluye email)
    const allowedFields: any = {};
    
    if (body.name !== undefined) allowedFields.name = body.name;
    if (body.phone !== undefined) allowedFields.phone = body.phone;
    if (body.taxId !== undefined) allowedFields.taxId = body.taxId;
    if (body.street !== undefined) allowedFields.street = body.street;
    if (body.numberExterior !== undefined) allowedFields.numberExterior = body.numberExterior;
    if (body.numberInterior !== undefined) allowedFields.numberInterior = body.numberInterior;
    if (body.colony !== undefined) allowedFields.colony = body.colony;
    if (body.betweenStreets !== undefined) allowedFields.betweenStreets = body.betweenStreets;
    if (body.references !== undefined) allowedFields.references = body.references;
    if (body.city !== undefined) allowedFields.city = body.city;
    if (body.state !== undefined) allowedFields.state = body.state;
    if (body.postalCode !== undefined) allowedFields.postalCode = body.postalCode;
    if (body.regimenFiscal !== undefined) allowedFields.regimenFiscal = body.regimenFiscal;
    if (body.usoCFDI !== undefined) allowedFields.usoCFDI = body.usoCFDI;

    // Validar que el nombre no esté vacío
    if (allowedFields.name !== undefined && !allowedFields.name.trim()) {
      return NextResponse.json(
        { ok: false, error: 'El nombre es requerido' },
        { status: 400 }
      );
    }

    // Actualizar customer
    const updatedCustomer = await prisma.customer.update({
      where: { id: customer.id },
      data: allowedFields,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        taxId: true,
        street: true,
        numberExterior: true,
        numberInterior: true,
        colony: true,
        betweenStreets: true,
        references: true,
        city: true,
        state: true,
        postalCode: true,
        regimenFiscal: true,
        usoCFDI: true,
        tenantId: true,
        updatedAt: true,
      }
    });

    return NextResponse.json({
      ok: true,
      customer: updatedCustomer,
      message: 'Perfil actualizado exitosamente'
    });
  } catch (error: any) {
    console.error('Error en PUT /api/catalog/customer:', error);
    
    if (error.code === 'P2025') {
      return NextResponse.json(
        { ok: false, error: 'Cliente no encontrado' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { ok: false, error: 'Error al actualizar el perfil' },
      { status: 500 }
    );
  }
}

// DELETE - Eliminar cuenta del customer (soft delete usando deletedAt)
export async function DELETE(request: NextRequest) {
  try {
    const customer = await getCustomerFromRequest(request);

    if (!customer) {
      return NextResponse.json(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      );
    }

    // Soft delete: marcar como eliminado
    await prisma.customer.update({
      where: { id: customer.id },
      data: {
        deletedAt: new Date()
      }
    });

    // También revocar todas las sesiones del customer
    const customerAuth = await prisma.customerAuth.findUnique({
      where: { customerId: customer.id },
      select: { id: true }
    });

    if (customerAuth) {
      await prisma.session.updateMany({
        where: {
          customerAuthId: customerAuth.id,
          revokedAt: null
        },
        data: {
          revokedAt: new Date()
        }
      });
    }

    return NextResponse.json({
      ok: true,
      message: 'Cuenta eliminada exitosamente'
    });
  } catch (error: any) {
    console.error('Error en DELETE /api/catalog/customer:', error);
    
    if (error.code === 'P2025') {
      return NextResponse.json(
        { ok: false, error: 'Cliente no encontrado' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { ok: false, error: 'Error al eliminar la cuenta' },
      { status: 500 }
    );
  }
}

