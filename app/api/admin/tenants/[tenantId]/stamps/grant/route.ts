import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSessionFromRequest } from '@/lib/auth/session'

/**
 * POST /api/admin/tenants/[tenantId]/stamps/grant
 * Otorgar timbres manualmente a un tenant (solo admins de plataforma)
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    const session = await getSessionFromRequest(request)
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    // Validar que el usuario sea admin de plataforma
    if (session.scope !== 'PLATFORM' || !session.user?.isSuperAdmin) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }

    const { tenantId } = await params
    const body = await request.json()
    const { quantity } = body

    // Validaciones
    if (!quantity || typeof quantity !== 'number' || quantity <= 0) {
      return NextResponse.json(
        { error: 'La cantidad de timbres debe ser un número mayor a 0' },
        { status: 400 }
      )
    }

    if (quantity > 100000) {
      return NextResponse.json(
        { error: 'La cantidad de timbres no puede ser mayor a 100,000' },
        { status: 400 }
      )
    }

    // Verificar que el tenant existe
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, name: true }
    })

    if (!tenant) {
      return NextResponse.json(
        { error: 'Tenant no encontrado' },
        { status: 404 }
      )
    }

    // Crear el crédito de timbres manual
    const credit = await prisma.stampCredit.create({
      data: {
        tenantId,
        packageId: null, // No viene de un paquete comprado
        quantity: Math.floor(quantity), // Asegurar que sea entero
        used: 0,
        status: 'ACTIVE',
        stripePaymentId: null, // No viene de un pago
        purchasedAt: new Date()
      }
    })

    return NextResponse.json({
      success: true,
      credit: {
        id: credit.id,
        quantity: credit.quantity,
        used: credit.used,
        status: credit.status,
        purchasedAt: credit.purchasedAt
      },
      message: `Se otorgaron ${quantity} timbres manualmente a ${tenant.name}`
    })
  } catch (error) {
    console.error('Error al otorgar timbres manualmente:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}
