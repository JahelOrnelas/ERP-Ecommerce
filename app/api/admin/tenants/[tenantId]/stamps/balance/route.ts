import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSessionFromRequest } from '@/lib/auth/session'
import { getStampAvailability } from '@/lib/billing/stamp-limits'

/**
 * GET /api/admin/tenants/[tenantId]/stamps/balance
 * Obtener el balance de timbres de un tenant (solo admins de plataforma)
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    const session = await getSessionFromRequest(request)
    if (!session) {
      console.error('[STAMP_BALANCE] No session found')
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    // Validar que el usuario sea admin de plataforma
    if (session.scope !== 'PLATFORM') {
      console.error('[STAMP_BALANCE] Session scope is not PLATFORM:', session.scope)
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }

    if (!session.user) {
      console.error('[STAMP_BALANCE] Session user is null or undefined')
      return NextResponse.json({ error: 'No autorizado - Usuario no encontrado' }, { status: 403 })
    }

    if (!session.user.isSuperAdmin) {
      console.error('[STAMP_BALANCE] User is not super admin:', { userId: session.user.id, isSuperAdmin: session.user.isSuperAdmin })
      return NextResponse.json({ error: 'No autorizado - Se requieren permisos de super administrador' }, { status: 403 })
    }

    const { tenantId } = await params

    // Verificar que el tenant existe
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, name: true }
    })

    if (!tenant) {
      console.error('[STAMP_BALANCE] Tenant not found:', tenantId)
      return NextResponse.json(
        { error: 'Tenant no encontrado' },
        { status: 404 }
      )
    }

    const availability = await getStampAvailability(tenantId)

    return NextResponse.json({
      ...availability,
      breakdown: {
        fromPlan: availability.fromPlan,
        fromPurchased: availability.fromPurchased,
        total: availability.total
      }
    })
  } catch (error) {
    console.error('[STAMP_BALANCE] Error fetching stamp balance:', error)
    return NextResponse.json(
      { error: 'Error al obtener el balance de timbres', details: error instanceof Error ? error.message : 'Error desconocido' },
      { status: 500 }
    )
  }
}
