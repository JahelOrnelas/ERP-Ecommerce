import { prisma } from '../prisma'
import { getActiveBranchCookie, setActiveBranchCookie } from './cookies'

export interface Branch {
  id: string
  name: string
  code: string
  status: 'ACTIVE' | 'INACTIVE'
  isDefault: boolean
}

export interface Session {
  id: string
  scope: 'PLATFORM' | 'TENANT'
  userId?: string
  tenantUserId?: string
}

/**
 * Obtiene la sucursal activa desde la sesión o cookie
 */
export async function getActiveBranchFromSession(session: Session): Promise<Branch | null> {
  try {
    // Primero intentar obtener de la sesión
    if (session.id) {
      const sessionData = await prisma.session.findUnique({
        where: { id: session.id },
        select: { activeBranchId: true }
      })

      if (sessionData?.activeBranchId) {
        const branch = await prisma.branch.findUnique({
          where: { id: sessionData.activeBranchId },
          select: {
            id: true,
            name: true,
            code: true,
            status: true,
            isDefault: true
          }
        })

        if (branch && branch.status === 'ACTIVE') {
          return branch
        }
      }
    }

    // Si no hay sucursal activa en la sesión, intentar desde cookie
    const cookieBranchId = await getActiveBranchCookie()
    if (cookieBranchId) {
      const branch = await prisma.branch.findUnique({
        where: { id: cookieBranchId },
        select: {
          id: true,
          name: true,
          code: true,
          status: true,
          isDefault: true
        }
      })

      if (branch && branch.status === 'ACTIVE') {
        return branch
      }
    }

    return null
  } catch (error) {
    console.error('Error getting active branch from session:', error)
    return null
  }
}

/**
 * Obtiene la sucursal por defecto del tenant
 */
export async function getDefaultBranch(tenantId: string): Promise<Branch | null> {
  try {
    const branch = await prisma.branch.findFirst({
      where: {
        tenantId,
        isDefault: true,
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

    if (branch) {
      return branch
    }

    // Si no hay sucursal por defecto, obtener la primera activa
    const firstBranch = await prisma.branch.findFirst({
      where: {
        tenantId,
        status: 'ACTIVE'
      },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        name: true,
        code: true,
        status: true,
        isDefault: true
      }
    })

    return firstBranch
  } catch (error) {
    console.error('Error getting default branch:', error)
    return null
  }
}

/**
 * Obtiene las sucursales permitidas para el usuario según su scope
 */
export async function getUserAllowedBranches(session: Session, tenantId: string): Promise<Branch[]> {
  try {
    if (session.scope === 'PLATFORM') {
      // Los owners tienen acceso a todas las sucursales activas
      const branches = await prisma.branch.findMany({
        where: {
          tenantId,
          status: 'ACTIVE'
        },
        orderBy: [
          { isDefault: 'desc' },
          { createdAt: 'asc' }
        ],
        select: {
          id: true,
          name: true,
          code: true,
          status: true,
          isDefault: true
        }
      })

      return branches
    }

    if (session.scope === 'TENANT' && session.tenantUserId) {
      // Para usuarios de tenant, verificar permisos
      const tenantUser = await prisma.tenantUser.findUnique({
        where: { id: session.tenantUserId },
        select: { allBranches: true }
      })

      if (tenantUser?.allBranches) {
        // Si tiene acceso a todas las sucursales
        const branches = await prisma.branch.findMany({
          where: {
            tenantId,
            status: 'ACTIVE'
          },
          orderBy: [
            { isDefault: 'desc' },
            { createdAt: 'asc' }
          ],
          select: {
            id: true,
            name: true,
            code: true,
            status: true,
            isDefault: true
          }
        })

        return branches
      } else {
        // Si no tiene acceso global, obtener sucursales específicas
        const userBranches = await prisma.tenantUserBranch.findMany({
          where: {
            tenantUserId: session.tenantUserId,
            tenantId
          },
          include: {
            branch: {
              select: {
                id: true,
                name: true,
                code: true,
                status: true,
                isDefault: true
              }
            }
          }
        })

        return userBranches
          .filter(ub => ub.branch.status === 'ACTIVE')
          .map(ub => ub.branch)
          .sort((a, b) => {
            if (a.isDefault && !b.isDefault) return -1
            if (!a.isDefault && b.isDefault) return 1
            return 0
          })
      }
    }

    return []
  } catch (error) {
    console.error('Error getting user allowed branches:', error)
    return []
  }
}

/**
 * Actualiza la sucursal activa en la sesión y cookie
 */
export async function setActiveBranch(sessionId: string, branchId: string): Promise<boolean> {
  try {
    // Actualizar en la base de datos
    await prisma.session.update({
      where: { id: sessionId },
      data: { activeBranchId: branchId }
    })

    // Actualizar cookie
    await setActiveBranchCookie(branchId)

    return true
  } catch (error) {
    console.error('Error setting active branch:', error)
    return false
  }
}

/**
 * Obtiene la sucursal activa o asigna la por defecto si no existe
 */
export async function getOrSetActiveBranch(session: Session, tenantId: string): Promise<Branch | null> {
  try {
    // Intentar obtener sucursal activa actual
    let activeBranch = await getActiveBranchFromSession(session)

    if (!activeBranch) {
      // Si no hay sucursal activa, obtener la por defecto
      activeBranch = await getDefaultBranch(tenantId)

      if (activeBranch && session.id) {
        // Asignar la sucursal por defecto como activa
        await setActiveBranch(session.id, activeBranch.id)
      }
    }

    return activeBranch
  } catch (error) {
    console.error('Error getting or setting active branch:', error)
    return null
  }
}
