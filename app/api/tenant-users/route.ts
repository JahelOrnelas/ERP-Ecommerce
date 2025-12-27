import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, requirePermission } from '@/lib/auth/session';
import { checkNumericLimit } from '@/lib/plan-limits/check-limits';

// GET /api/tenant-users - Listar usuarios del tenant
export async function GET(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Validar permiso para ver usuarios
    const permissionError = await requirePermission(request, 'USERS_VIEW');
    if (permissionError) {
      return NextResponse.json(
        { error: permissionError.error },
        { status: permissionError.status }
      );
    }

    const users = await prisma.tenantUser.findMany({
      where: {
        tenantId: tenant.id
      },
      include: {
        roles: {
          include: {
            tenantRole: true
          }
        },
        tenantUserBranches: {
          include: {
            branch: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    // Formatear respuesta
    const formattedUsers = users.map(user => ({
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      phone: user.phone,
      allBranches: user.allBranches,
      status: user.status,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      roles: user.roles.map(ur => ({
        id: ur.tenantRole.id,
        name: ur.tenantRole.name
      })),
      branches: user.tenantUserBranches.map(ub => ({
        id: ub.branch.id,
        name: ub.branch.name,
        code: ub.branch.code
      }))
    }));

    return NextResponse.json({ users: formattedUsers });
  } catch (error) {
    console.error('Error al obtener usuarios:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// POST /api/tenant-users - Crear nuevo usuario
export async function POST(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const body = await request.json();
    const {
      email,
      displayName,
      phone,
      roleId,
      allBranches = false,
      branchIds = [],
      status = 'ACTIVE'
    } = body;

    // Validaciones básicas
    if (!email || !displayName) {
      return NextResponse.json(
        { error: 'Email y nombre son requeridos' },
        { status: 400 }
      );
    }

    if (!roleId) {
      return NextResponse.json(
        { error: 'Debe seleccionar un rol' },
        { status: 400 }
      );
    }

    // Validar formato de email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: 'El formato del email no es válido' },
        { status: 400 }
      );
    }

    // Normalizar email - CRÍTICO para seguridad y consistencia
    const normalizedEmail = email.trim().toLowerCase();

    // Verificar que el email no esté duplicado en el tenant
    const existingUser = await prisma.tenantUser.findFirst({
      where: {
        tenantId: tenant.id,
        email: normalizedEmail
      }
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'Ya existe un usuario con este email' },
        { status: 400 }
      );
    }

    // Validar límite de usuarios del plan
    const currentUsersCount = await prisma.tenantUser.count({
      where: {
        tenantId: tenant.id,
        status: 'ACTIVE'
      }
    });

    const limitCheck = await checkNumericLimit(tenant.id, 'MAX_USERS', currentUsersCount);
    if (!limitCheck.allowed) {
      return NextResponse.json(
        { error: limitCheck.error || 'Has alcanzado el límite de usuarios de tu plan' },
        { status: 403 }
      );
    }

    // Verificar que el rol existe
    const role = await prisma.tenantRole.findFirst({
      where: {
        id: roleId,
        tenantId: tenant.id
      }
    });

    if (!role) {
      return NextResponse.json(
        { error: 'El rol seleccionado no existe' },
        { status: 400 }
      );
    }

    // Si no tiene acceso a todas las sucursales, validar que se hayan seleccionado sucursales
    if (!allBranches && (!branchIds || branchIds.length === 0)) {
      return NextResponse.json(
        { error: 'Debe seleccionar al menos una sucursal' },
        { status: 400 }
      );
    }

    // Verificar que las sucursales existen
    if (!allBranches && branchIds.length > 0) {
      const branches = await prisma.branch.findMany({
        where: {
          id: { in: branchIds },
          tenantId: tenant.id
        }
      });

      if (branches.length !== branchIds.length) {
        return NextResponse.json(
          { error: 'Una o más sucursales no existen' },
          { status: 400 }
        );
      }
    }

    // Crear usuario y sus relaciones en una transacción
    const result = await prisma.$transaction(async (tx) => {
      // Crear el usuario - guardar email normalizado
      const user = await tx.tenantUser.create({
        data: {
          tenantId: tenant.id,
          email: normalizedEmail,
          displayName,
          phone,
          allBranches,
          status
        }
      });

      // Asignar rol
      await tx.tenantUserRole.create({
        data: {
          tenantId: tenant.id,
          tenantUserId: user.id,
          tenantRoleId: roleId
        }
      });

      // Asignar sucursales si no tiene acceso a todas
      if (!allBranches && branchIds.length > 0) {
        const userBranches = branchIds.map(branchId => ({
          tenantId: tenant.id,
          tenantUserId: user.id,
          branchId
        }));

        await tx.tenantUserBranch.createMany({
          data: userBranches
        });
      }

      return user;
    });

    return NextResponse.json({
      user: result,
      message: 'Usuario creado exitosamente'
    }, { status: 201 });

  } catch (error) {
    console.error('Error al crear usuario:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
