-- 1. Extensión para búsqueda difusa
CREATE EXTENSION
IF NOT EXISTS pg_trgm;

-- 2. Índice GIN para búsquedas fuzzy por nombre
CREATE INDEX
IF NOT EXISTS idx_products_name_gin
ON products
USING GIN
("name" gin_trgm_ops);

-- 3. Índice GIN para descripción
CREATE INDEX
IF NOT EXISTS idx_products_description_gin
ON products
USING GIN
("description" gin_trgm_ops);

-- 4. Índice GIN para SKU
CREATE INDEX
IF NOT EXISTS idx_products_sku_gin
ON products
USING GIN
("sku" gin_trgm_ops);

-- 5. Índice compuesto para queries típicas (filtros por tenant, online, activo, soft delete)
-- Usa nombres camelCase porque así Prisma creó las columnas
CREATE INDEX
IF NOT EXISTS idx_products_online_active
ON products
("tenantId", "includeOnline", "isActive", "deletedAt");

-- 6. Índice parcial (solo productos no borrados) por categoría
CREATE INDEX
IF NOT EXISTS idx_products_category_online
ON products
("tenantId", "categoryId", "includeOnline", "isActive")
WHERE "deletedAt" IS NULL;
