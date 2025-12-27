import { NextRequest, NextResponse } from 'next/server';
import { getCustomerFromRequest } from '@/lib/auth/catalog-session';
import { recordCustomerActivity } from '@/lib/catalog/customer-activities';
import { CustomerActivityType } from '@prisma/client';

/**
 * POST /api/catalog/customer/activities
 * Registra una actividad del cliente en el catálogo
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
    const { activityType, productId, searchTerm, metadata } = body;

    // Validar que activityType sea un tipo válido
    const validActivityTypes: CustomerActivityType[] = [
      'PRODUCT_VIEWED',
      'PRODUCT_ADDED_TO_CART',
      'PRODUCT_REMOVED_FROM_CART',
      'SEARCH_PERFORMED',
    ];

    if (!activityType || !validActivityTypes.includes(activityType)) {
      return NextResponse.json(
        { ok: false, error: 'Tipo de actividad no válido' },
        { status: 400 }
      );
    }

    // Validar que se proporcionen los campos requeridos según el tipo
    if (activityType !== 'SEARCH_PERFORMED' && !productId) {
      return NextResponse.json(
        { ok: false, error: 'productId es requerido para este tipo de actividad' },
        { status: 400 }
      );
    }

    if (activityType === 'SEARCH_PERFORMED' && !searchTerm) {
      return NextResponse.json(
        { ok: false, error: 'searchTerm es requerido para búsquedas' },
        { status: 400 }
      );
    }

    // Registrar la actividad
    const activity = await recordCustomerActivity({
      customerId: customer.id,
      activityType,
      productId: productId || undefined,
      searchTerm: searchTerm || undefined,
      metadata: metadata || undefined,
    });

    return NextResponse.json({
      ok: true,
      activity,
    });
  } catch (error: any) {
    console.error('Error al registrar actividad del cliente:', error);
    return NextResponse.json(
      { ok: false, error: 'Error al registrar la actividad' },
      { status: 500 }
    );
  }
}

