import { NextRequest, NextResponse } from 'next/server'
import { getTenantFromRequest } from '@/lib/auth/session'
import { getStampConsumptionHistory } from '@/lib/billing/stamp-limits'

/**
 * GET /api/billing/stamps/consumption
 * Obtener historial de consumo de timbres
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
    const month = searchParams.get('month') ? parseInt(searchParams.get('month')!, 10) : undefined
    const year = searchParams.get('year') ? parseInt(searchParams.get('year')!, 10) : undefined
    const limit = parseInt(searchParams.get('limit') || '50', 10)
    const offset = parseInt(searchParams.get('offset') || '0', 10)

    const { consumptions, total } = await getStampConsumptionHistory(tenant.id, {
      month,
      year,
      limit,
      offset
    })

    // Formatear la respuesta
    const formattedConsumptions = consumptions.map(consumption => ({
      id: consumption.id,
      consumedAt: consumption.consumedAt,
      source: consumption.source,
      periodMonth: consumption.periodMonth,
      periodYear: consumption.periodYear,
      invoice: consumption.invoice ? {
        id: consumption.invoice.id,
        uuid: consumption.invoice.uuid,
        serie: consumption.invoice.serie,
        folio: consumption.invoice.folio,
        total: consumption.invoice.total,
        nombreReceptor: consumption.invoice.nombreReceptor,
        createdAt: consumption.invoice.createdAt
      } : null,
      credit: consumption.credit?.package ? {
        name: consumption.credit.package.name
      } : null
    }))

    return NextResponse.json({
      consumptions: formattedConsumptions,
      pagination: {
        total,
        limit,
        offset,
        hasMore: offset + limit < total
      }
    })
  } catch (error) {
    console.error('Error fetching stamp consumption:', error)
    return NextResponse.json(
      { error: 'Error al obtener el historial de consumo' },
      { status: 500 }
    )
  }
}
