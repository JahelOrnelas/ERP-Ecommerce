import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../../lib/prisma';
import { getTenantFromRequest } from '../../../../../lib/auth/session';

// PATCH /api/branches/[id]/status - Cambiar estado de sucursal
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const body = await request.json();
    const { status } = body;

    // Validar que el status sea válido
    if (!status || !['ACTIVE', 'INACTIVE'].includes(status)) {
      return NextResponse.json(
        { error: 'Estado inválido. Debe ser ACTIVE o INACTIVE' },
        { status: 400 }
      );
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

    // No permitir desactivar la sucursal principal
    if (existingBranch.isDefault && status === 'INACTIVE') {
      return NextResponse.json(
        { error: 'No se puede desactivar la sucursal principal' },
        { status: 400 }
      );
    }

    // Actualizar el estado
    const branch = await prisma.branch.update({
      where: { id: params.id },
      data: { status }
    });

    return NextResponse.json({ branch });
  } catch (error) {
    console.error('Error al cambiar estado de sucursal:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
