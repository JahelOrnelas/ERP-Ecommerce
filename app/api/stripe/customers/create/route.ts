import { NextRequest, NextResponse } from 'next/server'
import { getSessionFromRequest } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'
import { createStripeCustomer } from '@/lib/stripe/customers'

// POST /api/stripe/customers/create - Crear cliente Stripe
export async function POST(request: NextRequest) {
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

    // Verificar si ya tiene un customerId
    if (user.stripeCustomerId) {
      return NextResponse.json(
        {
          error: 'El usuario ya tiene un cliente de Stripe asociado',
          customerId: user.stripeCustomerId,
        },
        { status: 400 }
      )
    }

    // Crear cliente en Stripe
    const customerId = await createStripeCustomer({
      email: user.email,
      name: user.displayName,
      userId: user.id,
    })

    return NextResponse.json(
      {
        customerId,
        message: 'Cliente de Stripe creado exitosamente',
      },
      { status: 201 }
    )
  } catch (error) {
    console.error('Error al crear cliente Stripe:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

