import { NextRequest, NextResponse } from 'next/server';
import { getTenantFromRequest } from '@/lib/auth/session';
import { countTenantResources, calculateStorageUsage } from '@/lib/plan-limits/check-limits';

// GET /api/subscriptions/usage - Obtener uso actual de recursos del tenant
export async function GET(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Obtener conteo de recursos
    const resources = await countTenantResources(tenant.id);

    // Calcular uso de almacenamiento
    const storageMB = await calculateStorageUsage(tenant.id);

    return NextResponse.json({
      users: resources.users,
      branches: resources.branches,
      products: resources.products,
      categories: resources.categories,
      monthlySales: resources.monthlySales,
      storageMB,
    });
  } catch (error) {
    console.error('Error al obtener uso de recursos:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

