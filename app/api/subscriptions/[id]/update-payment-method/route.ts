import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSessionFromRequest } from '@/lib/auth/session'
import { updateSubscriptionPaymentMethod } from '@/lib/stripe/subscriptions'
import { z } from 'zod'

const updatePaymentMethodSchema = z.object({
  paymentMethodId: z.string(),
})

// POST /api/subscriptions/[id]/update-payment-method - Cambiar método de pago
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

    const { id } = await params
    const body = await request.json()
    const { paymentMethodId } = updatePaymentMethodSchema.parse(body)

    // Obtener la suscripción
    const subscription = await prisma.subscription.findUnique({
      where: { id },
      include: {
        tenant: {
          select: {
            ownerUserId: true,
          },
        },
      },
    })

    if (!subscription) {
      return NextResponse.json(
        { error: 'Suscripción no encontrada' },
        { status: 404 }
      )
    }

    // Verificar que la suscripción pertenece al usuario
    if (subscription.tenant.ownerUserId !== session.user.id) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }

    if (!subscription.stripeSubscriptionId) {
      return NextResponse.json(
        { error: 'La suscripción no tiene un ID de Stripe asociado' },
        { status: 400 }
      )
    }

    // Obtener usuario completo desde BD para acceder a stripeCustomerId
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, stripeCustomerId: true },
    })

    if (!user || !user.stripeCustomerId) {
      return NextResponse.json(
        { error: 'El usuario no tiene un cliente de Stripe asociado' },
        { status: 400 }
      )
    }

    // Actualizar método de pago en Stripe
    await updateSubscriptionPaymentMethod(
      subscription.stripeSubscriptionId,
      paymentMethodId
    )

    return NextResponse.json({
      message: 'Método de pago actualizado exitosamente',
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Datos inválidos', details: error.errors },
        { status: 400 }
      )
    }

    console.error('Error al actualizar método de pago:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

