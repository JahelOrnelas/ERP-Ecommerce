import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest, requirePermission } from '@/lib/auth/session';
import { emitCashboxMovementAdded } from '@/lib/sse/database-events';

// POST /api/cashboxes/sessions/[sessionId]/movements - Agregar movimiento
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params;
    const session = await getSessionFromRequest(request);
    if (!session || !session.tenantUserId) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Validar permiso para registrar movimientos de caja
    const permissionError = await requirePermission(request, 'CASHBOX_MOVEMENTS');
    if (permissionError) {
      return NextResponse.json(
        { error: permissionError.error },
        { status: permissionError.status }
      );
    }

    const body = await request.json();
    const { type, amount, concept, note } = body;

    // Validaciones
    const validTypes = ['INGRESO', 'RETIRO', 'GASTO'];
    if (!validTypes.includes(type)) {
      return NextResponse.json(
        { error: 'Tipo de movimiento no válido. Debe ser INGRESO, RETIRO o GASTO' },
        { status: 400 }
      );
    }

    if (!amount || amount <= 0) {
      return NextResponse.json(
        { error: 'El monto debe ser mayor a cero' },
        { status: 400 }
      );
    }

    if (!concept || concept.trim() === '') {
      return NextResponse.json(
        { error: 'El concepto es requerido' },
        { status: 400 }
      );
    }

    // Verificar que la sesión existe y está abierta
    const cashboxSession = await prisma.cashboxSession.findFirst({
      where: {
        id: sessionId,
        tenantId: session.tenantUser!.tenantId,
        status: 'OPEN'
      },
      include: {
        cashbox: true
      }
    });

    if (!cashboxSession) {
      return NextResponse.json(
        { error: 'Sesión no encontrada o ya está cerrada' },
        { status: 404 }
      );
    }

    // Crear el movimiento
    const movement = await prisma.cashMovement.create({
      data: {
        tenantId: session.tenantUser!.tenantId,
        cashboxId: cashboxSession.cashboxId,
        sessionId: sessionId,
        userId: session.tenantUserId,
        type: type,
        amount: amount,
        concept: concept,
        note: note || null
      },
      include: {
        user: {
          select: {
            id: true,
            displayName: true,
            email: true
          }
        }
      }
    });

    // Emitir evento SSE de movimiento agregado
    emitCashboxMovementAdded(session.tenantUser!.tenantId, {
      cashboxId: cashboxSession.cashboxId,
      sessionId: sessionId,
      branchId: cashboxSession.cashbox.branchId,
      userId: session.tenantUserId,
      movementType: type,
      movementAmount: amount,
      movementConcept: concept,
    });

    return NextResponse.json(
      { movement },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error al crear movimiento:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
