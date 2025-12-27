import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest } from '@/lib/auth/session';

// GET /api/admin/support/tickets - Obtener todos los tickets (solo superadmin)
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    if (session.scope !== 'PLATFORM' || !session.user?.isSuperAdmin) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
    }

    // Obtener parámetros de query
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const priority = searchParams.get('priority');
    const tenantId = searchParams.get('tenantId');

    // Construir filtros
    const where: any = {};
    if (status) {
      where.status = status;
    }
    if (priority) {
      where.priority = priority;
    }
    if (tenantId) {
      where.tenantId = tenantId;
    }

    // Obtener todos los tickets
    const tickets = await prisma.supportTicket.findMany({
      where,
      orderBy: {
        createdAt: 'desc'
      },
      select: {
        id: true,
        tenantId: true,
        userId: true,
        module: true,
        screen: true,
        operation: true,
        subject: true,
        description: true,
        imageUrl: true,
        status: true,
        priority: true,
        createdAt: true,
        updatedAt: true,
        tenant: {
          select: {
            id: true,
            name: true
          }
        },
        user: {
          select: {
            id: true,
            displayName: true,
            email: true
          }
        },
        _count: {
          select: {
            responses: true
          }
        }
      }
    });

    return NextResponse.json({
      success: true,
      tickets
    });
  } catch (error) {
    console.error('Error al obtener tickets:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
