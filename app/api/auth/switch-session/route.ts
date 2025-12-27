import { NextRequest, NextResponse } from 'next/server'
import { getDeviceCookie } from '@/lib/auth/cookies'
import { rotateSessionSecret } from '@/lib/auth/session'

export async function POST(req: NextRequest) {
  try {
    const { targetSessionId } = await req.json()
    const browserId = await getDeviceCookie()

    if (!browserId) {
      return new NextResponse('No device', { status: 400 })
    }

    // Intentar usar base de datos si está disponible
    try {
      const { prisma } = await import('@/lib/prisma')

      const target = await prisma.session.findUnique({
        where: { id: targetSessionId }
      })

      if (!target || target.revokedAt || target.browserId !== browserId) {
        return new NextResponse('Forbidden', { status: 403 })
      }

      await rotateSessionSecret(targetSessionId)
      return NextResponse.json({ ok: true })
    } catch (dbError) {
      console.log('Base de datos no disponible para switch-session')

      // Fallback: solo devolver éxito (para sesiones en localStorage)
      return NextResponse.json({ ok: true })
    }
  } catch (error) {
    console.error('Error en switch-session:', error)
    return new NextResponse('Internal Server Error', { status: 500 })
  }
}


