import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest } from '@/lib/auth/session';

// GET /api/admin/support/tickets/[id] - Obtener un ticket específico con respuestas
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    if (session.scope !== 'PLATFORM' || !session.user?.isSuperAdmin) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
    }

    const { id } = await params;

    const ticket = await prisma.supportTicket.findUnique({
      where: { id },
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

// PUT /api/admin/support/tickets/[id] - Actualizar estado del ticket
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    if (session.scope !== 'PLATFORM' || !session.user?.isSuperAdmin) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const { status, priority } = body;

    // Validar que el ticket existe
    const existingTicket = await prisma.supportTicket.findUnique({
      where: { id }
    });

    if (!existingTicket) {
      return NextResponse.json(
        { error: 'Ticket no encontrado' },
        { status: 404 }
      );
    }

    // Construir datos de actualización
    const updateData: any = {};
    if (status && ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].includes(status)) {
      updateData.status = status;
    }
    if (priority && ['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(priority)) {
      updateData.priority = priority;
    }

    const ticket = await prisma.supportTicket.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        status: true,
        priority: true,
        updatedAt: true
      }
    });

    return NextResponse.json({
      success: true,
      ticket
    });
  } catch (error) {
    console.error('Error al actualizar ticket:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
