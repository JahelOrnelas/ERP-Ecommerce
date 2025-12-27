import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getLimitsByCategory } from '@/lib/plan-limits/plan-limits-config'

// GET /api/plans/active - Listar planes activos con sus límites
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const billingCycle = searchParams.get('billingCycle')

    const where: any = {
      isActive: true,
      stripePriceId: {
        not: null,
      },
    }

    if (billingCycle && (billingCycle === 'MONTHLY' || billingCycle === 'ANNUAL')) {
      where.billingCycle = billingCycle
    }

    const plans = await prisma.plan.findMany({
      where,
      include: {
        limitValues: {
          include: {
            limit: true,
          },
        },
      },
      orderBy: {
        displayOrder: 'asc',
      },
    })

    // Formatear los planes para el frontend
    const formattedPlans = plans.map((plan) => {
      // Agrupar límites por categoría
      const limitsByCategory = plan.limitValues.reduce((acc: any, limitValue) => {
        const category = limitValue.limit.category
        if (!acc[category]) {
          acc[category] = []
        }
        acc[category].push({
          code: limitValue.limit.code,
          name: limitValue.limit.name,
          description: limitValue.limit.description,
          type: limitValue.limit.type,
          value: limitValue.value,
          metadata: limitValue.limit.metadata,
        })
        return acc
      }, {})

      return {
        id: plan.id,
        code: plan.code,
        name: plan.name,
        tag: plan.tag,
        description: plan.description,
        price: parseFloat(plan.price.toString()),
        billingCycle: plan.billingCycle,
        features: plan.features,
        benefits: plan.benefits,
        stripePriceId: plan.stripePriceId,
        stripeProductId: plan.stripeProductId,
        displayOrder: plan.displayOrder,
        limits: limitsByCategory,
      }
    })

    return NextResponse.json({ plans: formattedPlans })
  } catch (error) {
    console.error('Error al obtener planes activos:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

