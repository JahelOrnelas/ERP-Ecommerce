import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, requirePermission } from '@/lib/auth/session';

// GET /api/tenant-roles - Listar roles del tenant
export async function GET(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);

    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Validar permiso para ver roles
    const permissionError = await requirePermission(request, 'ROLES_VIEW');
    if (permissionError) {
      return NextResponse.json(
        { error: permissionError.error },
        { status: permissionError.status }
      );
    }

    // Obtener roles del tenant con sus permisos
    const roles = await prisma.tenantRole.findMany({
      where: { tenantId: tenant.id },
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
      },
      orderBy: { createdAt: 'desc' }
    });

    // Formatear respuesta
    const formattedRoles = roles.map(role => ({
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
    }));

    return NextResponse.json({
      roles: formattedRoles,
      total: formattedRoles.length
    });

  } catch (error) {
    console.error('Error al obtener roles:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// POST /api/tenant-roles - Crear nuevo rol
export async function POST(request: NextRequest) {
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

    // Verificar que el nombre del rol no exista en el tenant
    const existingRole = await prisma.tenantRole.findFirst({
      where: {
        tenantId: tenant.id,
        name: name.trim()
      }
    });

    if (existingRole) {
      return NextResponse.json({ error: 'Ya existe un rol con este nombre' }, { status: 400 });
    }

    // Crear rol y sus permisos en una transacción
    const result = await prisma.$transaction(async (tx) => {
      // Crear el rol
      const role = await tx.tenantRole.create({
        data: {
          tenantId: tenant.id,
          name: name.trim()
        }
      });

      // Crear los permisos del rol si se proporcionaron
      if (permissions && Array.isArray(permissions) && permissions.length > 0) {
        // Buscar permisos por código
        const permissionRecords = await tx.permission.findMany({
          where: { code: { in: permissions } }
        });

        const rolePermissions = permissionRecords.map((permission) => ({
          tenantId: tenant.id,
          tenantRoleId: role.id,
          permissionId: permission.id
        }));

        await tx.tenantRolePermission.createMany({
          data: rolePermissions
        });
      }

      return role;
    });

    // Obtener el rol creado con sus permisos
    const createdRole = await prisma.tenantRole.findUnique({
      where: { id: result.id },
      include: {
        permissions: {
          include: {
            permission: true
          }
        }
      }
    });

    const formattedRole = {
      id: createdRole!.id,
      name: createdRole!.name,
      tenantId: createdRole!.tenantId,
      createdAt: createdRole!.createdAt,
      updatedAt: createdRole!.updatedAt,
      permissions: createdRole!.permissions.map(rp => ({
        id: rp.permission.id,
        code: rp.permission.code,
        name: rp.permission.name,
        description: rp.permission.description,
        module: rp.permission.module
      }))
    };

    return NextResponse.json({
      role: formattedRole,
      message: 'Rol creado exitosamente'
    }, { status: 201 });

  } catch (error) {
    console.error('Error al crear rol:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
