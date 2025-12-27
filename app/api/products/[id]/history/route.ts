import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, getSessionFromRequest } from '@/lib/auth/session';
import { getProductHistory } from '@/lib/audit/product-audit';
import { ProductHistoryResponse } from '@/types/product';

// GET /api/products/[id]/history - Obtener historial del producto
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Verificar que el producto existe y pertenece al tenant
    const product = await prisma.product.findFirst({
      where: {
        id,
        tenantId: tenant.id,
        deletedAt: null,
      },
      select: {
        id: true,
      },
    });

    if (!product) {
      return NextResponse.json(
        { success: false, error: 'Producto no encontrado' },
        { status: 404 }
      );
    }

    // Obtener historial del producto
    const history = await getProductHistory(id, tenant.id);

    const response: ProductHistoryResponse = {
      success: true,
      history,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Error al obtener historial del producto:', error);
    return NextResponse.json(
      { success: false, error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
