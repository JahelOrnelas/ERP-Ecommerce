import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getSessionFromRequest, requirePermission } from '@/lib/auth/session';
import {
  generateSlug,
  calculatePath,
  calculateDepth,
  validateMaxDepth,
  rebuildClosureTable,
  updateLeafStatus,
  getNextPosition,
} from '@/lib/categories/category-helpers';
import { CATEGORY_MESSAGES, CATEGORY_VALIDATION } from '@/lib/categories/category-config';
import { checkNumericLimit } from '@/lib/plan-limits/check-limits';

const prisma = new PrismaClient();

// GET /api/categories - Listar categorías raíz o todas
export async function GET(request: NextRequest) {
  try {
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

    const { searchParams } = new URL(request.url);
    const rootOnly = searchParams.get('rootOnly') === 'true';

    const where: any = {
      tenantId: tenantId,
    };

    if (rootOnly) {
      where.parentId = null;
    }

    const categories = await prisma.category.findMany({
      where,
      orderBy: [{ position: 'asc' }, { name: 'asc' }],
      include: {
        _count: {
          select: {
            children: true,
            products: true,
          },
        },
      },
    });

    const categoriesWithMetadata = categories.map((cat) => ({
      ...cat,
      childrenCount: cat._count.children,
      productsCount: cat._count.products,
      hasChildren: cat._count.children > 0,
    }));

    return NextResponse.json({
      success: true,
      categories: categoriesWithMetadata,
    });
  } catch (error: any) {
    console.error('Error al listar categorías:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al listar categorías' },
      { status: 500 }
    );
  }
}

// POST /api/categories - Crear nueva categoría
export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    let tenantId;

    if (!session?.tenantUser?.tenantId) {
      return NextResponse.json({ error: 'No autorizado - sesión requerida' }, { status: 401 });
    }
    tenantId = session.tenantUser.tenantId;

    // Validar permiso para crear categorías
    const permissionError = await requirePermission(request, 'CATEGORIES_CREATE');
    if (permissionError) {
      return NextResponse.json(
        { success: false, error: permissionError.error },
        { status: permissionError.status }
      );
    }

    const body = await request.json();
    const { name, parentId } = body;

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

    // Validar límite de categorías del plan
    const currentCategoriesCount = await prisma.category.count({
      where: {
        tenantId
      }
    });

    const limitCheck = await checkNumericLimit(tenantId, 'MAX_CATEGORIES', currentCategoriesCount);
    if (!limitCheck.allowed) {
      return NextResponse.json(
        { success: false, error: limitCheck.error || 'Has alcanzado el límite de categorías de tu plan' },
        { status: 403 }
      );
    }

    // Validar profundidad máxima
    if (parentId) {
      const canCreate = await validateMaxDepth(parentId, tenantId);
      if (!canCreate) {
        return NextResponse.json(
          { success: false, error: CATEGORY_MESSAGES.ERROR_MAX_DEPTH },
          { status: 400 }
        );
      }

      // Verificar que el padre no tenga productos (si es hoja)
      const parent = await prisma.category.findUnique({
        where: { id: parentId },
        include: { _count: { select: { products: true } } },
      });

      if (parent && parent.isLeaf && parent._count.products > 0) {
        return NextResponse.json(
          { success: false, error: CATEGORY_MESSAGES.ERROR_PARENT_IS_LEAF_WITH_PRODUCTS },
          { status: 400 }
        );
      }
    }

    // Generar slug único
    const slug = await generateSlug(name.trim(), tenantId, parentId || null);

    // Calcular depth
    const depth = await calculateDepth(parentId || null);

    // Obtener la siguiente posición
    const position = await getNextPosition(tenantId, parentId || null);

    // Crear la categoría
    const category = await prisma.category.create({
      data: {
        tenantId,
        name: name.trim(),
        slug,
        parentId: parentId || null,
        depth,
        path: slug, // Se actualizará después
        position,
        isLeaf: true,
      },
    });

    // Actualizar el path
    const path = await calculatePath(category.id);
    await prisma.category.update({
      where: { id: category.id },
      data: { path },
    });

    // Reconstruir la tabla de closure
    await rebuildClosureTable(category.id);

    // Si tiene padre, actualizar su estado isLeaf
    if (parentId) {
      await updateLeafStatus(parentId);
    }

    // Obtener la categoría completa con metadatos
    const createdCategory = await prisma.category.findUnique({
      where: { id: category.id },
      include: {
        _count: {
          select: {
            children: true,
            products: true,
          },
        },
      },
    });

    console.log(`[CATEGORY CREATE] User: ${session?.tenantUser?.id || 'anonymous'}, Tenant: ${tenantId}, Category: ${createdCategory?.id}, Name: ${name}`);

    return NextResponse.json(
      {
        success: true,
        message: CATEGORY_MESSAGES.CREATED,
        category: {
          ...createdCategory,
          childrenCount: createdCategory?._count.children || 0,
          productsCount: createdCategory?._count.products || 0,
          hasChildren: (createdCategory?._count.children || 0) > 0,
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Error al crear categoría:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al crear categoría' },
      { status: 500 }
    );
  }
}

