import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { hasOnlinePaymentsEnabled } from '@/lib/stripe/connect'

/**
 * GET /api/shop/[subdomain]/payment-status
 * Verifica si un catálogo tiene pagos online habilitados
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ subdomain: string }> }
) {
  try {
    const { subdomain } = await params

    if (!subdomain) {
      return NextResponse.json(
        { error: 'Subdomain es requerido' },
        { status: 400 }
      )
    }

    // Obtener el catálogo por subdomain
    const catalog = await prisma.onlineCatalog.findUnique({
      where: { subdomain },
      select: {
        tenantId: true,
        isActive: true,
      },
    })

    if (!catalog) {
      return NextResponse.json(
        { error: 'Catálogo no encontrado' },
        { status: 404 }
      )
    }

    if (!catalog.isActive) {
      return NextResponse.json({
        enabled: false,
        reason: 'catalog_inactive',
      })
    }

    // Verificar si tiene cuenta Connect activa
    const hasPayments = await hasOnlinePaymentsEnabled(catalog.tenantId)

    return NextResponse.json({
      enabled: hasPayments,
    })
  } catch (error) {
    console.error('Error verificando estado de pagos:', error)
    return NextResponse.json(
      { error: 'Error al verificar el estado de pagos' },
      { status: 500 }
    )
  }
}

