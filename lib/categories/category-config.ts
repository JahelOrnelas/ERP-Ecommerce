// Configuración de categorías

export const MAX_CATEGORY_DEPTH = 4;

export const CATEGORY_VALIDATION = {
  NAME_MIN_LENGTH: 2,
  NAME_MAX_LENGTH: 100,
  SLUG_MAX_LENGTH: 150,
  PATH_MAX_LENGTH: 500,
};

export const CATEGORY_MESSAGES = {
  CREATED: 'Categoría creada exitosamente',
  UPDATED: 'Categoría actualizada exitosamente',
  DELETED: 'Categoría eliminada exitosamente',
  MOVED: 'Categoría movida exitosamente',
  REORDERED: 'Categorías reordenadas exitosamente',

  ERROR_MAX_DEPTH: `No puedes crear más niveles (máximo ${MAX_CATEGORY_DEPTH})`,
  ERROR_HAS_CHILDREN: 'No puedes eliminar una categoría con subcategorías',
  ERROR_CYCLE: 'No puedes mover una categoría a sus propios descendientes',
  ERROR_NOT_FOUND: 'Categoría no encontrada',
  ERROR_NAME_REQUIRED: 'El nombre es requerido',
  ERROR_NAME_TOO_SHORT: `El nombre debe tener al menos ${CATEGORY_VALIDATION.NAME_MIN_LENGTH} caracteres`,
  ERROR_NAME_TOO_LONG: `El nombre no puede exceder ${CATEGORY_VALIDATION.NAME_MAX_LENGTH} caracteres`,
  ERROR_PARENT_IS_LEAF_WITH_PRODUCTS: 'No puedes agregar subcategorías a una categoría que tiene productos asignados',
};

