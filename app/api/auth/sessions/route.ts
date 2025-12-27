import { NextResponse } from 'next/server'
import { getDeviceCookie, getSessionCookie } from '@/lib/auth/cookies'
import { splitSessionToken } from '@/lib/auth/session'

const FIFTEEN_DAYS_MS = 15 * 24 * 60 * 60 * 1000
const ONE_HOUR_MS = 60 * 60 * 1000 // 1 hora en milisegundos

export async function GET() {
  try {
    const browserId = await getDeviceCookie()
    if (!browserId) return NextResponse.json([])

    const currentSessionToken = await getSessionCookie()
    const currentId = currentSessionToken ? splitSessionToken(currentSessionToken)?.id : null

    // Intentar obtener sesiones de la base de datos
    try {
      const { prisma } = await import('@/lib/prisma')

      const sessions = await prisma.session.findMany({
        where: { 
          browserId, 
          revokedAt: null,
          isPersistent: true // Solo sesiones persistentes (creadas con "Recordarme")
        },
        orderBy: { lastUsedAt: 'desc' },
        select: {
          id: true,
          scope: true,
          userId: true,
          tenantUserId: true,
          createdAt: true,
          lastUsedAt: true,
          isPersistent: true,
          revokedAt: true,
        },
      })

      const enriched = await Promise.all(
        sessions.map(async (s: any) => {
          try {
            // Verificar si la sesión está expirada
            const timeSinceLastUse = new Date().getTime() - s.lastUsedAt.getTime()
            const isExpired = s.revokedAt || 
              (s.isPersistent 
                ? timeSinceLastUse > FIFTEEN_DAYS_MS 
                : timeSinceLastUse > ONE_HOUR_MS)
            
            if (s.scope === 'PLATFORM') {
              const u = await prisma.user.findUnique({
                where: { id: s.userId! },
                select: { email: true, displayName: true }
              })
              return {
                id: s.id,
                scope: s.scope,
                email: u?.email,
                name: u?.displayName,
                createdAt: s.createdAt,
                lastUsedAt: s.lastUsedAt,
                current: s.id === currentId,
                isPersistent: s.isPersistent,
                isExpired: isExpired,
              }
            }
            const tu = await prisma.tenantUser.findUnique({
              where: { id: s.tenantUserId! },
              select: { email: true, displayName: true }
            })
            return {
              id: s.id,
              scope: s.scope,
              email: tu?.email,
              name: tu?.displayName,
              createdAt: s.createdAt,
              lastUsedAt: s.lastUsedAt,
              current: s.id === currentId,
              isPersistent: s.isPersistent,
              isExpired: isExpired,
            }
          } catch (error) {
            console.error('Error enriching session:', error)
            return {
              id: s.id,
              scope: s.scope,
              email: 'Error',
              name: 'Error',
              createdAt: s.createdAt,
              lastUsedAt: s.lastUsedAt,
              current: s.id === currentId,
              isPersistent: false,
              isExpired: true,
            }
          }
        })
      )

      return NextResponse.json(enriched)
    } catch (dbError) {
      console.log('Base de datos no disponible, usando localStorage como respaldo')

      // Si no hay base de datos, devolver array vacío
      // Las sesiones se manejarán desde el frontend con localStorage
      return NextResponse.json([])
    }
  } catch (error) {
    console.error('Error in sessions endpoint:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}


