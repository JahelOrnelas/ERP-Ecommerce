import { NextRequest, NextResponse } from 'next/server'
import { getSessionFromRequest } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'
import { getStripeCustomer } from '@/lib/stripe/customers'
import { listPaymentMethods } from '@/lib/stripe/payment-methods'

// GET /api/stripe/customers/me - Obtener información del cliente Stripe
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request)
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    if (session.scope !== 'PLATFORM' || !session.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }

    // Obtener usuario completo desde BD para acceder a stripeCustomerId
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, email: true, displayName: true, stripeCustomerId: true },
    })

    if (!user) {
      return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 })
    }

    if (!user.stripeCustomerId) {
      return NextResponse.json(
        {
          customer: null,
          paymentMethods: [],
          message: 'El usuario no tiene un cliente de Stripe asociado',
        },
        { status: 200 }
      )
    }

    // Obtener información del cliente de Stripe
    const customer = await getStripeCustomer(user.stripeCustomerId!)

    // Obtener métodos de pago
    const paymentMethods = await listPaymentMethods(user.stripeCustomerId!)

    return NextResponse.json({
      customer: {
        id: customer.id,
        email: 'email' in customer ? customer.email : null,
        name: 'name' in customer ? customer.name : null,
        created: 'created' in customer ? customer.created : null,
      },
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
    console.error('Error al obtener cliente Stripe:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

