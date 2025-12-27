import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { stripe } from '@/lib/stripe/client';

/**
 * GET /api/admin/plans/[id]
 * Obtiene un plan específico con sus límites
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const plan = await prisma.plan.findUnique({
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

    if (!plan) {
      return NextResponse.json(
        {
          success: false,
          error: 'Plan no encontrado'
        },
        { status: 404 }
      );
    }

    // Transformar límites a formato más amigable
    const limits = plan.limitValues.reduce((acc, lv) => {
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
        ...plan,
        limits,
        limitValues: undefined
      }
    });

  } catch (error: any) {
    console.error('Error fetching plan:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Error al obtener el plan',
        details: error.message
      },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/admin/plans/[id]
 * Actualiza un plan existente
 * Solo permite editar si no tiene suscripciones activas o no está sincronizado con Stripe
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const {
      code,
      name,
      tag,
      description,
      price,
      billingCycle,
      displayOrder,
      isActive,
      benefits,
      limits
    } = body;

    // Verificar que el plan existe
    const existingPlan = await prisma.plan.findUnique({
      where: { id },
      include: {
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

    // Validar si el precio puede ser editado
    const hasSubscriptions = existingPlan._count.subscriptions > 0;
    const isSyncedWithStripe = !!existingPlan.stripeProductId;
    const canEditPrice = !hasSubscriptions && !isSyncedWithStripe;

    // Si se intenta cambiar el precio y no está permitido
    if (price !== undefined && price !== Number(existingPlan.price) && !canEditPrice) {
      return NextResponse.json(
        {
          success: false,
          error: 'No se puede editar el precio de un plan que tiene suscripciones activas o está sincronizado con Stripe',
          details: {
            hasSubscriptions,
            subscriptionCount: existingPlan._count.subscriptions,
            isSyncedWithStripe
          }
        },
        { status: 400 }
      );
    }

    // Si se intenta cambiar el ciclo de facturación y no está permitido
    if (billingCycle && billingCycle !== existingPlan.billingCycle && !canEditPrice) {
      return NextResponse.json(
        {
          success: false,
          error: 'No se puede editar el ciclo de facturación de un plan que tiene suscripciones activas o está sincronizado con Stripe',
          details: {
            hasSubscriptions,
            subscriptionCount: existingPlan._count.subscriptions,
            isSyncedWithStripe
          }
        },
        { status: 400 }
      );
    }

    // Si se cambia el código, verificar que sea único
    if (code && code !== existingPlan.code) {
      const codeExists = await prisma.plan.findUnique({
        where: { code }
      });

      if (codeExists) {
        return NextResponse.json(
          {
            success: false,
            error: 'Ya existe un plan con ese código'
          },
          { status: 400 }
        );
      }
    }

    // Actualizar el plan en una transacción
    const updatedPlan = await prisma.$transaction(async (tx) => {
      // Actualizar datos básicos del plan
      // Solo actualizar precio y billingCycle si está permitido
      const updateData: any = {
        ...(code && { code }),
        ...(name && { name }),
        ...(tag !== undefined && { tag }),
        ...(description !== undefined && { description }),
        ...(displayOrder !== undefined && { displayOrder }),
        ...(isActive !== undefined && { isActive }),
        ...(benefits !== undefined && { benefits })
      };

      // Solo incluir precio y billingCycle si se puede editar
      if (canEditPrice) {
        if (price !== undefined) updateData.price = price;
        if (billingCycle) updateData.billingCycle = billingCycle;
      }

      const plan = await tx.plan.update({
        where: { id },
        data: updateData
      });

      // Si se proporcionaron límites, actualizarlos
      if (limits && typeof limits === 'object' && Object.keys(limits).length > 0) {
        const limitCodes = Object.keys(limits);

        // Eliminar límites existentes
        await tx.planLimitValue.deleteMany({
          where: { planId: id }
        });

        // Obtener los IDs de los límites desde la BD
        const limitRecords = await tx.planLimit.findMany({
          where: {
            code: {
              in: limitCodes
            }
          }
        });

        // Crear las nuevas asignaciones de límites
        const limitValues = limitRecords.map(limitRecord => ({
          planId: id,
          limitId: limitRecord.id,
          value: String(limits[limitRecord.code])
        }));

        if (limitValues.length > 0) {
          await tx.planLimitValue.createMany({
            data: limitValues
          });
        }
      }

      // Retornar el plan actualizado con sus límites
      const planWithLimits = await tx.plan.findUnique({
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

      // Transformar límites a formato más amigable
      const transformedLimits = planWithLimits.limitValues.reduce((acc, lv) => {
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

      return {
        ...planWithLimits,
        limits: transformedLimits,
        limitValues: undefined // Remover la estructura anidada original
      };
    });

    return NextResponse.json({
      success: true,
      data: updatedPlan
    });

  } catch (error: any) {
    console.error('Error updating plan:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Error al actualizar el plan',
        details: error.message
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/admin/plans/[id]
 * Elimina un plan
 * Solo permite eliminar si no tiene suscripciones activas
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Verificar que el plan existe
    const existingPlan = await prisma.plan.findUnique({
      where: { id },
      include: {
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

    // Validar si el plan puede ser eliminado
    const hasSubscriptions = existingPlan._count.subscriptions > 0;

    if (hasSubscriptions) {
      return NextResponse.json(
        {
          success: false,
          error: 'No se puede eliminar un plan que tiene suscripciones activas',
          details: {
            subscriptionCount: existingPlan._count.subscriptions
          }
        },
        { status: 400 }
      );
    }

    // Si el plan está sincronizado con Stripe, archivarlo también en Stripe
    if (existingPlan.stripeProductId) {
      try {
        // Stripe no permite eliminar productos con precios asociados
        // Primero desactivar los precios asociados si existen
        if (existingPlan.stripePriceId) {
          try {
            await stripe.prices.update(existingPlan.stripePriceId, {
              active: false
            });
            console.log('Precio desactivado en Stripe:', existingPlan.stripePriceId);
          } catch (priceError: any) {
            // Si el precio ya no existe, continuar
            if (priceError.type !== 'StripeInvalidRequestError' || priceError.code !== 'resource_missing') {
              console.warn('Error al desactivar precio en Stripe:', priceError.message);
            }
          }
        }

        // Archivar el producto (establecer active: false) en lugar de eliminarlo
        // Esto lo elimina del catálogo activo pero mantiene el registro histórico
        await stripe.products.update(existingPlan.stripeProductId, {
          active: false
        });
        console.log('Producto archivado en Stripe:', existingPlan.stripeProductId);
      } catch (stripeError: any) {
        // Si el producto ya no existe en Stripe, continuar con la eliminación local
        if (stripeError.type === 'StripeInvalidRequestError' && stripeError.code === 'resource_missing') {
          console.warn('El producto ya no existe en Stripe, continuando con eliminación local');
        } else {
          // Para otros errores, lanzar el error para que se maneje apropiadamente
          console.error('Error al archivar producto en Stripe:', stripeError);
          throw new Error(`Error al archivar el plan en Stripe: ${stripeError.message}`);
        }
      }
    }

    // Eliminar el plan de la base de datos (los límites se eliminan en cascada)
    await prisma.plan.delete({
      where: { id }
    });

    return NextResponse.json({
      success: true,
      message: 'Plan eliminado exitosamente'
    });

  } catch (error: any) {
    console.error('Error deleting plan:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Error al eliminar el plan',
        details: error.message
      },
      { status: 500 }
    );
  }
}

