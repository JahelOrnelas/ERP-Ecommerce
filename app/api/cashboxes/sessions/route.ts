import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest } from '@/lib/auth/session';

// GET /api/cashboxes/sessions - Listar sesiones del usuario
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || !session.tenantUserId) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status'); // 'OPEN' o 'CLOSED'
    const cashboxId = searchParams.get('cashboxId');
    const dateFrom = searchParams.get('dateFrom');
    const dateTo = searchParams.get('dateTo');

    const where: any = {
      tenantId: session.tenantUser!.tenantId
    };

    // Para sesiones abiertas, solo mostrar las del usuario actual
    // Para historial de cortes (CLOSED), mostrar todos los cortes del tenant
    if (status !== 'CLOSED') {
      where.userId = session.tenantUserId;
    }

    if (status) {
      where.status = status;
    }

    if (cashboxId) {
      where.cashboxId = cashboxId;
    }

    // Filtros de fecha para historial de cortes
    if (dateFrom || dateTo) {
      where.closedAt = {};
      if (dateFrom) {
        const fromDate = new Date(dateFrom);
        fromDate.setHours(0, 0, 0, 0);
        where.closedAt.gte = fromDate;
      }
      if (dateTo) {
        const toDate = new Date(dateTo);
        toDate.setHours(23, 59, 59, 999);
        where.closedAt.lte = toDate;
      }
    }

    const sessions = await prisma.cashboxSession.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            displayName: true,
            email: true
          }
        },
        cashbox: {
          include: {
            branch: {
              select: {
                id: true,
                name: true,
                code: true
              }
            }
          }
        },
        _count: {
          select: {
            movements: true
          }
        }
      },
      orderBy: status === 'CLOSED' ? {
        closedAt: 'desc'
      } : {
        openedAt: 'desc'
      },
      take: status === 'CLOSED' ? 200 : 50 // Más resultados para historial de cortes
    });

    return NextResponse.json({ sessions });
  } catch (error) {
    console.error('Error al obtener sesiones:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

