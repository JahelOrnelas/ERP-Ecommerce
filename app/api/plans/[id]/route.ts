import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSessionFromRequest } from '@/lib/auth/session'
import { stripe } from '@/lib/stripe/client'
import { z } from 'zod'

const updatePlanSchema = z.object({
  name: z.string().min(1).optional(),
  features: z.record(z.any()).optional(),
  price: z.number().positive().optional(),
})

// GET /api/plans/[id] - Obtener detalles de un plan
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    const plan = await prisma.plan.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            subscriptions: {
              where: {
                status: 'ACTIVE',
              },
            },
          },
        },
      },
    })

    if (!plan) {
      return NextResponse.json({ error: 'Plan no encontrado' }, { status: 404 })
    }

    return NextResponse.json({ plan })
  } catch (error) {
    console.error('Error al obtener plan:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

// PUT /api/plans/[id] - Actualizar plan (superadmin only)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request)
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    if (session.scope !== 'PLATFORM' || !session.user?.isSuperAdmin) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }

    const { id } = await params
    const body = await request.json()
    const validatedData = updatePlanSchema.parse(body)

    const existingPlan = await prisma.plan.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            subscriptions: {
              where: {
                status: 'ACTIVE',
              },
            },
          },
        },
      },
    })

    if (!existingPlan) {
      return NextResponse.json({ error: 'Plan no encontrado' }, { status: 404 })
    }

    // Verificar si tiene suscripciones activas
    if (existingPlan._count.subscriptions > 0) {
      return NextResponse.json(
        {
          error: 'No se puede modificar un plan con suscripciones activas',
          activeSubscriptions: existingPlan._count.subscriptions,
        },
        { status: 400 }
      )
    }

    const updateData: any = {}
    const stripeUpdates: any = {}

    if (validatedData.name) {
      updateData.name = validatedData.name
      stripeUpdates.name = validatedData.name
    }

    if (validatedData.features) {
      updateData.features = validatedData.features
    }

    // Si se actualiza el precio, crear un nuevo precio en Stripe
    if (validatedData.price && validatedData.price !== Number(existingPlan.price)) {
      if (!existingPlan.stripeProductId) {
        return NextResponse.json(
          { error: 'El plan no tiene un producto de Stripe asociado' },
          { status: 400 }
        )
      }

      // Crear nuevo precio
      const newPrice = await stripe.prices.create({
        product: existingPlan.stripeProductId,
        unit_amount: Math.round(validatedData.price * 100),
        currency: 'mxn',
        recurring: {
          interval: existingPlan.billingCycle === 'MONTHLY' ? 'month' : 'year',
        },
      })

      updateData.price = validatedData.price
      updateData.stripePriceId = newPrice.id
    }

    // Actualizar producto en Stripe si hay cambios
    if (existingPlan.stripeProductId && Object.keys(stripeUpdates).length > 0) {
      await stripe.products.update(existingPlan.stripeProductId, stripeUpdates)
    }

    // Actualizar plan en BD
    const updatedPlan = await prisma.plan.update({
      where: { id },
      data: updateData,
    })

    return NextResponse.json({
      plan: updatedPlan,
      message: 'Plan actualizado exitosamente',
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Datos inválidos', details: error.errors },
        { status: 400 }
      )
    }

    console.error('Error al actualizar plan:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

// DELETE /api/plans/[id] - Eliminar plan (superadmin only)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request)
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    if (session.scope !== 'PLATFORM' || !session.user?.isSuperAdmin) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }

    const { id } = await params

    const existingPlan = await prisma.plan.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            subscriptions: true,
          },
        },
      },
    })

    if (!existingPlan) {
      return NextResponse.json({ error: 'Plan no encontrado' }, { status: 404 })
    }

    // Verificar si tiene suscripciones
    if (existingPlan._count.subscriptions > 0) {
      return NextResponse.json(
        {
          error: 'No se puede eliminar un plan con suscripciones asociadas',
          subscriptions: existingPlan._count.subscriptions,
        },
        { status: 400 }
      )
    }

    // Archivar producto en Stripe (no eliminar para mantener historial)
    if (existingPlan.stripeProductId) {
      await stripe.products.update(existingPlan.stripeProductId, {
        active: false,
      })
    }

    // Eliminar plan de BD
    await prisma.plan.delete({
      where: { id },
    })

    return NextResponse.json({
      message: 'Plan eliminado exitosamente',
    })
  } catch (error) {
    console.error('Error al eliminar plan:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

