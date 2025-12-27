import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getSessionFromRequest, requirePermission } from '@/lib/auth/session';
import {
  generateSlug,
  updateSubtreePaths,
  hasChildren,
  countDirectProducts,
} from '@/lib/categories/category-helpers';
import { CATEGORY_MESSAGES, CATEGORY_VALIDATION } from '@/lib/categories/category-config';

const prisma = new PrismaClient();

// GET /api/categories/[id] - Obtener una categoría específica
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const session = await getSessionFromRequest(request);
    let tenantId;

    if (!session?.tenantUser?.tenantId) {
      return NextResponse.json({ error: 'No autorizado - sesión requerida' }, { status: 401 });
    }
    tenantId = session.tenantUser.tenantId;

    // Validar permiso para ver categorías
    const permissionError = await requirePermission(request, 'CATEGORIES_VIEW');
    if (permissionError) {
      return NextResponse.json(
        { success: false, error: permissionError.error },
        { status: permissionError.status }
      );
    }

    const category = await prisma.category.findFirst({
      where: {
        id: id,
        tenantId: tenantId,
      },
      include: {
        parent: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        _count: {
          select: {
            children: true,
            products: true,
          },
        },
      },
    });

    if (!category) {
      return NextResponse.json(
        { success: false, error: CATEGORY_MESSAGES.ERROR_NOT_FOUND },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      category: {
        ...category,
        childrenCount: category._count.children,
        productsCount: category._count.products,
        hasChildren: category._count.children > 0,
      },
    });
  } catch (error: any) {
    console.error('Error al obtener categoría:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al obtener categoría' },
      { status: 500 }
    );
  }
}

// PUT /api/categories/[id] - Actualizar categoría
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const session = await getSessionFromRequest(request);
    let tenantId;

    if (!session?.tenantUser?.tenantId) {
      return NextResponse.json({ error: 'No autorizado - sesión requerida' }, { status: 401 });
    }
    tenantId = session.tenantUser.tenantId;

    // Validar permiso para editar categorías
    const permissionError = await requirePermission(request, 'CATEGORIES_EDIT');
    if (permissionError) {
      return NextResponse.json(
        { success: false, error: permissionError.error },
        { status: permissionError.status }
      );
    }

    const body = await request.json();
    const { name, imageUrl } = body;

    // Validaciones
    if (!name || name.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: CATEGORY_MESSAGES.ERROR_NAME_REQUIRED },
        { status: 400 }
      );
    }

    if (name.trim().length < CATEGORY_VALIDATION.NAME_MIN_LENGTH) {
      return NextResponse.json(
        { success: false, error: CATEGORY_MESSAGES.ERROR_NAME_TOO_SHORT },
        { status: 400 }
      );
    }

    if (name.trim().length > CATEGORY_VALIDATION.NAME_MAX_LENGTH) {
      return NextResponse.json(
        { success: false, error: CATEGORY_MESSAGES.ERROR_NAME_TOO_LONG },
        { status: 400 }
      );
    }

    // tenantId ya está definido arriba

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

    // Si el nombre cambió, generar nuevo slug
    let slug = category.slug;
    if (name.trim() !== category.name) {
      slug = await generateSlug(name.trim(), tenantId, category.parentId);
    }

    // Preparar datos de actualización
    const updateData: any = {
      name: name.trim(),
      slug,
    };

    // Si se proporciona imageUrl, añadirlo (puede ser null para eliminar)
    if (imageUrl !== undefined) {
      updateData.imageUrl = imageUrl || null;
      
      // Si se está actualizando la imagen y había una anterior, eliminar el archivo
      if (imageUrl && category.imageUrl && category.imageUrl !== imageUrl) {
        try {
          const { promises: fs } = await import('fs');
          const path = await import('path');
          const oldImagePath = path.join(process.cwd(), 'public', category.imageUrl);
          await fs.unlink(oldImagePath).catch(() => {
            // Ignorar error si el archivo no existe
          });
        } catch (error) {
          console.error('Error al eliminar imagen anterior:', error);
          // No fallar la actualización si no se puede eliminar el archivo
        }
      }
    }

    // Actualizar la categoría
    const updatedCategory = await prisma.category.update({
      where: { id: id },
      data: updateData,
    });

    // Si el slug cambió, actualizar paths del subárbol
    if (slug !== category.slug) {
      await updateSubtreePaths(id);
    }

    // Obtener la categoría actualizada con metadatos
    const categoryWithMetadata = await prisma.category.findUnique({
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

    console.log(`[CATEGORY UPDATE] User: ${session.tenantUser.id}, Tenant: ${tenantId}, Category: ${id}, NewName: ${name}`);

    return NextResponse.json({
      success: true,
      message: CATEGORY_MESSAGES.UPDATED,
      category: {
        ...categoryWithMetadata,
        childrenCount: categoryWithMetadata?._count.children || 0,
        productsCount: categoryWithMetadata?._count.products || 0,
        hasChildren: (categoryWithMetadata?._count.children || 0) > 0,
      },
    });
  } catch (error: any) {
    console.error('Error al actualizar categoría:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al actualizar categoría' },
      { status: 500 }
    );
  }
}

// DELETE /api/categories/[id] - Eliminar categoría
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const session = await getSessionFromRequest(request);
    let tenantId;

    if (!session?.tenantUser?.tenantId) {
      return NextResponse.json({ error: 'No autorizado - sesión requerida' }, { status: 401 });
    }
    tenantId = session.tenantUser.tenantId;

    // Validar permiso para eliminar categorías
    const permissionError = await requirePermission(request, 'CATEGORIES_DELETE');
    if (permissionError) {
      return NextResponse.json(
        { success: false, error: permissionError.error },
        { status: permissionError.status }
      );
    }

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

    // Verificar si tiene hijos (para mostrar advertencia pero permitir eliminación)
    const hasChildrenFlag = await hasChildren(id);
    const childrenCount = await prisma.category.count({
      where: { parentId: id, tenantId },
    });

    // Obtener productos antes de eliminar (incluyendo descendientes)
    const allDescendants = await prisma.categoryClosure.findMany({
      where: { ancestorId: id },
      select: { descendantId: true },
    });

    const allCategoryIds = allDescendants.map(c => c.descendantId);
    const productsCount = await prisma.product.count({
      where: { categoryId: { in: allCategoryIds }, tenantId },
    });

    // Desvincular productos (quedarán sin categoría)
    if (productsCount > 0) {
      await prisma.product.updateMany({
        where: { categoryId: { in: allCategoryIds }, tenantId },
        data: { categoryId: null },
      });
    }

    const parentId = category.parentId;

    // Eliminar la categoría y todas sus subcategorías (cascade eliminará las entradas de closure)
    await prisma.category.deleteMany({
      where: { id: { in: allCategoryIds }, tenantId },
    });

    // Si tenía padre, actualizar su estado isLeaf
    if (parentId) {
      const { updateLeafStatus } = await import('@/lib/categories/category-helpers');
      await updateLeafStatus(parentId);
    }

    return NextResponse.json({
      success: true,
      message: `${CATEGORY_MESSAGES.DELETED}. Se eliminaron ${allCategoryIds.length} categorías y se afectaron ${productsCount} productos.`,
      categoriesDeleted: allCategoryIds.length,
      productsAffected: productsCount,
    });
  } catch (error: any) {
    console.error('Error al eliminar categoría:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al eliminar categoría' },
      { status: 500 }
    );
  }
}

