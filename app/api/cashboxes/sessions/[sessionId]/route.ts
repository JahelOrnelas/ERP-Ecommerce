import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest, requirePermission } from '@/lib/auth/session';
import {
  Denomination,
  validateDenominations,
  calculateDenominationsTotal
} from '@/lib/cashbox/cashbox-helpers';
import { emitCashboxClosed } from '@/lib/sse/database-events';

// GET /api/cashboxes/sessions/[sessionId] - Obtener sesión con movimientos
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params;
    const session = await getSessionFromRequest(request);
    if (!session || !session.tenantUserId) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const cashboxSession = await prisma.cashboxSession.findFirst({
      where: {
        id: sessionId,
        tenantId: session.tenantUser!.tenantId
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
        },
        movements: {
          include: {
            user: {
              select: {
                id: true,
                displayName: true,
                email: true
              }
            }
          },
          orderBy: {
            createdAt: 'desc'
          }
        }
      }
    });

    if (!cashboxSession) {
      return NextResponse.json(
        { error: 'Sesión no encontrada' },
        { status: 404 }
      );
    }

    // Calcular totales por tipo de movimiento
    const totals = cashboxSession.movements.reduce((acc, movement) => {
      const type = movement.type;
      if (!acc[type]) {
        acc[type] = 0;
      }
      acc[type] += Number(movement.amount);
      return acc;
    }, {} as Record<string, number>);

    // Calcular total esperado
    const expectedAmount = 
      Number(cashboxSession.openingAmount) +
      (totals['INGRESO'] || 0) +
      (totals['VENTA_EFECTIVO'] || 0) -
      (totals['RETIRO'] || 0) -
      (totals['GASTO'] || 0);

    return NextResponse.json({
      session: {
        ...cashboxSession,
        totals,
        expectedAmount
      }
    });
  } catch (error) {
    console.error('Error al obtener sesión:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// PUT /api/cashboxes/sessions/[sessionId] - Cerrar sesión (hacer corte)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params;
    const session = await getSessionFromRequest(request);
    if (!session || !session.tenantUserId) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Validar permiso para cerrar caja
    const permissionError = await requirePermission(request, 'CASHBOX_CLOSE');
    if (permissionError) {
      return NextResponse.json(
        { error: permissionError.error },
        { status: permissionError.status }
      );
    }

    const body = await request.json();
    const { closingAmount, denominations, observations } = body;

    // Verificar que la sesión existe
    const cashboxSession = await prisma.cashboxSession.findFirst({
      where: {
        id: sessionId,
        tenantId: session.tenantUser!.tenantId,
        status: 'OPEN'
      },
      include: {
        movements: true
      }
    });

    if (!cashboxSession) {
      return NextResponse.json(
        { error: 'Sesión no encontrada o ya está cerrada' },
        { status: 404 }
      );
    }

    let finalClosingAmount = 0;
    let closingDenominations = null;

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

      finalClosingAmount = calculateDenominationsTotal(filteredDenominations);
      closingDenominations = filteredDenominations;
    } else {
      // Modo simple (compatibilidad hacia atrás)
      if (closingAmount === undefined || closingAmount === null) {
        return NextResponse.json(
          { error: 'Debe proporcionar un monto de cierre o denominaciones' },
          { status: 400 }
        );
      }

      if (closingAmount < 0) {
        return NextResponse.json(
          { error: 'El monto de cierre debe ser mayor o igual a cero' },
          { status: 400 }
        );
      }

      finalClosingAmount = closingAmount;
    }

    // Calcular totales y monto esperado
    const totals = cashboxSession.movements.reduce((acc, movement) => {
      const type = movement.type;
      if (!acc[type]) {
        acc[type] = 0;
      }
      acc[type] += Number(movement.amount);
      return acc;
    }, {} as Record<string, number>);

    const expectedAmount = 
      Number(cashboxSession.openingAmount) +
      (totals['INGRESO'] || 0) +
      (totals['VENTA_EFECTIVO'] || 0) -
      (totals['RETIRO'] || 0) -
      (totals['GASTO'] || 0);

    const difference = Number(finalClosingAmount) - expectedAmount;

    // Actualizar sesión
    const closedSession = await prisma.cashboxSession.update({
      where: { id: sessionId },
      data: {
        status: 'CLOSED',
        closedAt: new Date(),
        closingAmount: finalClosingAmount,
        closingDenominations: closingDenominations ? closingDenominations : null,
        expectedAmount: expectedAmount,
        difference: difference,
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
        },
        movements: {
          include: {
            user: {
              select: {
                id: true,
                displayName: true,
                email: true
              }
            }
          },
          orderBy: {
            createdAt: 'desc'
          }
        }
      }
    });

    // Emitir evento SSE de caja cerrada
    emitCashboxClosed(session.tenantUser!.tenantId, {
      cashboxId: cashboxSession.cashboxId,
      sessionId: sessionId,
      branchId: closedSession.cashbox.branchId,
      userId: session.tenantUserId,
      amount: finalClosingAmount,
    });

    return NextResponse.json({
      session: {
        ...closedSession,
        totals,
        expectedAmount,
        difference
      }
    });
  } catch (error) {
    console.error('Error al cerrar sesión:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

