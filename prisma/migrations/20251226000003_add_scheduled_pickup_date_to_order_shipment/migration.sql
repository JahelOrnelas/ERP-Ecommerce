-- AlterTable: Add scheduledPickupDate to order_shipments
ALTER TABLE "order_shipments" ADD COLUMN IF NOT EXISTS "scheduledPickupDate" TIMESTAMP(3);

