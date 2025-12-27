import { NextRequest, NextResponse } from 'next/server'
import { getSessionFromRequest } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'
import { setDefaultPaymentMethod, getPaymentMethod } from '@/lib/stripe/payment-methods'

// POST /api/stripe/payment-methods/[id]/set-default - Establecer método de pago como predeterminado
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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
      select: { id: true, stripeCustomerId: true },
    })

    if (!user) {
      return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 })
    }

    if (!user.stripeCustomerId) {
      return NextResponse.json(
        { error: 'El usuario no tiene un cliente de Stripe asociado' },
        { status: 400 }
      )
    }

    const { id } = await params

    // Verificar que el método de pago pertenece al cliente
    const paymentMethod = await getPaymentMethod(id)
    if (paymentMethod.customer !== user.stripeCustomerId) {
      return NextResponse.json(
        { error: 'El método de pago no pertenece al usuario' },
        { status: 403 }
      )
    }

    // Establecer como predeterminado
    await setDefaultPaymentMethod(user.stripeCustomerId, id)

    return NextResponse.json({
      message: 'Método de pago establecido como predeterminado exitosamente',
    })
  } catch (error) {
    console.error('Error al establecer método de pago predeterminado:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

