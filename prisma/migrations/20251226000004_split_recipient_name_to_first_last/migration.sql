-- Migración: Dividir recipientName en firstName y lastName
-- Para CustomerAddress y Order (shippingRecipientName -> shippingFirstName, shippingLastName)

-- 1. Agregar nuevas columnas a customer_addresses
ALTER TABLE "customer_addresses" ADD COLUMN IF NOT EXISTS "firstName" TEXT;
ALTER TABLE "customer_addresses" ADD COLUMN IF NOT EXISTS "lastName" TEXT;

-- 2. Migrar datos existentes: dividir recipientName
-- Primera palabra = firstName, resto = lastName
UPDATE "customer_addresses"
SET 
  "firstName" = CASE 
    WHEN "recipientName" IS NOT NULL AND "recipientName" != '' THEN 
      SPLIT_PART(TRIM("recipientName"), ' ', 1)
    ELSE ''
  END,
  "lastName" = CASE 
    WHEN "recipientName" IS NOT NULL AND LENGTH("recipientName") > LENGTH(SPLIT_PART(TRIM("recipientName"), ' ', 1)) THEN
      SUBSTRING(TRIM("recipientName") FROM LENGTH(SPLIT_PART(TRIM("recipientName"), ' ', 1)) + 2)
    ELSE ''
  END
WHERE "firstName" IS NULL OR "lastName" IS NULL;

-- 3. Hacer las columnas NOT NULL (después de migrar datos)
-- Si firstName o lastName están vacíos después de la migración, poner un valor por defecto
UPDATE "customer_addresses"
SET "firstName" = COALESCE(NULLIF("firstName", ''), 'Cliente'),
    "lastName" = COALESCE(NULLIF("lastName", ''), '')
WHERE "firstName" IS NULL OR "firstName" = '' OR "lastName" IS NULL;

ALTER TABLE "customer_addresses" ALTER COLUMN "firstName" SET NOT NULL;
ALTER TABLE "customer_addresses" ALTER COLUMN "lastName" SET NOT NULL;

-- 4. Eliminar columna antigua
ALTER TABLE "customer_addresses" DROP COLUMN IF EXISTS "recipientName";

-- 5. Hacer lo mismo para orders (shippingRecipientName)
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "shippingFirstName" TEXT;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "shippingLastName" TEXT;

-- Migrar datos existentes
UPDATE "orders"
SET 
  "shippingFirstName" = CASE 
    WHEN "shippingRecipientName" IS NOT NULL AND "shippingRecipientName" != '' THEN 
      SPLIT_PART(TRIM("shippingRecipientName"), ' ', 1)
    ELSE NULL
  END,
  "shippingLastName" = CASE 
    WHEN "shippingRecipientName" IS NOT NULL AND LENGTH("shippingRecipientName") > LENGTH(SPLIT_PART(TRIM("shippingRecipientName"), ' ', 1)) THEN
      SUBSTRING(TRIM("shippingRecipientName") FROM LENGTH(SPLIT_PART(TRIM("shippingRecipientName"), ' ', 1)) + 2)
    ELSE NULL
  END
WHERE ("shippingFirstName" IS NULL OR "shippingLastName" IS NULL) AND "shippingRecipientName" IS NOT NULL;

-- Eliminar columna antigua
ALTER TABLE "orders" DROP COLUMN IF EXISTS "shippingRecipientName";

