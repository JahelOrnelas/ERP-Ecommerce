import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest } from '@/lib/auth/session';

// GET /api/cashboxes/[id] - Obtener detalles de una caja
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const cashbox = await prisma.cashbox.findFirst({
      where: {
        id,
        tenantId: tenant.id
      },
      include: {
        branch: {
          select: {
            id: true,
            name: true,
            code: true
          }
        },
        users: {
          include: {
            tenantUser: {
              select: {
                id: true,
                displayName: true,
                email: true
              }
            }
          }
        }
      }
    });

    if (!cashbox) {
      return NextResponse.json(
        { error: 'Caja no encontrada' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      cashbox: {
        ...cashbox,
        assignedUsers: cashbox.users.map(u => ({
          id: u.tenantUser.id,
          displayName: u.tenantUser.displayName,
          email: u.tenantUser.email
        }))
      }
    });
  } catch (error) {
    console.error('Error al obtener caja:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// PUT /api/cashboxes/[id] - Actualizar caja
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const body = await request.json();
    const {
      name,
      code,
      description,
      branchId,
      userIds,
      isDefault
    } = body;

    // Verificar que la caja existe
    const existingCashbox = await prisma.cashbox.findFirst({
      where: {
        id,
        tenantId: tenant.id
      }
    });

    if (!existingCashbox) {
      return NextResponse.json(
        { error: 'Caja no encontrada' },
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

    // Verificar que el código no esté duplicado (excluyendo la caja actual)
    if (code !== existingCashbox.code) {
      const duplicateCashbox = await prisma.cashbox.findFirst({
        where: {
          tenantId: tenant.id,
          code: code,
          id: { not: id }
        }
      });

      if (duplicateCashbox) {
        return NextResponse.json(
          { error: 'Ya existe una caja con este código' },
          { status: 400 }
        );
      }
    }

    // Validar sucursal si se cambió
    if (branchId && branchId !== existingCashbox.branchId) {
      const branch = await prisma.branch.findFirst({
        where: {
          id: branchId,
          tenantId: tenant.id
        }
      });

      if (!branch) {
        return NextResponse.json(
          { error: 'Sucursal no encontrada' },
          { status: 404 }
        );
      }
    }

    // Validar usuarios si se proporcionaron
    if (userIds !== undefined && Array.isArray(userIds)) {
      // Validar que los usuarios existan
      if (userIds.length > 0) {
        const users = await prisma.tenantUser.findMany({
          where: {
            id: { in: userIds },
            tenantId: tenant.id
          }
        });

        if (users.length !== userIds.length) {
          return NextResponse.json(
            { error: 'Uno o más usuarios no son válidos' },
            { status: 400 }
          );
        }

        // Validar que cada usuario no tenga ya otra caja asignada en esta sucursal
        const targetBranchId = branchId || existingCashbox.branchId;
        for (const userId of userIds) {
          const existingCashboxUser = await prisma.cashboxUser.findFirst({
          where: {
            tenantId: tenant.id,
            tenantUserId: userId,
            cashbox: {
              branchId: targetBranchId
            },
            cashboxId: { not: id }
          }
        });

          if (existingCashboxUser) {
            return NextResponse.json(
              { error: `El usuario ya tiene una caja asignada en esta sucursal` },
              { status: 400 }
            );
          }
        }
      }
    }

    // Si se marca como predeterminada, quitar el flag de otras cajas de la misma sucursal
    if (isDefault === true) {
      const targetBranchId = branchId || existingCashbox.branchId;
      await prisma.cashbox.updateMany({
        where: {
          tenantId: tenant.id,
          branchId: targetBranchId,
          isDefault: true,
          id: { not: id }
        },
        data: {
          isDefault: false
        }
      });
    }

    // Actualizar en transacción
    const result = await prisma.$transaction(async (tx) => {
      // Actualizar datos básicos
      const updateData: any = {
        name,
        code,
        description: description !== undefined ? description : existingCashbox.description
      };

      if (branchId) {
        updateData.branchId = branchId;
      }

      if (isDefault !== undefined) {
        updateData.isDefault = isDefault;
      }

      const cashbox = await tx.cashbox.update({
        where: { id },
        data: updateData
      });

      // Actualizar usuarios si se proporcionaron
      if (userIds !== undefined) {
        // Eliminar asignaciones actuales
        await tx.cashboxUser.deleteMany({
          where: {
            cashboxId: id,
            tenantId: tenant.id
          }
        });

        // Crear nuevas asignaciones
        if (userIds.length > 0) {
          await tx.cashboxUser.createMany({
            data: userIds.map((userId: string) => ({
              tenantId: tenant.id,
              cashboxId: id,
              tenantUserId: userId
            }))
          });
        }
      }

      return cashbox;
    });

    // Obtener la caja actualizada con relaciones
    const updatedCashbox = await prisma.cashbox.findUnique({
      where: { id: result.id },
      include: {
        branch: {
          select: {
            id: true,
            name: true,
            code: true
          }
        },
        users: {
          include: {
            tenantUser: {
              select: {
                id: true,
                displayName: true,
                email: true
              }
            }
          }
        }
      }
    });

    return NextResponse.json({
      cashbox: {
        ...updatedCashbox,
        assignedUsers: updatedCashbox!.users.map(u => ({
          id: u.tenantUser.id,
          displayName: u.tenantUser.displayName,
          email: u.tenantUser.email
        }))
      }
    });
  } catch (error) {
    console.error('Error al actualizar caja:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// DELETE /api/cashboxes/[id] - Eliminar caja
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Verificar que la caja existe
    const existingCashbox = await prisma.cashbox.findFirst({
      where: {
        id,
        tenantId: tenant.id
      }
    });

    if (!existingCashbox) {
      return NextResponse.json(
        { error: 'Caja no encontrada' },
        { status: 404 }
      );
    }

    // Verificar que no tenga sesiones abiertas
    const openSession = await prisma.cashboxSession.findFirst({
      where: {
        cashboxId: id,
        status: 'OPEN'
      }
    });

    if (openSession) {
      return NextResponse.json(
        { error: 'No se puede eliminar una caja con sesión abierta' },
        { status: 400 }
      );
    }

    // Verificar que no tenga movimientos asociados
    const movementsCount = await prisma.cashMovement.count({
      where: {
        cashboxId: id
      }
    });

    if (movementsCount > 0) {
      return NextResponse.json(
        { error: 'No se puede eliminar una caja con movimientos asociados' },
        { status: 400 }
      );
    }

    // Eliminar la caja (las relaciones se eliminan en cascade)
    await prisma.cashbox.delete({
      where: { id }
    });

    return NextResponse.json({ message: 'Caja eliminada correctamente' });
  } catch (error) {
    console.error('Error al eliminar caja:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}