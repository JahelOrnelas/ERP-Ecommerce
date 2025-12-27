import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, getSessionFromRequest } from '@/lib/auth/session';
import { validatePOSAccess } from '@/lib/plan-limits/validate-module-access';

// GET /api/cashboxes - Listar cajas del tenant
export async function GET(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Validar acceso al módulo POS (cashboxes está relacionado con POS)
    try {
      await validatePOSAccess(tenant.id);
    } catch (error: any) {
      return NextResponse.json(
        { error: error.message || 'El módulo de punto de venta no está disponible en tu plan actual' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const branchId = searchParams.get('branchId');

    const where: any = {
      tenantId: tenant.id
    };

    if (branchId) {
      where.branchId = branchId;
    }

    const cashboxes = await prisma.cashbox.findMany({
      where,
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
        },
        _count: {
          select: {
            sessions: true,
            movements: true
          }
        }
      },
      orderBy: [
        { isDefault: 'desc' },
        { createdAt: 'asc' }
      ]
    });

    const formattedCashboxes = cashboxes.map(cashbox => ({
      ...cashbox,
      assignedUsers: cashbox.users.map(u => ({
        id: u.tenantUser.id,
        displayName: u.tenantUser.displayName,
        email: u.tenantUser.email
      }))
    }));

    return NextResponse.json({ cashboxes: formattedCashboxes });
  } catch (error) {
    console.error('Error al obtener cajas:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// POST /api/cashboxes - Crear nueva caja
export async function POST(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Validar acceso al módulo POS (cashboxes está relacionado con POS)
    try {
      await validatePOSAccess(tenant.id);
    } catch (error: any) {
      return NextResponse.json(
        { error: error.message || 'El módulo de punto de venta no está disponible en tu plan actual' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const {
      name,
      code,
      description,
      branchId,
      userIds = [],
      isDefault = false
    } = body;

    // Validaciones básicas
    if (!name || !code || !branchId) {
      return NextResponse.json(
        { error: 'Nombre, código y sucursal son requeridos' },
        { status: 400 }
      );
    }

    // Verificar que la sucursal existe y pertenece al tenant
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

    // Verificar que el código no esté duplicado
    const existingCashbox = await prisma.cashbox.findFirst({
      where: {
        tenantId: tenant.id,
        code: code
      }
    });

    if (existingCashbox) {
      return NextResponse.json(
        { error: 'Ya existe una caja con este código' },
        { status: 400 }
      );
    }

    // Validar que los usuarios existan y pertenezcan al tenant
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

      // Validar que cada usuario no tenga ya una caja asignada en esta sucursal
      for (const userId of userIds) {
        const existingCashboxUser = await prisma.cashboxUser.findFirst({
          where: {
            tenantId: tenant.id,
            tenantUserId: userId,
            cashbox: {
              branchId: branchId
            }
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

    // Si se marca como predeterminada, quitar el flag de otras cajas de la misma sucursal
    if (isDefault) {
      await prisma.cashbox.updateMany({
        where: {
          tenantId: tenant.id,
          branchId: branchId,
          isDefault: true
        },
        data: {
          isDefault: false
        }
      });
    }

    // Crear la caja y asignar usuarios en una transacción
    const result = await prisma.$transaction(async (tx) => {
      const cashbox = await tx.cashbox.create({
        data: {
          tenantId: tenant.id,
          branchId,
          name,
          code,
          description,
          isDefault
        }
      });

      // Asignar usuarios si se proporcionaron
      if (userIds.length > 0) {
        await tx.cashboxUser.createMany({
          data: userIds.map((userId: string) => ({
            tenantId: tenant.id,
            cashboxId: cashbox.id,
            tenantUserId: userId
          }))
        });
      }

      return cashbox;
    });

    // Obtener la caja completa con relaciones
    const cashboxWithRelations = await prisma.cashbox.findUnique({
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

    return NextResponse.json(
      {
        cashbox: {
          ...cashboxWithRelations,
          assignedUsers: cashboxWithRelations!.users.map(u => ({
            id: u.tenantUser.id,
            displayName: u.tenantUser.displayName,
            email: u.tenantUser.email
          }))
        }
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error al crear caja:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
