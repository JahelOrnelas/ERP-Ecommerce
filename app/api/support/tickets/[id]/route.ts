import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, getSessionFromRequest } from '@/lib/auth/session';

// GET /api/support/tickets/[id] - Obtener un ticket específico con sus respuestas
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const session = await getSessionFromRequest(request);
    const userId = session?.tenantUserId || null;

    const { id } = await params;

    // Obtener el ticket con sus respuestas
    const ticket = await prisma.supportTicket.findFirst({
      where: {
        id: id,
        tenantId: tenant.id,
        userId: userId // Solo el usuario que creó el ticket puede verlo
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
        responses: {
          orderBy: {
            createdAt: 'asc'
          },
          select: {
            id: true,
            message: true,
            imageUrl: true,
            userId: true,
            adminUserId: true,
            createdAt: true,
            user: {
              select: {
                id: true,
                displayName: true,
                email: true
              }
            }
          }
        }
      }
    });

    if (!ticket) {
      return NextResponse.json(
        { error: 'Ticket no encontrado' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      ticket
    });
  } catch (error) {
    console.error('Error al obtener ticket:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
