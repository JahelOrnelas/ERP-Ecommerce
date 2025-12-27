import { NextRequest, NextResponse } from 'next/server'
import { getSessionFromRequest } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'
import { detachPaymentMethod, getPaymentMethod } from '@/lib/stripe/payment-methods'

// DELETE /api/stripe/payment-methods/[id] - Eliminar método de pago
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request)
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    // Obtener userId y stripeCustomerId según el scope
    let userId: string | null = null
    let stripeCustomerId: string | null = null

    if (session.scope === 'PLATFORM') {
      userId = session.user?.id || null
      if (!userId) {
        return NextResponse.json({ error: 'No se encontró el usuario' }, { status: 400 })
      }

      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, stripeCustomerId: true },
      })

      if (!user) {
        return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 })
      }

      stripeCustomerId = user.stripeCustomerId || null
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
        include: {
          owner: {
            select: { id: true, stripeCustomerId: true },
          },
          subscriptions: {
            where: { status: 'ACTIVE' },
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
        },
      })

      if (!tenant || !tenant.owner) {
        return NextResponse.json(
          { error: 'No se encontró el propietario del tenant' },
          { status: 400 }
        )
      }

      // Priorizar stripeCustomerId de la suscripción activa
      stripeCustomerId = tenant.subscriptions[0]?.stripeCustomerId || tenant.owner.stripeCustomerId || null
    } else {
      return NextResponse.json({ error: 'Tipo de sesión no válido' }, { status: 403 })
    }

    if (!stripeCustomerId) {
      return NextResponse.json(
        { error: 'El usuario no tiene un cliente de Stripe asociado' },
        { status: 400 }
      )
    }

    const { id } = await params

    // Verificar que el método de pago pertenece al cliente
    const paymentMethod = await getPaymentMethod(id)
    if (paymentMethod.customer !== stripeCustomerId) {
      return NextResponse.json(
        { error: 'El método de pago no pertenece al usuario' },
        { status: 403 }
      )
    }

    // Desvincular método de pago
    await detachPaymentMethod(id)

    return NextResponse.json({
      message: 'Método de pago eliminado exitosamente',
    })
  } catch (error) {
    console.error('Error al eliminar método de pago:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

