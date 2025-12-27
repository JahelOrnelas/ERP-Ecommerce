import { NextRequest, NextResponse } from 'next/server'
import { getTenantFromRequest } from '@/lib/auth/session'
import { getStampAvailability } from '@/lib/billing/stamp-limits'

/**
 * GET /api/billing/stamps/balance
 * Obtener el balance actual de timbres del tenant
 */
export async function GET(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request)

    if (!tenant) {
      return NextResponse.json(
        { error: 'No autorizado' },
        { status: 401 }
      )
    }

    const availability = await getStampAvailability(tenant.id)

    return NextResponse.json({
      ...availability,
      breakdown: {
        fromPlan: availability.fromPlan,
        fromPurchased: availability.fromPurchased,
        total: availability.total
      }
    })
  } catch (error) {
    console.error('Error fetching stamp balance:', error)
    return NextResponse.json(
      { error: 'Error al obtener el balance de timbres' },
      { status: 500 }
    )
  }
}
