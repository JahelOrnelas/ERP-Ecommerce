import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest } from '@/lib/auth/session';

// POST /api/admin/support/tickets/[id]/responses - Responder a un ticket
export async function POST(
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
    const { message, imageUrl } = body;

    // Validaciones
    if (!message || !message.trim()) {
      return NextResponse.json(
        { error: 'El mensaje es requerido' },
        { status: 400 }
      );
    }

    // Verificar que el ticket existe
    const ticket = await prisma.supportTicket.findUnique({
      where: { id },
      select: {
        id: true,
        status: true
      }
    });

    if (!ticket) {
      return NextResponse.json(
        { error: 'Ticket no encontrado' },
        { status: 404 }
      );
    }

    // Crear la respuesta
    const response = await prisma.supportTicketResponse.create({
      data: {
        ticketId: id,
        adminUserId: session.userId, // ID del superadmin
        message: message.trim(),
        imageUrl: imageUrl || null
      },
      select: {
        id: true,
        message: true,
        imageUrl: true,
        adminUserId: true,
        createdAt: true
      }
    });

    // Si el ticket estaba cerrado o resuelto, cambiarlo a IN_PROGRESS
    if (ticket.status === 'CLOSED' || ticket.status === 'RESOLVED') {
      await prisma.supportTicket.update({
        where: { id },
        data: { status: 'IN_PROGRESS' }
      });
    }

    return NextResponse.json({
      success: true,
      response
    });
  } catch (error) {
    console.error('Error al responder ticket:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
