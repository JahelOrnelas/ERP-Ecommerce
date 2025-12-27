import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest } from '@/lib/auth/session';

// GET /api/branches/[id] - Obtener detalles de una sucursal
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const branch = await prisma.branch.findFirst({
      where: {
        id: params.id,
        tenantId: tenant.id
      }
    });

    if (!branch) {
      return NextResponse.json(
        { error: 'Sucursal no encontrada' },
        { status: 404 }
      );
    }

    return NextResponse.json({ branch });
  } catch (error) {
    console.error('Error al obtener sucursal:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// PUT /api/branches/[id] - Actualizar sucursal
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
      code,
      address,
      city,
      state,
      postalCode,
      phone,
      email,
      contactName
    } = body;

    // Verificar que la sucursal existe y pertenece al tenant
    const existingBranch = await prisma.branch.findFirst({
      where: {
        id: params.id,
        tenantId: tenant.id
      }
    });

    if (!existingBranch) {
      return NextResponse.json(
        { error: 'Sucursal no encontrada' },
        { status: 404 }
      );
    }

    // Validaciones básicas
    if (!name || !code) {
      return NextResponse.json(
        { error: 'Nombre y código son requeridos' },
        { status: 400 }
      );
    }

    // Verificar que el código no esté duplicado en el tenant (excluyendo la sucursal actual)
    if (code !== existingBranch.code) {
      const duplicateBranch = await prisma.branch.findFirst({
        where: {
          tenantId: tenant.id,
          code: code,
          id: { not: params.id }
        }
      });

      if (duplicateBranch) {
        return NextResponse.json(
          { error: 'Ya existe una sucursal con este código' },
          { status: 400 }
        );
      }
    }

    const branch = await prisma.branch.update({
      where: { id: params.id },
      data: {
        name,
        code,
        address,
        city,
        state,
        postalCode,
        phone,
        email,
        contactName
      }
    });

    return NextResponse.json({ branch });
  } catch (error) {
    console.error('Error al actualizar sucursal:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// DELETE /api/branches/[id] - Eliminar sucursal
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Verificar que la sucursal existe y pertenece al tenant
    const existingBranch = await prisma.branch.findFirst({
      where: {
        id: params.id,
        tenantId: tenant.id
      }
    });

    if (!existingBranch) {
      return NextResponse.json(
        { error: 'Sucursal no encontrada' },
        { status: 404 }
      );
    }

    // No permitir eliminar la sucursal principal
    if (existingBranch.isDefault) {
      return NextResponse.json(
        { error: 'No se puede eliminar la sucursal principal' },
        { status: 400 }
      );
    }

    // Verificar que no tenga ventas asociadas
    const salesCount = await prisma.sale.count({
      where: { branchId: params.id }
    });

    if (salesCount > 0) {
      return NextResponse.json(
        { error: 'No se puede eliminar una sucursal con ventas asociadas' },
        { status: 400 }
      );
    }

    await prisma.branch.delete({
      where: { id: params.id }
    });

    return NextResponse.json({ message: 'Sucursal eliminada correctamente' });
  } catch (error) {
    console.error('Error al eliminar sucursal:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
