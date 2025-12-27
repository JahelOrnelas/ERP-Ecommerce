import { NextRequest, NextResponse } from 'next/server'
import { getTenantFromRequest } from '@/lib/auth/session'
import { getStampCreditsHistory } from '@/lib/billing/stamp-limits'

/**
 * GET /api/billing/stamps/credits
 * Obtener historial de paquetes de timbres comprados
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

    const { searchParams } = new URL(request.url)
    const limit = parseInt(searchParams.get('limit') || '50', 10)
    const offset = parseInt(searchParams.get('offset') || '0', 10)

    const { credits, total } = await getStampCreditsHistory(tenant.id, {
      limit,
      offset
    })

    // Formatear la respuesta
    const formattedCredits = credits.map(credit => ({
      id: credit.id,
      quantity: credit.quantity,
      used: credit.used,
      remaining: credit.quantity - credit.used,
      status: credit.status,
      purchasedAt: credit.purchasedAt,
      package: credit.package ? {
        name: credit.package.name,
        quantity: credit.package.quantity,
        price: credit.package.price
      } : null
    }))

    return NextResponse.json({
      credits: formattedCredits,
      pagination: {
        total,
        limit,
        offset,
        hasMore: offset + limit < total
      }
    })
  } catch (error) {
    console.error('Error fetching stamp credits:', error)
    return NextResponse.json(
      { error: 'Error al obtener el historial de paquetes' },
      { status: 500 }
    )
  }
}
