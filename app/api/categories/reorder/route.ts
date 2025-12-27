import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getSessionFromRequest } from '@/lib/auth/session';
import { CATEGORY_MESSAGES } from '@/lib/categories/category-config';

const prisma = new PrismaClient();

// POST /api/categories/reorder - Reordenar hermanos
export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session?.tenantUser?.tenantId) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const body = await request.json();
    const { parentId, categoryIds } = body;

    if (!Array.isArray(categoryIds) || categoryIds.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Debe proporcionar un array de IDs de categorías' },
        { status: 400 }
      );
    }

    const tenantId = session.tenantUser.tenantId;

    // Verificar que todas las categorías pertenecen al tenant y al mismo padre
    const categories = await prisma.category.findMany({
      where: {
        id: { in: categoryIds },
        tenantId,
        parentId: parentId || null,
      },
    });

    if (categories.length !== categoryIds.length) {
      return NextResponse.json(
        { success: false, error: 'Algunas categorías no existen o no pertenecen al mismo padre' },
        { status: 400 }
      );
    }

    // Actualizar posiciones
    const updates = categoryIds.map((id, index) =>
      prisma.category.update({
        where: { id },
        data: { position: index },
      })
    );

    await prisma.$transaction(updates);

    console.log(`[CATEGORY REORDER] User: ${session.tenantUser.id}, Tenant: ${tenantId}, Parent: ${parentId}, Count: ${categoryIds.length}`);

    return NextResponse.json({
      success: true,
      message: CATEGORY_MESSAGES.REORDERED,
      count: categoryIds.length,
    });
  } catch (error: any) {
    console.error('Error al reordenar categorías:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al reordenar categorías' },
      { status: 500 }
    );
  }
}

