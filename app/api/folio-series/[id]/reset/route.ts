import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest, getTenantFromRequest } from '@/lib/auth/session';
import { resetSerieConsecutive, getSerieById } from '@/lib/folio/folio-service';

/**
 * POST /api/folio-series/[id]/reset
 * Reinicia el consecutivo de una serie
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'Tenant no encontrado' }, { status: 404 });
    }

    const serieId = params.id;
    const body = await request.json();
    const { newStartNumber } = body;

    // Validar que la serie pertenezca al tenant
    const serie = await getSerieById(serieId);
    if (!serie || serie.tenantId !== tenant.id) {
      return NextResponse.json(
        { success: false, error: 'Serie no encontrada' },
        { status: 404 }
      );
    }

    // Validar que newStartNumber sea un número válido
    if (newStartNumber !== undefined && (typeof newStartNumber !== 'number' || newStartNumber < 0)) {
      return NextResponse.json(
        { success: false, error: 'El número inicial debe ser un número positivo' },
        { status: 400 }
      );
    }

    await resetSerieConsecutive(serieId, newStartNumber ?? 0);

    return NextResponse.json({
      success: true,
      message: 'Consecutivo reiniciado correctamente',
      newStartNumber: newStartNumber ?? 0
    });
  } catch (error: any) {
    console.error('Error al reiniciar consecutivo:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al reiniciar consecutivo' },
      { status: 500 }
    );
  }
}

