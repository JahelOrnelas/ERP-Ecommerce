import { NextRequest, NextResponse } from 'next/server'
import { getCatalogSessionCookie, clearCatalogSessionCookie } from '@/lib/auth/cookies'
import { revokeCatalogSession } from '@/lib/auth/catalog-session'
import { splitSessionToken } from '@/lib/auth/session'

export async function POST(request: NextRequest) {
  try {
    const token = await getCatalogSessionCookie()

    if (token) {
      const parts = splitSessionToken(token)
      if (parts) {
        await revokeCatalogSession(parts.id)
      }
    }

    await clearCatalogSessionCookie()

    return NextResponse.json({
      ok: true,
      message: 'Sesión cerrada exitosamente'
    })
  } catch (error) {
    console.error('Error en logout:', error)
    return NextResponse.json(
      { ok: false, error: 'Error al cerrar sesión' },
      { status: 500 }
    )
  }
}
