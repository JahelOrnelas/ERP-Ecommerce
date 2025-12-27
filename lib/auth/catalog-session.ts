import crypto from 'crypto'
import { prisma } from '../prisma'
import { AuthScope } from '@prisma/client'
import { composeSessionToken, splitSessionToken } from './session'

const FIFTEEN_DAYS_MS = 15 * 24 * 60 * 60 * 1000
const ONE_HOUR_MS = 60 * 60 * 1000

function generateIdAndSecret() {
  const id = crypto.randomUUID()
  const secret = crypto.randomBytes(32).toString('base64url')
  return { id, secret }
}

function hashSecret(secret: string) {
  return crypto.createHash('sha256').update(secret).digest('hex')
}

/**
 * Crea una sesión para un cliente del catálogo online
 */
export async function createCatalogSession(params: {
  customerAuthId: string
  browserId?: string
  userAgent?: string
  ip?: string
  label?: string
  isPersistent?: boolean
}) {
  const db = prisma as any

  // Generar browserId si no existe
  const browserId = params.browserId ?? crypto.randomUUID()

  const { id, secret } = generateIdAndSecret()
  const secretHash = hashSecret(secret)

  const data: any = {
    id,
    scope: 'CATALOG' as AuthScope,
    browserId,
    secretHash,
    customerAuthId: params.customerAuthId,
    userAgent: params.userAgent,
    ip: params.ip,
    label: params.label,
    isPersistent: params.isPersistent ?? false,
  }

  await db.session.create({ data })
  const token = composeSessionToken(id, secret)

  return { id, browserId, token }
}

/**
 * Obtiene una sesión de catálogo desde la cookie
 */
export async function getCatalogSessionFromCookie(
  token: string | undefined,
  options?: { now?: Date }
) {
  if (!token) return null

  const parts = splitSessionToken(token)
  if (!parts) return null

  const db = prisma as any
  const session = await db.session.findUnique({
    where: { id: parts.id },
    include: {
      customerAuth: {
        include: {
          customer: {
            include: {
              tenant: {
                select: {
                  id: true,
                  name: true,
                }
              }
            }
          }
        }
      }
    }
  })

  if (!session || session.revokedAt || session.scope !== 'CATALOG') return null

  const now = options?.now ?? new Date()
  const timeSinceLastUse = now.getTime() - session.lastUsedAt.getTime()

  // Sesiones no persistentes expiran después de 1 hora
  if (!session.isPersistent && timeSinceLastUse > ONE_HOUR_MS) {
    await db.session.update({ where: { id: session.id }, data: { revokedAt: now } })
    return null
  }

  // Sesiones persistentes expiran después de 15 días
  if (session.isPersistent && timeSinceLastUse > FIFTEEN_DAYS_MS) {
    await db.session.update({ where: { id: session.id }, data: { revokedAt: now } })
    return null
  }

  const expected = session.secretHash
  const provided = hashSecret(parts.secret)
  if (expected !== provided) return null

  return session
}

/**
 * Actualiza el lastUsedAt de una sesión
 */
export async function touchCatalogSession(sessionId: string) {
  const db = prisma as any
  await db.session.update({
    where: { id: sessionId },
    data: { lastUsedAt: new Date() }
  })
}

/**
 * Revoca una sesión de catálogo
 */
export async function revokeCatalogSession(sessionId: string) {
  const db = prisma as any
  await db.session.update({
    where: { id: sessionId },
    data: { revokedAt: new Date() }
  })
}

/**
 * Obtiene el Customer desde un request con sesión de catálogo
 */
export async function getCustomerFromRequest(request: Request) {
  try {
    // Obtener cookie de sesión de catálogo
    const cookieHeader = request.headers.get('cookie')
    if (!cookieHeader) return null

    const cookies = Object.fromEntries(
      cookieHeader.split('; ').map(c => {
        const [key, ...v] = c.split('=')
        return [key, v.join('=')]
      })
    )

    const token = cookies['catalog_session']
    if (!token) return null

    const session = await getCatalogSessionFromCookie(token)
    if (!session || !session.customerAuth) return null

    // Actualizar lastUsedAt
    await touchCatalogSession(session.id)

    return session.customerAuth.customer
  } catch (error) {
    console.error('Error getting customer from request:', error)
    return null
  }
}

/**
 * Middleware que requiere autenticación de catálogo
 */
export async function requireCatalogAuth(request: Request) {
  const customer = await getCustomerFromRequest(request)

  if (!customer) {
    return {
      error: 'No autenticado',
      status: 401
    }
  }

  return { customer }
}
