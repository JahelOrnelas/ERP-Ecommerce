import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest, requirePermission } from '@/lib/auth/session';
import {
  Denomination,
  validateDenominations,
  calculateDenominationsTotal
} from '@/lib/cashbox/cashbox-helpers';
import { emitCashboxOpened } from '@/lib/sse/database-events';

// POST /api/cashboxes/[id]/sessions - Abrir sesión de caja
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await getSessionFromRequest(request);
    if (!session || !session.tenantUserId) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Validar permiso para abrir caja
    const permissionError = await requirePermission(request, 'CASHBOX_OPEN');
    if (permissionError) {
      return NextResponse.json(
        { error: permissionError.error },
        { status: permissionError.status }
      );
    }

    const body = await request.json();
    const { openingAmount, denominations, observations } = body;

    let finalOpeningAmount = 0;
    let openingDenominations = null;

    // Manejar ambos formatos: modo simple o modo denominaciones
    if (denominations && Array.isArray(denominations)) {
      // Modo denominaciones
      const filteredDenominations = denominations.filter(
        (d: Denomination) => d.quantity > 0
      ) as Denomination[];

      if (filteredDenominations.length === 0) {
        return NextResponse.json(
          { error: 'Debe ingresar al menos una denominación con cantidad mayor a cero' },
          { status: 400 }
        );
      }

      const validation = validateDenominations(filteredDenominations);
      if (!validation.valid) {
        return NextResponse.json(
          { error: validation.error || 'Las denominaciones no son válidas' },
          { status: 400 }
        );
      }

      finalOpeningAmount = calculateDenominationsTotal(filteredDenominations);
      openingDenominations = filteredDenominations;
    } else {
      // Modo simple (compatibilidad hacia atrás)
      if (openingAmount === undefined || openingAmount === null) {
        return NextResponse.json(
          { error: 'Debe proporcionar un monto inicial o denominaciones' },
          { status: 400 }
        );
      }

      if (openingAmount < 0) {
        return NextResponse.json(
          { error: 'El monto inicial debe ser mayor o igual a cero' },
          { status: 400 }
        );
      }

      finalOpeningAmount = openingAmount;
    }

    // Verificar que la caja existe y pertenece al tenant
    const cashbox = await prisma.cashbox.findFirst({
      where: {
        id,
        tenantId: session.tenantUser!.tenantId
      }
    });

    if (!cashbox) {
      return NextResponse.json(
        { error: 'Caja no encontrada' },
        { status: 404 }
      );
    }

    // Verificar que el usuario tenga una sesión abierta en esta caja
    const existingSession = await prisma.cashboxSession.findFirst({
      where: {
        cashboxId: id,
        userId: session.tenantUserId,
        status: 'OPEN'
      },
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
        }
      },
      orderBy: {
        openedAt: 'desc'
      }
    });

    if (existingSession) {
      // Retornar la sesión existente en lugar de solo un error
      // Esto permite al frontend mostrar la sesión existente o cerrarla
      return NextResponse.json(
        { 
          error: 'Ya tienes una sesión abierta en esta caja',
          existingSession: existingSession,
          sessionId: existingSession.id
        },
        { status: 400 }
      );
    }

    // Verificar permisos (opcional, se puede hacer más estricto)
    const cashboxUser = await prisma.cashboxUser.findFirst({
      where: {
        cashboxId: id,
        tenantUserId: session.tenantUserId
      }
    });

    // Crear la sesión
    const newSession = await prisma.cashboxSession.create({
      data: {
        tenantId: session.tenantUser!.tenantId,
        cashboxId: id,
        userId: session.tenantUserId,
        status: 'OPEN',
        openingAmount: finalOpeningAmount,
        openingDenominations: openingDenominations ? openingDenominations : null,
        observations: observations || null
      },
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
        }
      }
    });

    // Crear movimiento de apertura
    await prisma.cashMovement.create({
      data: {
        tenantId: session.tenantUser!.tenantId,
        cashboxId: id,
        sessionId: newSession.id,
        userId: session.tenantUserId,
        type: 'APERTURA',
        amount: finalOpeningAmount,
        concept: 'Apertura de caja',
        note: observations || null
      }
    });

    // Emitir evento SSE de caja abierta
    emitCashboxOpened(session.tenantUser!.tenantId, {
      cashboxId: id,
      sessionId: newSession.id,
      branchId: cashbox.branchId,
      userId: session.tenantUserId,
      amount: finalOpeningAmount,
    });

    return NextResponse.json(
      { session: newSession },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error al abrir sesión:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

