import { NextResponse } from 'next/server'
import { getSessionFromCookie, touchSession } from '@/lib/auth/session'
import { getOrSetActiveBranch, getUserAllowedBranches } from '@/lib/auth/branch-context'
import { PERMISSIONS_CONFIG } from '@/lib/permissions/permissions-config'

export async function GET() {
  try {
    const session = await getSessionFromCookie()
    if (!session) return new NextResponse('Unauthorized', { status: 401 })

    await touchSession(session.id)

    // Intentar usar base de datos si está disponible
    try {
      const { prisma } = await import('@/lib/prisma')

      if (session.scope === 'PLATFORM') {
        const user = await prisma.user.findUnique({
          where: { id: session.userId! },
          select: {
            id: true,
            email: true,
            displayName: true,
            isSuperAdmin: true
          }
        })

        if (!user) {
          return new NextResponse('User not found', { status: 404 })
        }

        // Buscar tenant asociado al owner
        const tenant = await prisma.tenant.findFirst({
          where: { ownerUserId: user.id },
          select: { id: true, name: true }
        })

        // Obtener información de sucursales
        let activeBranch = null
        let allowedBranches = []

        if (tenant) {
          activeBranch = await getOrSetActiveBranch(session, tenant.id)
          allowedBranches = await getUserAllowedBranches(session, tenant.id)
        }

        // Usuarios PLATFORM (owners/superadmins) tienen todos los permisos
        const allPermissions = PERMISSIONS_CONFIG.map(p => p.code)

        return NextResponse.json({
          scope: 'PLATFORM',
          user,
          tenant: tenant || null,
          activeBranch,
          allowedBranches,
          permissions: allPermissions
        })
      }

      if (session.scope === 'TENANT') {
        const tenantUser = await prisma.tenantUser.findUnique({
          where: { id: session.tenantUserId! },
          select: {
            id: true,
            email: true,
            displayName: true,
            tenantId: true
          }
        })

        if (!tenantUser) {
          return new NextResponse('Tenant user not found', { status: 404 })
        }

        // Obtener información del tenant
        const tenant = await prisma.tenant.findUnique({
          where: { id: tenantUser.tenantId },
          select: { id: true, name: true, status: true }
        })

        // Obtener roles del usuario en el tenant con sus permisos
        const userRoles = await prisma.tenantUserRole.findMany({
          where: { tenantUserId: tenantUser.id },
          include: {
            tenantRole: {
              select: {
                name: true,
                permissions: {
                  include: {
                    permission: {
                      select: {
                        code: true
                      }
                    }
                  }
                }
              }
            }
          }
        })

        // Consolidar permisos únicos de todos los roles del usuario
        const permissionsSet = new Set<string>()
        userRoles.forEach(userRole => {
          userRole.tenantRole.permissions.forEach(rp => {
            permissionsSet.add(rp.permission.code)
          })
        })
        const userPermissions = Array.from(permissionsSet)

        // Obtener el nombre del primer rol para mostrar (compatibilidad)
        const primaryRoleName = userRoles[0]?.tenantRole?.name || 'Usuario'

        // Obtener información de sucursales
        let activeBranch = null
        let allowedBranches = []

        if (tenant) {
          activeBranch = await getOrSetActiveBranch(session, tenant.id)
          allowedBranches = await getUserAllowedBranches(session, tenant.id)
        }

        return NextResponse.json({
          scope: 'TENANT',
          tenantUser: {
            ...tenantUser,
            role: primaryRoleName
          },
          tenant: tenant ? {
            id: tenant.id,
            name: tenant.name,
            status: tenant.status
          } : null,
          activeBranch,
          allowedBranches,
          permissions: userPermissions
        })
      }

      return new NextResponse('Invalid session scope', { status: 400 })
    } catch (dbError) {
      console.log('Base de datos no disponible para /api/auth/me')

      // Fallback: devolver datos básicos sin base de datos
      if (session.scope === 'PLATFORM') {
        const allPermissions = PERMISSIONS_CONFIG.map(p => p.code)
        return NextResponse.json({
          scope: 'PLATFORM',
          user: {
            id: session.userId || 'unknown',
            email: 'usuario@ejemplo.com',
            displayName: 'Usuario',
            isSuperAdmin: false
          },
          tenant: null,
          activeBranch: null,
          allowedBranches: [],
          permissions: allPermissions
        })
      }

      if (session.scope === 'TENANT') {
        return NextResponse.json({
          scope: 'TENANT',
          tenantUser: {
            id: session.tenantUserId || 'unknown',
            email: 'usuario@ejemplo.com',
            displayName: 'Usuario',
            tenantId: 'tenant-unknown',
            role: 'Usuario'
          },
          tenant: {
            id: 'tenant-unknown',
            name: 'Mi Empresa'
          },
          activeBranch: null,
          allowedBranches: [],
          permissions: []
        })
      }

      return new NextResponse('Invalid session', { status: 400 })
    }
  } catch (error) {
    console.error('Error in /api/auth/me:', error)
    return new NextResponse('Internal Server Error', { status: 500 })
  }
}


