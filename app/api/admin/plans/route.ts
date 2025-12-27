import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

/**
 * GET /api/admin/plans
 * Obtiene todos los planes con sus límites y conteo de suscripciones
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const billingCycle = searchParams.get('billingCycle');
    const search = searchParams.get('search');

    const where: any = {};
    if (billingCycle && (billingCycle === 'MONTHLY' || billingCycle === 'ANNUAL')) {
      where.billingCycle = billingCycle;
    }
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search.toUpperCase(), mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } }
      ];
    }

    const plans = await prisma.plan.findMany({
      where,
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
      },
      orderBy: [
        { displayOrder: 'asc' },
        { createdAt: 'desc' }
      ]
    });

    // Transformar los datos para incluir límites en un formato más amigable
    const plansWithLimits = plans.map(plan => {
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

      return {
        ...plan,
        limits,
        limitValues: undefined // Remover la estructura anidada original
      };
    });

    return NextResponse.json({
      success: true,
      data: plansWithLimits
    });

  } catch (error: any) {
    console.error('Error fetching plans:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Error al obtener los planes',
        details: error.message
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/plans
 * Crea un nuevo plan con sus límites
 */
export async function POST(request: NextRequest) {
  try {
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
      limits // Objeto con código de límite como key y valor como value
    } = body;

    // Validaciones básicas
    if (!code || !name || !price || !billingCycle) {
      return NextResponse.json(
        {
          success: false,
          error: 'Faltan campos requeridos: code, name, price, billingCycle'
        },
        { status: 400 }
      );
    }

    // Verificar que el código sea único
    const existingPlan = await prisma.plan.findUnique({
      where: { code }
    });

    if (existingPlan) {
      return NextResponse.json(
        {
          success: false,
          error: 'Ya existe un plan con ese código'
        },
        { status: 400 }
      );
    }

    // Crear el plan con sus límites en una transacción
    const plan = await prisma.$transaction(async (tx) => {
      // Crear el plan
      const newPlan = await tx.plan.create({
        data: {
          code,
          name,
          tag,
          description,
          price,
          billingCycle,
          displayOrder: displayOrder || 0,
          isActive: isActive !== undefined ? isActive : true,
          benefits: benefits || [],
          features: {} // Mantener por compatibilidad
        }
      });

      // Si se proporcionaron límites, crearlos
      if (limits && typeof limits === 'object') {
        const limitCodes = Object.keys(limits);
        
        if (limitCodes.length > 0) {
          // Obtener los IDs de los límites desde la BD
          const limitRecords = await tx.planLimit.findMany({
            where: {
              code: {
                in: limitCodes
              }
            }
          });

          // Crear las asignaciones de límites
          const limitValues = limitRecords.map(limitRecord => ({
            planId: newPlan.id,
            limitId: limitRecord.id,
            value: String(limits[limitRecord.code])
          }));

          await tx.planLimitValue.createMany({
            data: limitValues
          });
        }
      }

      // Retornar el plan con sus límites
      return await tx.plan.findUnique({
        where: { id: newPlan.id },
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
    });

    return NextResponse.json({
      success: true,
      data: plan
    }, { status: 201 });

  } catch (error: any) {
    console.error('Error creating plan:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Error al crear el plan',
        details: error.message
      },
      { status: 500 }
    );
  }
}

