-- DropIndex
DROP INDEX "public"."idx_products_description_gin";

-- DropIndex
DROP INDEX "public"."idx_products_name_gin";

-- DropIndex
DROP INDEX "public"."idx_products_online_active";

-- DropIndex
DROP INDEX "public"."idx_products_sku_gin";

-- AlterTable
ALTER TABLE "cashboxes" ADD COLUMN     "isDefault" BOOLEAN NOT NULL DEFAULT false;
