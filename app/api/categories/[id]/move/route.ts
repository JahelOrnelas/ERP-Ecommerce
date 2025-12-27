import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getSessionFromRequest } from '@/lib/auth/session';
import {
  validateNoCycles,
  validateMaxDepth,
  calculateDepth,
  updateSubtreePaths,
  updateSubtreeDepths,
  rebuildClosureTable,
  updateLeafStatus,
  countDescendants,
} from '@/lib/categories/category-helpers';
import { CATEGORY_MESSAGES } from '@/lib/categories/category-config';

const prisma = new PrismaClient();

// POST /api/categories/[id]/move - Mover categoría a nuevo padre
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const session = await getSessionFromRequest(request);
    if (!session?.tenantUser?.tenantId) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const body = await request.json();
    const { newParentId } = body;

    const tenantId = session.tenantUser.tenantId;

    // Verificar que la categoría existe y pertenece al tenant
    const category = await prisma.category.findFirst({
      where: {
        id: id,
        tenantId,
      },
    });

    if (!category) {
      return NextResponse.json(
        { success: false, error: CATEGORY_MESSAGES.ERROR_NOT_FOUND },
        { status: 404 }
      );
    }

    // Si newParentId es el mismo que el actual, no hacer nada
    if (newParentId === category.parentId) {
      return NextResponse.json(
        { success: false, error: 'La categoría ya está en esa ubicación' },
        { status: 400 }
      );
    }

    // Validar que no se creen ciclos
    const noCycles = await validateNoCycles(id, newParentId);
    if (!noCycles) {
      return NextResponse.json(
        { success: false, error: CATEGORY_MESSAGES.ERROR_CYCLE },
        { status: 400 }
      );
    }

    // Validar profundidad máxima
    if (newParentId) {
      const canMove = await validateMaxDepth(newParentId, tenantId);
      if (!canMove) {
        return NextResponse.json(
          { success: false, error: CATEGORY_MESSAGES.ERROR_MAX_DEPTH },
          { status: 400 }
        );
      }

      // Verificar que el nuevo padre pertenece al tenant
      const newParent = await prisma.category.findFirst({
        where: {
          id: newParentId,
          tenantId,
        },
        include: { _count: { select: { products: true } } },
      });

      if (!newParent) {
        return NextResponse.json(
          { success: false, error: 'La categoría padre no existe' },
          { status: 404 }
        );
      }

      // Verificar que el nuevo padre no tenga productos si es hoja
      if (newParent.isLeaf && newParent._count.products > 0) {
        return NextResponse.json(
          { success: false, error: CATEGORY_MESSAGES.ERROR_PARENT_IS_LEAF_WITH_PRODUCTS },
          { status: 400 }
        );
      }
    }

    const oldParentId = category.parentId;

    // Contar descendientes antes de mover
    const descendantsCount = await countDescendants(id);

    // Actualizar el parentId
    await prisma.category.update({
      where: { id: id },
      data: { parentId: newParentId },
    });

    // Actualizar depths del subárbol
    await updateSubtreeDepths(id);

    // Actualizar paths del subárbol
    await updateSubtreePaths(id);

    // Reconstruir closure table para todo el subárbol
    await rebuildClosureTable(id);

    // Actualizar isLeaf del padre antiguo (si tenía)
    if (oldParentId) {
      await updateLeafStatus(oldParentId);
    }

    // Actualizar isLeaf del nuevo padre (si tiene)
    if (newParentId) {
      await updateLeafStatus(newParentId);
    }

    // Obtener la categoría actualizada
    const updatedCategory = await prisma.category.findUnique({
      where: { id: id },
      include: {
        _count: {
          select: {
            children: true,
            products: true,
          },
        },
      },
    });

    console.log(`[CATEGORY MOVE] User: ${session.tenantUser.id}, Tenant: ${tenantId}, Category: ${id}, OldParent: ${oldParentId}, NewParent: ${newParentId}, AffectedCount: ${descendantsCount + 1}`);

    return NextResponse.json({
      success: true,
      message: `${CATEGORY_MESSAGES.MOVED}. Se actualizaron ${descendantsCount + 1} categorías`,
      category: {
        ...updatedCategory,
        childrenCount: updatedCategory?._count.children || 0,
        productsCount: updatedCategory?._count.products || 0,
        hasChildren: (updatedCategory?._count.children || 0) > 0,
      },
      affectedCount: descendantsCount + 1,
    });
  } catch (error: any) {
    console.error('Error al mover categoría:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al mover categoría' },
      { status: 500 }
    );
  }
}

