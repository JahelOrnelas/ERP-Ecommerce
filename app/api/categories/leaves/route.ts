import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getSessionFromRequest } from '@/lib/auth/session';

const prisma = new PrismaClient();

// GET /api/categories/leaves - Obtener solo categorías hoja (para selectores)
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session?.tenantUser?.tenantId) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const tenantId = session.tenantUser.tenantId;

    const leaves = await prisma.category.findMany({
      where: {
        tenantId,
        isLeaf: true,
      },
      orderBy: [{ path: 'asc' }],
      select: {
        id: true,
        name: true,
        slug: true,
        path: true,
        depth: true,
      },
    });

    return NextResponse.json({
      success: true,
      leaves,
    });
  } catch (error: any) {
    console.error('Error al obtener categorías hoja:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al obtener categorías hoja' },
      { status: 500 }
    );
  }
}

