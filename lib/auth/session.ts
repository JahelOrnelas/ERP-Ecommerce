import crypto from 'crypto'
import { prisma } from '../prisma'
import { AuthScope } from '@prisma/client'
import { getDeviceCookie, setDeviceCookie, getSessionCookie, setSessionCookie, setSessionCookiePersistent, setSessionCookieBrowser, clearSessionCookie, setActiveBranchCookie } from './cookies'
import { getDefaultBranch } from './branch-context'

const FIFTEEN_DAYS_MS = 15 * 24 * 60 * 60 * 1000
const ONE_HOUR_MS = 60 * 60 * 1000 // 1 hora en milisegundos

function generateIdAndSecret() {
  const id = crypto.randomUUID()
  const secret = crypto.randomBytes(32).toString('base64url')
  return { id, secret }
}

function hashSecret(secret: string) {
  return crypto.createHash('sha256').update(secret).digest('hex')
}

export function composeSessionToken(id: string, secret: string) {
  return `${id}.${secret}`
}

export function splitSessionToken(token: string | undefined): { id: string; secret: string } | null {
  if (!token) return null
  const [id, secret] = token.split('.')
  if (!id || !secret) return null
  return { id, secret }
}

export async function createSession(params: {
  scope: AuthScope
  subjectId: string
  browserId?: string
  userAgent?: string
  ip?: string
  label?: string
  isPersistent?: boolean
}) {
  const db = prisma as any
  const existingBrowserId = params.browserId ?? await getDeviceCookie()
  const browserId = existingBrowserId ?? crypto.randomUUID()

  if (!existingBrowserId) await setDeviceCookie(browserId)

  const { id, secret } = generateIdAndSecret()
  const secretHash = hashSecret(secret)

  const data: any = {
    id,
    scope: params.scope,
    browserId,
    secretHash,
    userAgent: params.userAgent,
    ip: params.ip,
    label: params.label,
    isPersistent: params.isPersistent ?? false,
  }

  if (params.scope === 'PLATFORM') {
    data.userId = params.subjectId
  } else {
    data.tenantUserId = params.subjectId
  }

  await db.session.create({ data })
  const token = composeSessionToken(id, secret)
  
  // Usar función apropiada según isPersistent
  if (params.isPersistent) {
    await setSessionCookiePersistent(token)
  } else {
    await setSessionCookieBrowser(token)
  }

  // Asignar sucursal por defecto si es un usuario de tenant
  if (params.scope === 'TENANT') {
    try {
      // Obtener el tenant del usuario
      const tenantUser = await prisma.tenantUser.findUnique({
        where: { id: params.subjectId },
        select: { tenantId: true }
      })

      if (tenantUser) {
        // Obtener la sucursal por defecto
        const defaultBranch = await getDefaultBranch(tenantUser.tenantId)

        if (defaultBranch) {
          // Actualizar la sesión con la sucursal por defecto
          await db.session.update({
            where: { id },
            data: { activeBranchId: defaultBranch.id }
          })

          // Establecer cookie de sucursal activa
          await setActiveBranchCookie(defaultBranch.id)
        }
      }
    } catch (error) {
      console.error('Error setting default branch for session:', error)
      // No fallar la creación de sesión si hay error con la sucursal
    }
  }

  return { id, browserId, token }
}

export async function getSessionFromCookie(options?: { now?: Date }) {
  const token = await getSessionCookie()
  const parts = splitSessionToken(token)
  if (!parts) return null

  const db = prisma as any
  const session = await db.session.findUnique({ where: { id: parts.id } })
  if (!session || session.revokedAt) return null

  const now = options?.now ?? new Date()
  const timeSinceLastUse = now.getTime() - session.lastUsedAt.getTime()
  
  // Sesiones no persistentes expiran después de 1 hora
  if (!session.isPersistent && timeSinceLastUse > ONE_HOUR_MS) {
    // expirada por inactividad (sesión no persistente)
    await db.session.update({ where: { id: session.id }, data: { revokedAt: now } })
    await clearSessionCookie()
    return null
  }
  
  // Sesiones persistentes expiran después de 15 días
  if (session.isPersistent && timeSinceLastUse > FIFTEEN_DAYS_MS) {
    // expirada por inactividad (sesión persistente)
    await db.session.update({ where: { id: session.id }, data: { revokedAt: now } })
    await clearSessionCookie()
    return null
  }

  const expected = session.secretHash
  const provided = hashSecret(parts.secret)
  if (expected !== provided) return null

  return session
}

export async function touchSession(sessionId: string) {
  const db = prisma as any
  await db.session.update({ where: { id: sessionId }, data: { lastUsedAt: new Date() } })
}

export async function rotateSessionSecret(sessionId: string) {
  const secret = crypto.randomBytes(32).toString('base64url')
  const secretHash = hashSecret(secret)
  const db = prisma as any
  
  // Obtener la sesión para verificar si es persistente
  const session = await db.session.findUnique({ 
    where: { id: sessionId },
    select: { isPersistent: true }
  })
  
  await db.session.update({ where: { id: sessionId }, data: { secretHash, lastUsedAt: new Date() } })
  const token = composeSessionToken(sessionId, secret)
  
  // Usar función apropiada según isPersistent
  if (session?.isPersistent) {
    await setSessionCookiePersistent(token)
  } else {
    await setSessionCookieBrowser(token)
  }
  
  return token
}

export async function revokeSession(sessionId: string) {
  const db = prisma as any
  await db.session.update({ where: { id: sessionId }, data: { revokedAt: new Date() } })
}

export async function revokeAll(browserId: string) {
  const db = prisma as any
  await db.session.updateMany({ where: { browserId, revokedAt: null }, data: { revokedAt: new Date() } })
}

export async function getTenantFromRequest(request: Request) {
  try {
    const session = await getSessionFromCookie()
    if (!session) return null

    await touchSession(session.id)

    if (session.scope === 'PLATFORM') {
      // Para usuarios de plataforma, buscar el tenant del owner
      const user = await prisma.user.findUnique({
        where: { id: session.userId! },
        select: { id: true }
      })

      if (!user) return null

      const tenant = await prisma.tenant.findFirst({
        where: { ownerUserId: user.id },
        select: { id: true, name: true }
      })

      return tenant
    }

    if (session.scope === 'TENANT') {
      // Para usuarios de tenant, obtener el tenant directamente
      const tenantUser = await prisma.tenantUser.findUnique({
        where: { id: session.tenantUserId! },
        select: { tenantId: true }
      })

      if (!tenantUser) return null

      const tenant = await prisma.tenant.findUnique({
        where: { id: tenantUser.tenantId },
        select: { id: true, name: true }
      })

      return tenant
    }

    return null
  } catch (error) {
    console.error('Error getting tenant from request:', error)
    return null
  }
}

export async function getSessionFromRequest(request: Request) {
  try {
    // Obtener el token de la cookie
    const sessionToken = await getSessionCookie()

    if (!sessionToken || typeof sessionToken !== 'string') {
      return null
    }

    const parts = splitSessionToken(sessionToken)

    if (!parts || !parts.id || !parts.secret) {
      return null
    }

    const secretHash = hashSecret(parts.secret)

    const session = await prisma.session.findUnique({
      where: { id: parts.id },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            displayName: true,
            isSuperAdmin: true,
            status: true,
          }
        },
        tenantUser: {
          select: {
            id: true,
            email: true,
            displayName: true,
            tenantId: true,
            status: true,
          }
        }
      }
    })

    if (!session || session.secretHash !== secretHash || session.revokedAt) {
      return null
    }

    // Actualizar lastUsedAt
    await prisma.session.update({
      where: { id: parts.id },
      data: { lastUsedAt: new Date() }
    })

    return session
  } catch (error) {
    console.error('Error getting session from request:', error)
    return null
  }
}

/**
 * Obtiene los permisos del usuario desde el request
 * Los usuarios PLATFORM (superadmins) tienen todos los permisos automáticamente
 * Los usuarios TENANT obtienen sus permisos de sus roles
 */
export async function getUserPermissionsFromRequest(request: Request): Promise<string[]> {
  try {
    const session = await getSessionFromRequest(request)
    if (!session) {
      return []
    }

    // Usuarios PLATFORM tienen todos los permisos
    if (session.scope === 'PLATFORM') {
      const { PERMISSIONS_CONFIG } = await import('@/lib/permissions/permissions-config')
      return PERMISSIONS_CONFIG.map(p => p.code)
    }

    // Usuarios TENANT obtienen permisos de sus roles
    if (session.scope === 'TENANT' && session.tenantUserId) {
      const userRoles = await prisma.tenantUserRole.findMany({
        where: { tenantUserId: session.tenantUserId },
        include: {
          tenantRole: {
            select: {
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

      return Array.from(permissionsSet)
    }

    return []
  } catch (error) {
    console.error('Error getting user permissions from request:', error)
    return []
  }
}

/**
 * Verifica si el usuario tiene un permiso específico
 * Retorna true si tiene el permiso, false en caso contrario
 */
export async function hasPermission(request: Request, permissionCode: string): Promise<boolean> {
  const permissions = await getUserPermissionsFromRequest(request)
  return permissions.includes(permissionCode)
}

/**
 * Requiere que el usuario tenga un permiso específico
 * Si no lo tiene, retorna una respuesta NextResponse con error 403
 * Si lo tiene, retorna null (indicando que puede continuar)
 */
export async function requirePermission(
  request: Request,
  permissionCode: string
): Promise<{ error: string; status: number } | null> {
  const hasPerm = await hasPermission(request, permissionCode)
  
  if (!hasPerm) {
    return {
      error: 'No tienes permiso para realizar esta acción',
      status: 403
    }
  }

  return null
}

