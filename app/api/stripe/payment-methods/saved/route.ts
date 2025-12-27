import { NextRequest, NextResponse } from 'next/server'
import { getSessionFromRequest } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'
import { listPaymentMethods } from '@/lib/stripe/payment-methods'

// GET /api/stripe/payment-methods/saved - Obtener métodos de pago guardados del usuario
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request)
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    // Obtener userId según el scope
    let userId: string | null = null

    if (session.scope === 'PLATFORM') {
      userId = session.user?.id || null
    } else if (session.scope === 'TENANT') {
      // Para usuarios TENANT, obtener el owner del tenant
      if (!session.tenantUser) {
        return NextResponse.json(
          { error: 'No se encontró el usuario tenant' },
          { status: 400 }
        )
      }

      const tenant = await prisma.tenant.findUnique({
        where: { id: session.tenantUser.tenantId },
        select: { ownerUserId: true },
      })

      if (!tenant || !tenant.ownerUserId) {
        return NextResponse.json(
          { error: 'No se encontró el propietario del tenant' },
          { status: 400 }
        )
      }

      userId = tenant.ownerUserId
    } else {
      return NextResponse.json(
        { error: 'Tipo de sesión no válido' },
        { status: 403 }
      )
    }

    if (!userId) {
      return NextResponse.json(
        { error: 'No se encontró el usuario' },
        { status: 400 }
      )
    }

    // Obtener usuario completo desde BD para acceder a stripeCustomerId
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, displayName: true, stripeCustomerId: true },
    })

    if (!user) {
      return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 })
    }

    if (!user.stripeCustomerId) {
      return NextResponse.json({ paymentMethods: [] })
    }

    // Obtener métodos de pago guardados
    const paymentMethods = await listPaymentMethods(user.stripeCustomerId)

    return NextResponse.json({
      paymentMethods: paymentMethods.data.map((pm) => ({
        id: pm.id,
        type: pm.type,
        card: pm.card
          ? {
              brand: pm.card.brand,
              last4: pm.card.last4,
              expMonth: pm.card.exp_month,
              expYear: pm.card.exp_year,
            }
          : null,
        created: pm.created,
      })),
    })
  } catch (error) {
    console.error('Error al listar métodos de pago guardados:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

