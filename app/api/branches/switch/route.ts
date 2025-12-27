import { NextRequest, NextResponse } from 'next/server'
import { getSessionFromCookie, touchSession } from '@/lib/auth/session'
import { setActiveBranch, getUserAllowedBranches } from '@/lib/auth/branch-context'
import { prisma } from '@/lib/prisma'

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromCookie()
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    await touchSession(session.id)

    const body = await request.json()
    const { branchId } = body

    if (!branchId) {
      return NextResponse.json({ error: 'ID de sucursal requerido' }, { status: 400 })
    }

    // Obtener el tenant del usuario
    let tenantId: string

    if (session.scope === 'PLATFORM') {
      const user = await prisma.user.findUnique({
        where: { id: session.userId! },
        select: { id: true }
      })

      if (!user) {
        return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 })
      }

      const tenant = await prisma.tenant.findFirst({
        where: { ownerUserId: user.id },
        select: { id: true }
      })

      if (!tenant) {
        return NextResponse.json({ error: 'Tenant no encontrado' }, { status: 404 })
      }

      tenantId = tenant.id
    } else if (session.scope === 'TENANT') {
      const tenantUser = await prisma.tenantUser.findUnique({
        where: { id: session.tenantUserId! },
        select: { tenantId: true }
      })

      if (!tenantUser) {
        return NextResponse.json({ error: 'Usuario de tenant no encontrado' }, { status: 404 })
      }

      tenantId = tenantUser.tenantId
    } else {
      return NextResponse.json({ error: 'Scope de sesión inválido' }, { status: 400 })
    }

    // Obtener sucursales permitidas para el usuario
    const allowedBranches = await getUserAllowedBranches(session, tenantId)

    // Verificar que la sucursal solicitada esté en las permitidas
    const isBranchAllowed = allowedBranches.some(branch => branch.id === branchId)

    if (!isBranchAllowed) {
      return NextResponse.json({ error: 'No tienes permiso para acceder a esta sucursal' }, { status: 403 })
    }

    // Verificar que la sucursal existe y está activa
    const branch = await prisma.branch.findFirst({
      where: {
        id: branchId,
        tenantId,
        status: 'ACTIVE'
      },
      select: {
        id: true,
        name: true,
        code: true,
        status: true,
        isDefault: true
      }
    })

    if (!branch) {
      return NextResponse.json({ error: 'Sucursal no encontrada o inactiva' }, { status: 404 })
    }

    // Actualizar la sucursal activa
    const success = await setActiveBranch(session.id, branchId)

    if (!success) {
      return NextResponse.json({ error: 'Error al cambiar sucursal' }, { status: 500 })
    }

    return NextResponse.json({
      message: 'Sucursal cambiada exitosamente',
      activeBranch: branch
    })

  } catch (error) {
    console.error('Error switching branch:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}
