import { NextRequest, NextResponse } from 'next/server';
import { getCustomerFromRequest } from '@/lib/auth/catalog-session';
import { recordCustomerActivity } from '@/lib/catalog/customer-activities';
import { CustomerActivityType } from '@prisma/client';

/**
 * POST /api/catalog/customer/activities/sync
 * Sincroniza actividades desde localStorage a la base de datos
 */
export async function POST(request: NextRequest) {
  try {
    const customer = await getCustomerFromRequest(request);

    if (!customer) {
      return NextResponse.json(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { activities } = body;

    if (!Array.isArray(activities)) {
      return NextResponse.json(
        { ok: false, error: 'activities debe ser un array' },
        { status: 400 }
      );
    }

    if (activities.length === 0) {
      return NextResponse.json({
        ok: true,
        synced: 0,
        failed: 0,
        results: [],
      });
    }

    // Validar que activityType sea un tipo válido
    const validActivityTypes: CustomerActivityType[] = [
      'PRODUCT_VIEWED',
      'PRODUCT_ADDED_TO_CART',
      'PRODUCT_REMOVED_FROM_CART',
      'SEARCH_PERFORMED',
    ];

    // Procesar cada actividad y registrarla en la base de datos
    const results = [];
    for (const activity of activities) {
      const { activityType, productId, searchTerm, metadata, timestamp } = activity;

      // Validar tipo de actividad
      if (!activityType || !validActivityTypes.includes(activityType)) {
        results.push({ activityType, success: false, error: 'Tipo de actividad inválido' });
        continue;
      }

      // Validar que se proporcionen los campos requeridos según el tipo
      if (activityType !== 'SEARCH_PERFORMED' && !productId) {
        results.push({ activityType, success: false, error: 'productId requerido' });
        continue;
      }

      if (activityType === 'SEARCH_PERFORMED' && !searchTerm) {
        results.push({ activityType, success: false, error: 'searchTerm requerido' });
        continue;
      }

      // Convertir timestamp a Date si existe
      let createdAt: Date | undefined;
      if (timestamp && typeof timestamp === 'number') {
        createdAt = new Date(timestamp);
      }

      try {
        // Registrar la actividad con la fecha original (la función recordCustomerActivity maneja la agregación automáticamente)
        const recordedActivity = await recordCustomerActivity({
          customerId: customer.id,
          activityType,
          productId: productId || undefined,
          searchTerm: searchTerm || undefined,
          metadata: metadata || undefined,
          createdAt, // Pasar la fecha original
        });
        results.push({ activityType, success: true, activity: recordedActivity });
      } catch (error) {
        results.push({ activityType, success: false, error: error instanceof Error ? error.message : 'Error desconocido' });
      }
    }

    const syncedCount = results.filter(r => r.success).length;
    const failedCount = results.filter(r => !r.success).length;

    return NextResponse.json({
      ok: true,
      synced: syncedCount,
      failed: failedCount,
      results,
    });
  } catch (error: any) {
    console.error('Error sincronizando actividades:', error);
    return NextResponse.json(
      { ok: false, error: 'Error al sincronizar actividades' },
      { status: 500 }
    );
  }
}

