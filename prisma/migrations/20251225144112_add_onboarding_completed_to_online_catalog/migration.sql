-- DropForeignKey
ALTER TABLE "public"."online_payments" DROP CONSTRAINT "online_payments_orderId_fkey";

-- DropForeignKey
ALTER TABLE "public"."shipping_configs" DROP CONSTRAINT "shipping_configs_tenantId_fkey";

-- DropIndex
DROP INDEX "public"."shipping_boxes_shippingConfigId_name_key";

-- AlterTable
ALTER TABLE "online_catalogs" ADD COLUMN     "onboardingCompleted" BOOLEAN NOT NULL DEFAULT false;

-- AddForeignKey
ALTER TABLE "online_payments" ADD CONSTRAINT "online_payments_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipping_configs" ADD CONSTRAINT "shipping_configs_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "online_catalogs"("tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;
