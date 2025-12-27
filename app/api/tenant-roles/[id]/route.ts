import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest } from '@/lib/auth/session';

// GET /api/tenant-roles/[id] - Obtener rol específico
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const tenant = await getTenantFromRequest(request);

    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Obtener rol con sus permisos
    const role = await prisma.tenantRole.findFirst({
      where: {
        id: params.id,
        tenantId: tenant.id
      },
      include: {
        permissions: {
          include: {
            permission: true
          }
        },
        _count: {
          select: {
            assignees: true
          }
        }
      }
    });

    if (!role) {
      return NextResponse.json({ error: 'Rol no encontrado' }, { status: 404 });
    }

    const formattedRole = {
      id: role.id,
      name: role.name,
      tenantId: role.tenantId,
      createdAt: role.createdAt,
      updatedAt: role.updatedAt,
      permissions: role.permissions.map(rp => ({
        id: rp.permission.id,
        code: rp.permission.code,
        name: rp.permission.name,
        description: rp.permission.description,
        module: rp.permission.module
      })),
      assigneesCount: role._count.assignees
    };

    return NextResponse.json({ role: formattedRole });

  } catch (error) {
    console.error('Error al obtener rol:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// PUT /api/tenant-roles/[id] - Actualizar rol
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
    const { name, permissions } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ error: 'El nombre del rol es requerido' }, { status: 400 });
    }

    // Verificar que el rol existe y pertenece al tenant
    const existingRole = await prisma.tenantRole.findFirst({
      where: {
        id: params.id,
        tenantId: tenant.id
      }
    });

    if (!existingRole) {
      return NextResponse.json({ error: 'Rol no encontrado' }, { status: 404 });
    }

    // No permitir editar el rol OWNER
    if (existingRole.name === 'OWNER') {
      return NextResponse.json({ error: 'El rol OWNER no puede ser editado' }, { status: 403 });
    }

    // Verificar que el nuevo nombre no exista en otro rol del tenant
    const duplicateRole = await prisma.tenantRole.findFirst({
      where: {
        tenantId: tenant.id,
        name: name.trim(),
        id: { not: params.id }
      }
    });

    if (duplicateRole) {
      return NextResponse.json({ error: 'Ya existe otro rol con este nombre' }, { status: 400 });
    }

    // Actualizar rol y sus permisos en una transacción
    const result = await prisma.$transaction(async (tx) => {
      // Actualizar el rol
      const role = await tx.tenantRole.update({
        where: { id: params.id },
        data: {
          name: name.trim()
        }
      });

      // Eliminar permisos existentes
      await tx.tenantRolePermission.deleteMany({
        where: {
          tenantRoleId: params.id
        }
      });

      // Crear nuevos permisos si se proporcionaron
      if (permissions && Array.isArray(permissions) && permissions.length > 0) {
        // Buscar permisos por código
        const permissionRecords = await tx.permission.findMany({
          where: { code: { in: permissions } }
        });

        const rolePermissions = permissionRecords.map((permission) => ({
          tenantId: tenant.id,
          tenantRoleId: params.id,
          permissionId: permission.id
        }));

        await tx.tenantRolePermission.createMany({
          data: rolePermissions
        });
      }

      return role;
    });

    // Obtener el rol actualizado con sus permisos
    const updatedRole = await prisma.tenantRole.findUnique({
      where: { id: params.id },
      include: {
        permissions: {
          include: {
            permission: true
          }
        }
      }
    });

    const formattedRole = {
      id: updatedRole!.id,
      name: updatedRole!.name,
      tenantId: updatedRole!.tenantId,
      createdAt: updatedRole!.createdAt,
      updatedAt: updatedRole!.updatedAt,
      permissions: updatedRole!.permissions.map(rp => ({
        id: rp.permission.id,
        code: rp.permission.code,
        name: rp.permission.name,
        description: rp.permission.description,
        module: rp.permission.module
      }))
    };

    return NextResponse.json({
      role: formattedRole,
      message: 'Rol actualizado exitosamente'
    });

  } catch (error) {
    console.error('Error al actualizar rol:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// DELETE /api/tenant-roles/[id] - Eliminar rol
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const tenant = await getTenantFromRequest(request);

    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Verificar que el rol existe y pertenece al tenant
    const existingRole = await prisma.tenantRole.findFirst({
      where: {
        id: params.id,
        tenantId: tenant.id
      },
      include: {
        _count: {
          select: {
            assignees: true
          }
        }
      }
    });

    if (!existingRole) {
      return NextResponse.json({ error: 'Rol no encontrado' }, { status: 404 });
    }

    // No permitir eliminar el rol OWNER
    if (existingRole.name === 'OWNER') {
      return NextResponse.json({ error: 'El rol OWNER no puede ser eliminado' }, { status: 403 });
    }

    // Verificar si el rol tiene usuarios asignados
    if (existingRole._count.assignees > 0) {
      return NextResponse.json({
        error: 'No se puede eliminar el rol porque tiene usuarios asignados'
      }, { status: 400 });
    }

    // Eliminar rol y sus permisos en una transacción
    await prisma.$transaction(async (tx) => {
      // Eliminar permisos del rol
      await tx.tenantRolePermission.deleteMany({
        where: {
          tenantRoleId: params.id
        }
      });

      // Eliminar el rol
      await tx.tenantRole.delete({
        where: { id: params.id }
      });
    });

    return NextResponse.json({
      message: 'Rol eliminado exitosamente'
    });

  } catch (error) {
    console.error('Error al eliminar rol:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
