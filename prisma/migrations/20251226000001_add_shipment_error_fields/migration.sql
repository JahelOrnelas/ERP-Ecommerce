-- AlterEnum: Agregar estados FAILED y PENDING_RETRY al enum ShipmentStatus
ALTER TYPE "ShipmentStatus" ADD VALUE IF NOT EXISTS 'FAILED';
ALTER TYPE "ShipmentStatus" ADD VALUE IF NOT EXISTS 'PENDING_RETRY';

-- AlterTable: Agregar campos de error y reintento a order_shipments
ALTER TABLE "order_shipments" ADD COLUMN IF NOT EXISTS "errorMessage" TEXT;
ALTER TABLE "order_shipments" ADD COLUMN IF NOT EXISTS "retryCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "order_shipments" ADD COLUMN IF NOT EXISTS "lastRetryAt" TIMESTAMP(3);

