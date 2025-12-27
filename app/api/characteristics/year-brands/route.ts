import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest } from '@/lib/auth/session';

// GET /api/characteristics/year-brands - Obtener relaciones año-marca del tenant
export async function GET(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Obtener todas las relaciones año-marca del tenant
    const yearBrands = await prisma.yearBrand.findMany({
      where: {
        tenantId: tenant.id,
      },
      select: {
        yearId: true,
        brandId: true,
      },
    });

    return NextResponse.json({
      yearBrands,
      total: yearBrands.length
    });
  } catch (error) {
    console.error('Error al obtener relaciones año-marca:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
