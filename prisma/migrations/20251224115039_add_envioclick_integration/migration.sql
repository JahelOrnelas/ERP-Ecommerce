-- CreateEnum
CREATE TYPE "ShipmentStatus" AS ENUM ('PENDING_PICKUP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'INCIDENCE', 'CANCELLED', 'RETURNED');

-- AlterTable
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "requiresOwnBox" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "hasEnvioClickShipment" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE IF NOT EXISTS "shipping_configs" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "isEnabled" BOOLEAN NOT NULL DEFAULT false,
    "envioClickApiKey" TEXT,
    "pickupCompany" TEXT,
    "pickupRfc" TEXT,
    "pickupFirstName" TEXT,
    "pickupLastName" TEXT,
    "pickupEmail" TEXT,
    "pickupPhone" TEXT,
    "pickupStreet" TEXT,
    "pickupNumber" TEXT,
    "pickupIntNumber" TEXT,
    "pickupSuburb" TEXT,
    "pickupCity" TEXT,
    "pickupState" TEXT,
    "pickupZipCode" TEXT,
    "pickupReferences" TEXT,
    "pickupCrossStreet" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shipping_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "shipping_boxes" (
    "id" TEXT NOT NULL,
    "shippingConfigId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "weight" DECIMAL(10,3) NOT NULL,
    "length" DECIMAL(10,2) NOT NULL,
    "height" DECIMAL(10,2) NOT NULL,
    "width" DECIMAL(10,2) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shipping_boxes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "order_shipments" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "boxId" TEXT,
    "envioClickOrderId" TEXT,
    "idRate" TEXT,
    "myShipmentRef" TEXT,
    "trackingCode" TEXT,
    "carrier" TEXT,
    "carrierProduct" TEXT,
    "status" "ShipmentStatus" NOT NULL DEFAULT 'PENDING_PICKUP',
    "guideUrl" TEXT,
    "guidePdf" TEXT,
    "shippingCost" DECIMAL(10,2) NOT NULL,
    "deliveryDays" INTEGER,
    "events" JSONB,
    "realPickupDate" TIMESTAMP(3),
    "realDeliveryDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "order_shipments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "shipping_configs_tenantId_key" ON "shipping_configs"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "shipping_boxes_shippingConfigId_name_key" ON "shipping_boxes"("shippingConfigId", "name");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "order_shipments_orderId_idx" ON "order_shipments"("orderId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "order_shipments_trackingCode_idx" ON "order_shipments"("trackingCode");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "order_shipments_envioClickOrderId_idx" ON "order_shipments"("envioClickOrderId");

-- AddForeignKey
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'shipping_configs_tenantId_fkey'
    ) THEN
        ALTER TABLE "shipping_configs" ADD CONSTRAINT "shipping_configs_tenantId_fkey" 
        FOREIGN KEY ("tenantId") REFERENCES "online_catalogs"("tenantId") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- AddForeignKey
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'shipping_boxes_shippingConfigId_fkey'
    ) THEN
        ALTER TABLE "shipping_boxes" ADD CONSTRAINT "shipping_boxes_shippingConfigId_fkey" 
        FOREIGN KEY ("shippingConfigId") REFERENCES "shipping_configs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- AddForeignKey
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'order_shipments_orderId_fkey'
    ) THEN
        ALTER TABLE "order_shipments" ADD CONSTRAINT "order_shipments_orderId_fkey" 
        FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- AddForeignKey
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'order_shipments_boxId_fkey'
    ) THEN
        ALTER TABLE "order_shipments" ADD CONSTRAINT "order_shipments_boxId_fkey" 
        FOREIGN KEY ("boxId") REFERENCES "shipping_boxes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

