import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getLimitsByCategory, LIMIT_CATEGORIES, PLAN_LIMITS_CONFIG } from '@/lib/plan-limits/plan-limits-config';

/**
 * GET /api/admin/plan-limits
 * Obtiene todos los límites disponibles agrupados por categoría
 * Solo muestra los límites que están definidos en el config
 */
export async function GET(request: NextRequest) {
  try {
    // Obtener los códigos de límites válidos desde el config
    const validLimitCodes = new Set(PLAN_LIMITS_CONFIG.map(limit => limit.code));

    // Obtener todos los límites de la base de datos que estén en el config
    const limits = await prisma.planLimit.findMany({
      where: {
        code: {
          in: Array.from(validLimitCodes)
        }
      },
      orderBy: [
        { category: 'asc' },
        { code: 'asc' }
      ]
    });

    // Agrupar por categoría
    const limitsByCategory = limits.reduce((acc, limit) => {
      if (!acc[limit.category]) {
        acc[limit.category] = {
          category: limit.category,
          label: LIMIT_CATEGORIES[limit.category] || limit.category,
          limits: []
        };
      }
      acc[limit.category].limits.push(limit);
      return acc;
    }, {} as Record<string, any>);

    // Convertir a array
    const result = Object.values(limitsByCategory);

    return NextResponse.json({
      success: true,
      data: result
    });

  } catch (error: any) {
    console.error('Error fetching plan limits:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Error al obtener los límites de planes',
        details: error.message
      },
      { status: 500 }
    );
  }
}

