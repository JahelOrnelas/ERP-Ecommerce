import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, getSessionFromRequest } from '@/lib/auth/session';

export async function POST(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const session = await getSessionFromRequest(request);
    const userId = session?.tenantUserId || null;

    const body = await request.json();
    const { module, screen, operation, subject, description, imageUrl } = body;

    // Validaciones
    if (!module || !module.trim()) {
      return NextResponse.json(
        { error: 'El módulo es requerido' },
        { status: 400 }
      );
    }

    if (!subject || !subject.trim()) {
      return NextResponse.json(
        { error: 'El asunto es requerido' },
        { status: 400 }
      );
    }

    if (!description || !description.trim()) {
      return NextResponse.json(
        { error: 'La descripción es requerida' },
        { status: 400 }
      );
    }

    // Crear ticket
    const ticket = await prisma.supportTicket.create({
      data: {
        tenantId: tenant.id,
        userId: userId,
        module: module.trim(),
        screen: screen?.trim() || null,
        operation: operation?.trim() || null,
        subject: subject.trim(),
        description: description.trim(),
        imageUrl: imageUrl || null,
        status: 'OPEN',
        priority: 'MEDIUM'
      }
    });

    return NextResponse.json({
      success: true,
      ticket: {
        id: ticket.id,
        subject: ticket.subject,
        status: ticket.status,
        createdAt: ticket.createdAt
      }
    });
  } catch (error) {
    console.error('Error al crear ticket de soporte:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const session = await getSessionFromRequest(request);
    const userId = session?.tenantUserId || null;

    // Solo obtener tickets del usuario actual
    const tickets = await prisma.supportTicket.findMany({
      where: {
        tenantId: tenant.id,
        userId: userId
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

    return NextResponse.json({
      success: true,
      tickets
    });
  } catch (error) {
    console.error('Error al obtener tickets de soporte:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
