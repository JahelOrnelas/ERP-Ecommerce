import { PrismaClient } from '@prisma/client';
import { MAX_CATEGORY_DEPTH } from './category-config';

const prisma = new PrismaClient();

/**
 * Genera un slug único a partir del nombre de la categoría
 */
export function generateSlugFromName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Remover acentos
    .replace(/[^a-z0-9\s-]/g, '') // Remover caracteres especiales
    .replace(/\s+/g, '-') // Espacios a guiones
    .replace(/-+/g, '-') // Múltiples guiones a uno solo
    .replace(/^-|-$/g, ''); // Remover guiones al inicio y final
}

/**
 * Genera un slug único para una categoría, asegurando que no exista duplicado
 */
export async function generateSlug(
  name: string,
  tenantId: string,
  parentId: string | null
): Promise<string> {
  const baseSlug = generateSlugFromName(name);
  let slug = baseSlug;
  let counter = 1;

  // Verificar si el slug ya existe para este tenant y parent
  while (true) {
    const existing = await prisma.category.findFirst({
      where: {
        tenantId,
        slug,
        parentId,
      },
    });

    if (!existing) {
      break;
    }

    slug = `${baseSlug}-${counter}`;
    counter++;
  }

  return slug;
}

/**
 * Calcula el path completo de una categoría
 */
export async function calculatePath(categoryId: string): Promise<string> {
  const category = await prisma.category.findUnique({
    where: { id: categoryId },
    include: { parent: true },
  });

  if (!category) {
    throw new Error('Categoría no encontrada');
  }

  if (!category.parentId || !category.parent) {
    return category.slug;
  }

  const parentPath = await calculatePath(category.parentId);
  return `${parentPath}/${category.slug}`;
}

/**
 * Calcula el depth de una categoría basado en su padre
 */
export async function calculateDepth(parentId: string | null): Promise<number> {
  if (!parentId) {
    return 0;
  }

  const parent = await prisma.category.findUnique({
    where: { id: parentId },
    select: { depth: true },
  });

  if (!parent) {
    throw new Error('Categoría padre no encontrada');
  }

  return parent.depth + 1;
}

/**
 * Valida que no se exceda la profundidad máxima
 */
export async function validateMaxDepth(
  parentId: string | null,
  tenantId: string
): Promise<boolean> {
  if (!parentId) {
    return true; // Categoría raíz
  }

  const parent = await prisma.category.findUnique({
    where: { id: parentId },
    select: { depth: true, tenantId: true },
  });

  if (!parent) {
    throw new Error('Categoría padre no encontrada');
  }

  if (parent.tenantId !== tenantId) {
    throw new Error('La categoría padre no pertenece al mismo tenant');
  }

  return parent.depth < MAX_CATEGORY_DEPTH - 1;
}

/**
 * Valida que no se creen ciclos al mover una categoría
 */
export async function validateNoCycles(
  categoryId: string,
  newParentId: string | null
): Promise<boolean> {
  if (!newParentId) {
    return true; // Mover a raíz no puede crear ciclos
  }

  if (categoryId === newParentId) {
    return false; // No puede ser su propio padre
  }

  // Verificar si newParentId es un descendiente de categoryId
  const isDescendant = await prisma.categoryClosure.findFirst({
    where: {
      ancestorId: categoryId,
      descendantId: newParentId,
    },
  });

  return !isDescendant;
}

/**
 * Actualiza los paths de todo el subárbol de una categoría
 */
export async function updateSubtreePaths(categoryId: string): Promise<number> {
  const category = await prisma.category.findUnique({
    where: { id: categoryId },
    select: { id: true, slug: true, parentId: true },
  });

  if (!category) {
    throw new Error('Categoría no encontrada');
  }

  // Calcular el nuevo path
  const newPath = await calculatePath(categoryId);

  // Actualizar la categoría actual
  await prisma.category.update({
    where: { id: categoryId },
    data: { path: newPath },
  });

  // Obtener todos los descendientes directos
  const children = await prisma.category.findMany({
    where: { parentId: categoryId },
    select: { id: true },
  });

  let updatedCount = 1;

  // Recursivamente actualizar los hijos
  for (const child of children) {
    updatedCount += await updateSubtreePaths(child.id);
  }

  return updatedCount;
}

/**
 * Actualiza los depths de todo el subárbol de una categoría
 */
export async function updateSubtreeDepths(categoryId: string): Promise<number> {
  const category = await prisma.category.findUnique({
    where: { id: categoryId },
    select: { id: true, parentId: true },
  });

  if (!category) {
    throw new Error('Categoría no encontrada');
  }

  // Calcular el nuevo depth
  const newDepth = await calculateDepth(category.parentId);

  // Actualizar la categoría actual
  await prisma.category.update({
    where: { id: categoryId },
    data: { depth: newDepth },
  });

  // Obtener todos los descendientes directos
  const children = await prisma.category.findMany({
    where: { parentId: categoryId },
    select: { id: true },
  });

  let updatedCount = 1;

  // Recursivamente actualizar los hijos
  for (const child of children) {
    updatedCount += await updateSubtreeDepths(child.id);
  }

  return updatedCount;
}

/**
 * Reconstruye la tabla de closure para una categoría y sus descendientes
 */
export async function rebuildClosureTable(categoryId: string): Promise<void> {
  // Eliminar todas las entradas de closure relacionadas con esta categoría como descendiente
  await prisma.categoryClosure.deleteMany({
    where: { descendantId: categoryId },
  });

  // Agregar entrada para la categoría misma (depth 0)
  await prisma.categoryClosure.create({
    data: {
      ancestorId: categoryId,
      descendantId: categoryId,
      depth: 0,
    },
  });

  // Obtener la categoría
  const category = await prisma.category.findUnique({
    where: { id: categoryId },
    select: { parentId: true },
  });

  if (!category) {
    throw new Error('Categoría no encontrada');
  }

  // Si tiene padre, copiar todas las entradas del padre y agregar depth + 1
  if (category.parentId) {
    const parentClosures = await prisma.categoryClosure.findMany({
      where: { descendantId: category.parentId },
    });

    for (const closure of parentClosures) {
      await prisma.categoryClosure.create({
        data: {
          ancestorId: closure.ancestorId,
          descendantId: categoryId,
          depth: closure.depth + 1,
        },
      });
    }
  }

  // Reconstruir recursivamente para todos los hijos
  const children = await prisma.category.findMany({
    where: { parentId: categoryId },
    select: { id: true },
  });

  for (const child of children) {
    await rebuildClosureTable(child.id);
  }
}

/**
 * Actualiza el estado isLeaf de una categoría
 */
export async function updateLeafStatus(categoryId: string): Promise<void> {
  const childrenCount = await prisma.category.count({
    where: { parentId: categoryId },
  });

  await prisma.category.update({
    where: { id: categoryId },
    data: { isLeaf: childrenCount === 0 },
  });
}

/**
 * Obtiene la próxima posición para una nueva categoría hermana
 */
export async function getNextPosition(
  tenantId: string,
  parentId: string | null
): Promise<number> {
  const maxPosition = await prisma.category.findFirst({
    where: {
      tenantId,
      parentId,
    },
    orderBy: { position: 'desc' },
    select: { position: true },
  });

  return maxPosition ? maxPosition.position + 1 : 0;
}

/**
 * Cuenta los descendientes totales de una categoría
 */
export async function countDescendants(categoryId: string): Promise<number> {
  const count = await prisma.categoryClosure.count({
    where: {
      ancestorId: categoryId,
      depth: { gt: 0 }, // Excluir la relación consigo misma
    },
  });

  return count;
}

/**
 * Cuenta los productos asignados directamente a una categoría
 */
export async function countDirectProducts(categoryId: string): Promise<number> {
  return await prisma.product.count({
    where: { categoryId },
  });
}

/**
 * Cuenta los productos totales incluyendo descendientes
 */
export async function countTotalProducts(categoryId: string): Promise<number> {
  // Obtener todas las categorías descendientes (incluyendo la actual)
  const closures = await prisma.categoryClosure.findMany({
    where: { ancestorId: categoryId },
    select: { descendantId: true },
  });

  const categoryIds = closures.map((c) => c.descendantId);

  return await prisma.product.count({
    where: {
      categoryId: { in: categoryIds },
    },
  });
}

/**
 * Verifica si una categoría tiene hijos
 */
export async function hasChildren(categoryId: string): Promise<boolean> {
  const count = await prisma.category.count({
    where: { parentId: categoryId },
  });

  return count > 0;
}

/**
 * Obtiene los breadcrumbs (ancestros) de una categoría
 */
export async function getBreadcrumbs(categoryId: string) {
  const closures = await prisma.categoryClosure.findMany({
    where: { descendantId: categoryId },
    include: {
      ancestor: {
        select: {
          id: true,
          name: true,
          slug: true,
          depth: true,
        },
      },
    },
    orderBy: { depth: 'desc' },
  });

  return closures.map((c) => c.ancestor);
}

