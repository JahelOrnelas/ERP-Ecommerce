import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest, getTenantFromRequest } from '@/lib/auth/session';
import { validateBillingAccess } from '@/lib/plan-limits/validate-module-access';
import {
  listSeries,
  createSerie,
  updateSerie,
  deleteSerie
} from '@/lib/folio/folio-service';
import { FolioModule } from '@prisma/client';
import { prisma } from '@/lib/prisma';

/**
 * GET /api/folio-series
 * Lista las series de folios del tenant
 * Query params:
 * - branchId: ID de la sucursal (opcional)
 * - module: Módulo específico (opcional)
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'Tenant no encontrado' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const branchId = searchParams.get('branchId') || undefined;
    const module = searchParams.get('module') as FolioModule | undefined;

    const series = await listSeries(tenant.id, branchId, module);

    return NextResponse.json({ success: true, series });
  } catch (error) {
    console.error('Error al listar series:', error);
    return NextResponse.json(
      { success: false, error: 'Error al listar series' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/folio-series
 * Crea una nueva serie de folios
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'Tenant no encontrado' }, { status: 404 });
    }

    const body = await request.json();
    const { branchId, module, serie, description, currentNumber, isPreferred, isActive } = body;

    // Validaciones
    if (!branchId || !module || !serie) {
      return NextResponse.json(
        { success: false, error: 'Faltan campos requeridos: branchId, module, serie' },
        { status: 400 }
      );
    }

    if (!['SALES', 'INVOICES', 'PURCHASES', 'ORDERS'].includes(module)) {
      return NextResponse.json(
        { success: false, error: 'Módulo inválido' },
        { status: 400 }
      );
    }

    // Si es para facturación, validar acceso al módulo
    if (module === 'INVOICES') {
      try {
        await validateBillingAccess(tenant.id);
      } catch (error: any) {
        return NextResponse.json(
          { success: false, error: error.message || 'El módulo de facturación no está disponible en tu plan actual' },
          { status: 403 }
        );
      }
    }

    // Validar que la serie no esté vacía y sea alfanumérica
    if (!/^[A-Z0-9]+$/i.test(serie)) {
      return NextResponse.json(
        { success: false, error: 'La serie debe contener solo letras y números' },
        { status: 400 }
      );
    }

    const newSerie = await createSerie({
      tenantId: tenant.id,
      branchId,
      module: module as FolioModule,
      serie: serie.toUpperCase(),
      description,
      currentNumber: currentNumber ?? 0,
      isPreferred: isPreferred ?? false,
      isActive: isActive ?? true
    });

    return NextResponse.json({ success: true, serie: newSerie });
  } catch (error: any) {
    console.error('Error al crear serie:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al crear serie' },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/folio-series
 * Actualiza una serie existente
 */
export async function PUT(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'Tenant no encontrado' }, { status: 404 });
    }

    const body = await request.json();
    const { serieId, description, isPreferred, isActive } = body;

    if (!serieId) {
      return NextResponse.json(
        { success: false, error: 'Se requiere el ID de la serie' },
        { status: 400 }
      );
    }

    const updatedSerie = await updateSerie(serieId, {
      description,
      isPreferred,
      isActive
    });

    return NextResponse.json({ success: true, serie: updatedSerie });
  } catch (error: any) {
    console.error('Error al actualizar serie:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al actualizar serie' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/folio-series
 * Elimina una serie (solo si no tiene folios generados)
 */
export async function DELETE(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'Tenant no encontrado' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const serieId = searchParams.get('serieId');

    if (!serieId) {
      return NextResponse.json(
        { success: false, error: 'Se requiere el ID de la serie' },
        { status: 400 }
      );
    }

    await deleteSerie(serieId);

    return NextResponse.json({ success: true, message: 'Serie eliminada correctamente' });
  } catch (error: any) {
    console.error('Error al eliminar serie:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al eliminar serie' },
      { status: 500 }
    );
  }
}

