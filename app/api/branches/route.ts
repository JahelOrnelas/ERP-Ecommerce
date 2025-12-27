import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, requirePermission } from '@/lib/auth/session';
import { checkNumericLimit } from '@/lib/plan-limits/check-limits';
import { validateMultiBranchAccess } from '@/lib/plan-limits/validate-module-access';

// GET /api/branches - Listar sucursales del tenant
export async function GET(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Verificar si tiene sucursales
    const branchCount = await prisma.branch.count({
      where: { tenantId: tenant.id }
    });

    // Validar acceso al módulo de multi-sucursal
    // Si el módulo está deshabilitado y ya tiene al menos una sucursal, bloquear el acceso
    if (branchCount > 0) {
      try {
        await validateMultiBranchAccess(tenant.id);
      } catch (error: any) {
        // Si no tiene acceso y ya tiene sucursales, bloquear acceso a la página
        return NextResponse.json(
          { error: error.message || 'La funcionalidad de multi-sucursal no está disponible en tu plan actual' },
          { status: 403 }
        );
      }
    }
    // Si branchCount === 0, no validamos (permite crear la primera sucursal)

    // Validar permiso para ver sucursales
    const permissionError = await requirePermission(request, 'BRANCHES_VIEW');
    if (permissionError) {
      return NextResponse.json(
        { error: permissionError.error },
        { status: permissionError.status }
      );
    }

    const branches = await prisma.branch.findMany({
      where: {
        tenantId: tenant.id
      },
      orderBy: [
        { isDefault: 'desc' }, // Sucursal principal primero
        { createdAt: 'asc' }
      ]
    });

    return NextResponse.json({ branches });
  } catch (error) {
    console.error('Error al obtener sucursales:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// POST /api/branches - Crear nueva sucursal
export async function POST(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Validar permiso para crear sucursales
    const permissionError = await requirePermission(request, 'BRANCHES_CREATE');
    if (permissionError) {
      return NextResponse.json(
        { error: permissionError.error },
        { status: permissionError.status }
      );
    }

    const body = await request.json();
    const {
      name,
      code,
      address,
      city,
      state,
      postalCode,
      phone,
      email,
      contactName,
      status = 'ACTIVE'
    } = body;

    // Validaciones básicas
    if (!name || !code) {
      return NextResponse.json(
        { error: 'Nombre y código son requeridos' },
        { status: 400 }
      );
    }

    // Verificar que el código no esté duplicado en el tenant
    const existingBranch = await prisma.branch.findFirst({
      where: {
        tenantId: tenant.id,
        code: code
      }
    });

    if (existingBranch) {
      return NextResponse.json(
        { error: 'Ya existe una sucursal con este código' },
        { status: 400 }
      );
    }

    // Verificar si es la primera sucursal del tenant
    const existingBranches = await prisma.branch.count({
      where: { tenantId: tenant.id }
    });

    const isDefault = existingBranches === 0;

    // Si no es la primera sucursal, validar acceso a multi-sucursal
    if (!isDefault) {
      try {
        await validateMultiBranchAccess(tenant.id);
      } catch (error: any) {
        return NextResponse.json(
          { error: error.message || 'La funcionalidad de multi-sucursal no está disponible en tu plan actual' },
          { status: 403 }
        );
      }
    }

    // Validar límite de sucursales del plan
    const limitCheck = await checkNumericLimit(tenant.id, 'MAX_BRANCHES', existingBranches);
    if (!limitCheck.allowed) {
      return NextResponse.json(
        { error: limitCheck.error || 'Has alcanzado el límite de sucursales de tu plan' },
        { status: 403 }
      );
    }

    const branch = await prisma.branch.create({
      data: {
        tenantId: tenant.id,
        name,
        code,
        address,
        city,
        state,
        postalCode,
        phone,
        email,
        contactName,
        status,
        isDefault
      }
    });

    // Crear series de folios por defecto para la nueva sucursal
    try {
      const { createDefaultFolioSeries } = await import('@/lib/tenant/tenant-seeds');
      await createDefaultFolioSeries(tenant.id, branch.id);
      console.log(`✅ Series de folios creadas para sucursal ${branch.id}`);
    } catch (error) {
      console.error(`⚠️ Error al crear series de folios para sucursal ${branch.id}:`, error);
      // No fallar la creación de la sucursal si falla la creación de series
    }

    return NextResponse.json({ branch }, { status: 201 });
  } catch (error) {
    console.error('Error al crear sucursal:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
