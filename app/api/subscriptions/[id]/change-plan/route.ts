import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSessionFromRequest } from '@/lib/auth/session'
import { changeSubscriptionPlan } from '@/lib/stripe/subscriptions'
import { z } from 'zod'

const changePlanSchema = z.object({
  planId: z.string().uuid(),
})

// POST /api/subscriptions/[id]/change-plan - Cambiar plan de suscripción
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request)
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const { planId } = changePlanSchema.parse(body)

    // Obtener el tenantId según el scope
    let tenantId: string | null = null
    let userId: string | null = null

    if (session.scope === 'PLATFORM') {
      userId = session.user?.id || null
      if (!userId) {
        return NextResponse.json(
          { error: 'No se encontró el usuario' },
          { status: 400 }
        )
      }

      const tenant = await prisma.tenant.findFirst({
        where: { ownerUserId: userId },
        select: { id: true },
      })

      tenantId = tenant?.id || null
    } else if (session.scope === 'TENANT') {
      if (!session.tenantUser) {
        return NextResponse.json(
          { error: 'No se encontró el usuario tenant' },
          { status: 400 }
        )
      }

      tenantId = session.tenantUser.tenantId

      const tenant = await prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { ownerUserId: true },
      })

      userId = tenant?.ownerUserId || null
    } else {
      return NextResponse.json(
        { error: 'Tipo de sesión no válido' },
        { status: 403 }
      )
    }

    if (!tenantId || !userId) {
      return NextResponse.json(
        { error: 'No se encontró el tenant o usuario' },
        { status: 400 }
      )
    }

    // Obtener la suscripción (puede ser ID de BD o stripeSubscriptionId)
    let subscription = await prisma.subscription.findUnique({
      where: { id },
      include: {
        tenant: {
          select: {
            id: true,
            ownerUserId: true,
          },
        },
      },
    })

    // Si no se encuentra por ID, intentar buscar por stripeSubscriptionId
    if (!subscription) {
      subscription = await prisma.subscription.findFirst({
        where: {
          stripeSubscriptionId: id,
        },
        include: {
          tenant: {
            select: {
              id: true,
              ownerUserId: true,
            },
          },
        },
      })
    }

    if (!subscription) {
      return NextResponse.json(
        { error: 'Suscripción no encontrada' },
        { status: 404 }
      )
    }

    // Verificar que la suscripción pertenece al tenant del usuario
    if (subscription.tenantId !== tenantId) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }

    if (!subscription.stripeSubscriptionId) {
      return NextResponse.json(
        { error: 'La suscripción no tiene un ID de Stripe asociado' },
        { status: 400 }
      )
    }

    // Obtener el nuevo plan
    const newPlan = await prisma.plan.findUnique({
      where: { id: planId },
    })

    if (!newPlan) {
      return NextResponse.json({ error: 'Plan no encontrado' }, { status: 404 })
    }

    if (!newPlan.stripePriceId) {
      return NextResponse.json(
        { error: 'El plan no tiene un precio de Stripe configurado' },
        { status: 400 }
      )
    }

    // Cambiar plan en Stripe
    // IMPORTANTE: changeSubscriptionPlan ACTUALIZA la suscripción existente,
    // NO crea una nueva. El usuario mantiene UNA SOLA suscripción activa.
    const stripeSubscription = await changeSubscriptionPlan(
      subscription.stripeSubscriptionId,
      newPlan.stripePriceId
    )

    // Verificar que la suscripción devuelta tiene el mismo ID (confirmación de que no se creó una nueva)
    if (stripeSubscription.id !== subscription.stripeSubscriptionId) {
      console.error('ERROR: La suscripción devuelta tiene un ID diferente. Esto no debería pasar.')
      throw new Error('Error al cambiar el plan: se detectó un ID de suscripción diferente')
    }

    // Actualizar en BD (actualizamos la misma suscripción, no creamos una nueva)
    const updatedSubscription = await prisma.subscription.update({
      where: { id: subscription.id }, // Usar el ID de BD de la suscripción existente
      data: {
        planId: newPlan.id,
        currentPeriodStart: new Date(stripeSubscription.current_period_start * 1000),
        currentPeriodEnd: new Date(stripeSubscription.current_period_end * 1000),
      },
      include: {
        plan: {
          select: {
            id: true,
            code: true,
            name: true,
            price: true,
            billingCycle: true,
            features: true,
          },
        },
      },
    })

    return NextResponse.json({
      subscription: updatedSubscription,
      message: 'Plan actualizado exitosamente',
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Datos inválidos', details: error.errors },
        { status: 400 }
      )
    }

    console.error('Error al cambiar plan:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

