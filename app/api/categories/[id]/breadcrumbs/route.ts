import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getSessionFromRequest } from '@/lib/auth/session';
import { getBreadcrumbs } from '@/lib/categories/category-helpers';

const prisma = new PrismaClient();

// GET /api/categories/[id]/breadcrumbs - Obtener breadcrumbs de una categoría
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const session = await getSessionFromRequest(request);
    if (!session?.tenantUser?.tenantId) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const tenantId = session.tenantUser.tenantId;

    // Verificar que la categoría existe y pertenece al tenant
    const category = await prisma.category.findFirst({
      where: {
        id: id,
        tenantId,
      },
    });

    if (!category) {
      return NextResponse.json(
        { success: false, error: 'Categoría no encontrada' },
        { status: 404 }
      );
    }

    // Obtener breadcrumbs
    const breadcrumbs = await getBreadcrumbs(id);

    return NextResponse.json({
      success: true,
      breadcrumbs,
    });
  } catch (error: any) {
    console.error('Error al obtener breadcrumbs:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al obtener breadcrumbs' },
      { status: 500 }
    );
  }
}

