import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSessionCookie } from '@/lib/auth/cookies'
import { splitSessionToken } from '@/lib/auth/session'
import { hashSecretEdge } from '@/lib/auth/session-edge'

/**
 * Endpoint para verificar sesión y obtener información del usuario
 * Compatible para usar desde middleware o cliente
 * Usa Node.js runtime para acceder a Prisma
 */
export const runtime = 'nodejs'

export async function GET(request: NextRequest) {
  try {
    const sessionToken = await getSessionCookie()

    if (!sessionToken || typeof sessionToken !== 'string') {
      return NextResponse.json({ valid: false }, { status: 401 })
    }

    const parts = splitSessionToken(sessionToken)

    if (!parts || !parts.id || !parts.secret) {
      return NextResponse.json({ valid: false }, { status: 401 })
    }

    // Hashear el secret usando Web Crypto API
    const secretHash = await hashSecretEdge(parts.secret)

    // Buscar la sesión en la base de datos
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
      return NextResponse.json({ valid: false }, { status: 401 })
    }

    // Obtener el estatus del tenant si es una sesión de tenant
    let tenantStatus: string | null = null
    if (session.scope === 'TENANT' && session.tenantUser?.tenantId) {
      const tenant = await prisma.tenant.findUnique({
        where: { id: session.tenantUser.tenantId },
        select: { status: true }
      })
      tenantStatus = tenant?.status || null
    }

    // Actualizar lastUsedAt
    await prisma.session.update({
      where: { id: parts.id },
      data: { lastUsedAt: new Date() }
    })

    return NextResponse.json({
      valid: true,
      scope: session.scope,
      user: session.user,
      tenantUser: session.tenantUser,
      isSuperAdmin: session.user?.isSuperAdmin || false,
      tenantStatus: tenantStatus,
    })
  } catch (error) {
    console.error('Error verificando sesión:', error)
    return NextResponse.json({ valid: false, error: 'Error interno' }, { status: 500 })
  }
}

