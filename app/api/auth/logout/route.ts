import { NextRequest, NextResponse } from 'next/server'
import { getDeviceCookie, getSessionCookie, clearSessionCookie } from '@/lib/auth/cookies'
import { splitSessionToken } from '@/lib/auth/session'

export async function POST(req: NextRequest) {
  try {
    const browserId = await getDeviceCookie()
    const body = await req.json().catch(() => ({}))
    const { all, sessionId } = body || {}

    // Intentar usar base de datos si está disponible
    try {
      const { prisma } = await import('@/lib/prisma')

      if (all && browserId) {
        await prisma.session.updateMany({
          where: { browserId, revokedAt: null },
          data: { revokedAt: new Date() }
        })
        await clearSessionCookie()
        return NextResponse.json({ ok: true })
      }

      const currentSessionToken = await getSessionCookie()
      const current = splitSessionToken(currentSessionToken)?.id
      const id = sessionId ?? current
      if (!id) return NextResponse.json({ ok: true })

      const s = await prisma.session.findUnique({ where: { id } })
      if (s && (!browserId || s.browserId === browserId)) {
        await prisma.session.update({
          where: { id },
          data: { revokedAt: new Date() }
        })
      }
      if (!sessionId) await clearSessionCookie()
      return NextResponse.json({ ok: true })
    } catch (dbError) {
      console.log('Base de datos no disponible, usando logout básico')

      // Fallback: solo limpiar cookies
      await clearSessionCookie()
      return NextResponse.json({ ok: true })
    }
  } catch (error) {
    console.error('Error en logout:', error)

    // Fallback: limpiar cookies y devolver éxito
    try {
      await clearSessionCookie()
    } catch (cookieError) {
      console.error('Error limpiando cookies:', cookieError)
    }

    return NextResponse.json({ ok: true })
  }
}


