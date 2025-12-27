import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest } from '@/lib/auth/session';

// GET /api/tenant-users/[id] - Obtener usuario específico
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const user = await prisma.tenantUser.findFirst({
      where: {
        id: params.id,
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
      }
    });

    if (!user) {
      return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });
    }

    // Formatear respuesta
    const formattedUser = {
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
    };

    return NextResponse.json({ user: formattedUser });
  } catch (error) {
    console.error('Error al obtener usuario:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// PUT /api/tenant-users/[id] - Actualizar usuario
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
      email,
      displayName,
      phone,
      roleId,
      allBranches = false,
      branchIds = [],
      status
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

    // Verificar que el usuario existe
    const existingUser = await prisma.tenantUser.findFirst({
      where: {
        id: params.id,
        tenantId: tenant.id
      }
    });

    if (!existingUser) {
      return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });
    }

    // Verificar que el email no esté duplicado en el tenant (excluyendo el usuario actual)
    const duplicateUser = await prisma.tenantUser.findFirst({
      where: {
        tenantId: tenant.id,
        email: email,
        id: { not: params.id }
      }
    });

    if (duplicateUser) {
      return NextResponse.json(
        { error: 'Ya existe un usuario con este email' },
        { status: 400 }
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

    // Actualizar usuario y sus relaciones en una transacción
    const result = await prisma.$transaction(async (tx) => {
      // Actualizar el usuario
      const user = await tx.tenantUser.update({
        where: { id: params.id },
        data: {
          email,
          displayName,
          phone,
          allBranches,
          status
        }
      });

      // Actualizar rol (eliminar existentes y crear nuevo)
      await tx.tenantUserRole.deleteMany({
        where: {
          tenantUserId: params.id,
          tenantId: tenant.id
        }
      });

      await tx.tenantUserRole.create({
        data: {
          tenantId: tenant.id,
          tenantUserId: params.id,
          tenantRoleId: roleId
        }
      });

      // Actualizar sucursales (eliminar existentes y crear nuevas)
      await tx.tenantUserBranch.deleteMany({
        where: {
          tenantUserId: params.id,
          tenantId: tenant.id
        }
      });

      if (!allBranches && branchIds.length > 0) {
        const userBranches = branchIds.map(branchId => ({
          tenantId: tenant.id,
          tenantUserId: params.id,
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
      message: 'Usuario actualizado exitosamente'
    });

  } catch (error) {
    console.error('Error al actualizar usuario:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// DELETE /api/tenant-users/[id] - Eliminar usuario (soft delete)
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Verificar que el usuario existe
    const existingUser = await prisma.tenantUser.findFirst({
      where: {
        id: params.id,
        tenantId: tenant.id
      }
    });

    if (!existingUser) {
      return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });
    }

    // Soft delete - cambiar status a INACTIVE
    await prisma.tenantUser.update({
      where: { id: params.id },
      data: { status: 'INACTIVE' }
    });

    return NextResponse.json({
      message: 'Usuario eliminado exitosamente'
    });

  } catch (error) {
    console.error('Error al eliminar usuario:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
