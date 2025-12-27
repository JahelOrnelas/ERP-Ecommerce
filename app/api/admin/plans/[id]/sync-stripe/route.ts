import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { stripe } from '@/lib/stripe/client';

/**
 * POST /api/admin/plans/[id]/sync-stripe
 * Sincroniza un plan existente con Stripe creando el producto y precio
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Verificar que el plan existe
    const existingPlan = await prisma.plan.findUnique({
      where: { id },
      include: {
        limitValues: {
          include: {
            limit: true
          }
        },
        _count: {
          select: {
            subscriptions: true
          }
        }
      }
    });

    if (!existingPlan) {
      return NextResponse.json(
        {
          success: false,
          error: 'Plan no encontrado'
        },
        { status: 404 }
      );
    }

    // Validar que el plan no tenga ya un producto de Stripe
    if (existingPlan.stripeProductId) {
      return NextResponse.json(
        {
          success: false,
          error: 'Este plan ya está sincronizado con Stripe',
          details: {
            stripeProductId: existingPlan.stripeProductId,
            stripePriceId: existingPlan.stripePriceId
          }
        },
        { status: 400 }
      );
    }

    // Validar que el plan tenga precio y ciclo de facturación válidos
    if (!existingPlan.price || existingPlan.price <= 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'El plan debe tener un precio válido mayor a 0'
        },
        { status: 400 }
      );
    }

    if (!existingPlan.billingCycle || !['MONTHLY', 'ANNUAL'].includes(existingPlan.billingCycle)) {
      return NextResponse.json(
        {
          success: false,
          error: 'El plan debe tener un ciclo de facturación válido (MONTHLY o ANNUAL)'
        },
        { status: 400 }
      );
    }

    // Crear producto en Stripe
    const product = await stripe.products.create({
      name: existingPlan.name,
      description: existingPlan.description || undefined,
      metadata: {
        code: existingPlan.code,
        planId: existingPlan.id,
      },
    });

    // Crear precio en Stripe
    const price = await stripe.prices.create({
      product: product.id,
      unit_amount: Math.round(Number(existingPlan.price) * 100), // Convertir a centavos
      currency: 'mxn',
      recurring: {
        interval: existingPlan.billingCycle === 'MONTHLY' ? 'month' : 'year',
      },
    });

    // Actualizar el plan con los IDs de Stripe
    const updatedPlan = await prisma.plan.update({
      where: { id },
      data: {
        stripeProductId: product.id,
        stripePriceId: price.id,
      },
      include: {
        limitValues: {
          include: {
            limit: true
          }
        },
        _count: {
          select: {
            subscriptions: true
          }
        }
      }
    });

    // Transformar límites a formato más amigable
    const limits = updatedPlan.limitValues.reduce((acc, lv) => {
      acc[lv.limit.code] = {
        id: lv.id,
        code: lv.limit.code,
        name: lv.limit.name,
        type: lv.limit.type,
        category: lv.limit.category,
        value: lv.value,
        metadata: lv.limit.metadata
      };
      return acc;
    }, {} as Record<string, any>);

    return NextResponse.json({
      success: true,
      data: {
        ...updatedPlan,
        limits,
        limitValues: undefined
      },
      message: 'Plan sincronizado exitosamente con Stripe'
    });

  } catch (error: any) {
    console.error('Error syncing plan with Stripe:', error);
    
    // Manejar errores específicos de Stripe
    if (error.type === 'StripeInvalidRequestError') {
      return NextResponse.json(
        {
          success: false,
          error: 'Error al crear el plan en Stripe',
          details: error.message
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: 'Error al sincronizar el plan con Stripe',
        details: error.message
      },
      { status: 500 }
    );
  }
}

