import { NextRequest, NextResponse } from 'next/server'
import { getSessionFromRequest } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'
import { createSetupIntent, listPaymentMethods } from '@/lib/stripe/payment-methods'
import { getOrCreateStripeCustomer } from '@/lib/stripe/customers'

// GET /api/stripe/payment-methods - Listar métodos de pago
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
      return NextResponse.json({ paymentMethods: [] })
    }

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
    console.error('Error al listar métodos de pago:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

// POST /api/stripe/payment-methods - Crear SetupIntent para agregar método de pago
export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request)
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    if (session.scope !== 'PLATFORM' || !session.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }

    const user = session.user

    // Crear o obtener cliente de Stripe
    const customerId = await getOrCreateStripeCustomer(
      user.id,
      user.email,
      user.displayName
    )

    // Crear SetupIntent
    const setupIntent = await createSetupIntent(customerId)

    return NextResponse.json({
      clientSecret: setupIntent.client_secret,
      setupIntentId: setupIntent.id,
    })
  } catch (error) {
    console.error('Error al crear SetupIntent:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

