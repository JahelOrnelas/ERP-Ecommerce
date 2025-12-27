import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, getSessionFromRequest, requirePermission } from '@/lib/auth/session';
import { validatePurchasesAccess } from '@/lib/plan-limits/validate-module-access';

// DELETE /api/purchases/[id] - Cancelar compra (cambiar estado a CANCELED y devolver stock)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Validar acceso al módulo de compras
    try {
      await validatePurchasesAccess(tenant.id);
    } catch (error: any) {
      return NextResponse.json(
        { error: error.message || 'El módulo de compras no está disponible en tu plan actual' },
        { status: 403 }
      );
    }

    // Validar permiso para eliminar compras
    const permissionError = await requirePermission(request, 'PURCHASES_DELETE');
    if (permissionError) {
      return NextResponse.json(
        { success: false, error: permissionError.error },
        { status: permissionError.status }
      );
    }

    // Verificar que la compra existe y pertenece al tenant
    const existingPurchase = await prisma.purchase.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
      include: {
        purchaseItems: {
          where: {
            productId: { not: null }, // Solo items con productos (no conceptos libres)
          },
        },
      },
    });

    if (!existingPurchase) {
      return NextResponse.json(
        { success: false, error: 'Compra no encontrada' },
        { status: 404 }
      );
    }

    // Solo permitir cancelar compras con estatus RECEIVED
    if (existingPurchase.status !== 'RECEIVED') {
      return NextResponse.json(
        { 
          success: false, 
          error: `No se puede cancelar una compra con estatus ${existingPurchase.status}. Solo se pueden cancelar compras con estatus Completada.` 
        },
        { status: 400 }
      );
    }

    // Cancelar la compra y devolver el stock en una transacción
    const cancelledPurchase = await prisma.$transaction(async (tx) => {
      // Cambiar estatus a CANCELED
      const cancelled = await tx.purchase.update({
        where: { id },
        data: { status: 'CANCELED' },
        include: {
          supplier: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          branch: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
          user: {
            select: {
              id: true,
              displayName: true,
              email: true,
            },
          },
          purchaseItems: true,
        },
      });

      // Devolver el stock que se sumó al crear la compra
      for (const item of existingPurchase.purchaseItems) {
        if (item.productId) {
          const quantity = parseFloat(item.qty.toString());

          // Buscar el stock del producto en la sucursal de la compra
          const existingStock = await tx.productStock.findFirst({
            where: {
              productId: item.productId,
              branchId: existingPurchase.branchId,
              tenantId: tenant.id,
            },
          });

          if (existingStock) {
            // Restar la cantidad del stock (devolver lo que se sumó)
            const newStock = parseFloat(existingStock.stock.toString()) - quantity;

            // Actualizar el stock (no permitir stock negativo)
            if (newStock >= 0) {
              await tx.productStock.update({
                where: {
                  id: existingStock.id,
                },
                data: {
                  stock: newStock,
                },
              });
            } else {
              // Si el stock sería negativo, establecerlo en 0
              // Esto puede pasar si el stock se vendió después de la compra
              await tx.productStock.update({
                where: {
                  id: existingStock.id,
                },
                data: {
                  stock: 0,
                },
              });
            }
          }
          // Si no existe el stock, no hay nada que devolver
        }
      }

      return cancelled;
    });

    return NextResponse.json({
      success: true,
      purchase: cancelledPurchase,
      message: 'Compra cancelada exitosamente. El stock ha sido devuelto.',
    });
  } catch (error) {
    console.error('Error al cancelar compra:', error);
    return NextResponse.json(
      { success: false, error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

