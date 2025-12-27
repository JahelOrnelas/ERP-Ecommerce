import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest } from '@/lib/auth/session';

// GET /api/admin/tenants/[tenantId]/tickets - Obtener tickets de soporte de un tenant
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    if (session.scope !== 'PLATFORM' || !session.user?.isSuperAdmin) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
    }

    const { tenantId } = await params;

    // Verificar que el tenant existe
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true }
    });

    if (!tenant) {
      return NextResponse.json(
        { error: 'Tenant no encontrado' },
        { status: 404 }
      );
    }

    // Obtener todos los tickets del tenant
    const tickets = await prisma.supportTicket.findMany({
      where: {
        tenantId: tenantId
      },
      orderBy: {
        createdAt: 'desc'
      },
      select: {
        id: true,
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
        user: {
          select: {
            id: true,
            email: true,
            displayName: true
          }
        }
      }
    });

    // Contar tickets pendientes (OPEN o IN_PROGRESS)
    const pendingCount = tickets.filter(
      t => t.status === 'OPEN' || t.status === 'IN_PROGRESS'
    ).length;

    return NextResponse.json({
      success: true,
      tickets,
      pendingCount,
      totalCount: tickets.length
    });
  } catch (error) {
    console.error('Error al obtener tickets del tenant:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
