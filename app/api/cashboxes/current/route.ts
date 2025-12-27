import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest } from '@/lib/auth/session';
import { getActiveBranchFromSession } from '@/lib/auth/branch-context';

// GET /api/cashboxes/current - Obtener caja actual del usuario según sucursal activa
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || !session.tenantUserId) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Obtener sucursal activa
    const activeBranch = await getActiveBranchFromSession(session);
    if (!activeBranch) {
      return NextResponse.json(
        { error: 'No hay sucursal activa' },
        { status: 400 }
      );
    }

    // Buscar caja asignada al usuario en la sucursal activa
    const cashboxUser = await prisma.cashboxUser.findFirst({
      where: {
        tenantUserId: session.tenantUserId,
        cashbox: {
          branchId: activeBranch.id,
          tenantId: session.tenantUser!.tenantId
        }
      },
      include: {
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

    // Si no hay caja asignada, buscar la caja por defecto de la sucursal
    if (!cashboxUser) {
      const defaultCashbox = await prisma.cashbox.findFirst({
        where: {
          branchId: activeBranch.id,
          tenantId: session.tenantUser!.tenantId,
          isDefault: true
        },
        include: {
          branch: {
            select: {
              id: true,
              name: true,
              code: true
            }
          }
        }
      });

      if (!defaultCashbox) {
        return NextResponse.json(
          { error: 'No hay caja asignada para esta sucursal' },
          { status: 404 }
        );
      }

      // Buscar sesión activa del usuario en la caja por defecto
      const activeSession = await prisma.cashboxSession.findFirst({
        where: {
          cashboxId: defaultCashbox.id,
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
          movements: {
            orderBy: {
              createdAt: 'desc'
            },
            take: 50 // Últimos 50 movimientos
          }
        },
        orderBy: {
          openedAt: 'desc'
        }
      });

      return NextResponse.json({
        cashbox: defaultCashbox,
        isAssigned: false,
        activeSession: activeSession || null
      });
    }

    // Buscar sesión activa del usuario en esta caja
    const activeSession = await prisma.cashboxSession.findFirst({
      where: {
        cashboxId: cashboxUser.cashboxId,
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
        movements: {
          orderBy: {
            createdAt: 'desc'
          },
          take: 50 // Últimos 50 movimientos
        }
      },
      orderBy: {
        openedAt: 'desc'
      }
    });

    // También buscar si hay sesiones abiertas en otras cajas del usuario (para diagnóstico)
    const otherOpenSessions = await prisma.cashboxSession.findMany({
      where: {
        userId: session.tenantUserId,
        status: 'OPEN',
        cashboxId: {
          not: {
            equals: cashboxUser.cashboxId
          }
        }
      },
      include: {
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
      take: 10
    });

    return NextResponse.json({
      cashbox: cashboxUser.cashbox,
      isAssigned: true,
      activeSession: activeSession || null,
      // Incluir información sobre otras sesiones abiertas para diagnóstico
      otherOpenSessions: otherOpenSessions.length > 0 ? otherOpenSessions : undefined
    });
  } catch (error) {
    console.error('Error al obtener caja actual:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

