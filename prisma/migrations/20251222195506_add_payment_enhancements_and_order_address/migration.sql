-- CreateEnum
CREATE TYPE "OrderPaymentStatus" AS ENUM ('PENDING', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'CANCELLED', 'REFUNDED');

-- CreateTable
CREATE TABLE IF NOT EXISTS "order_payments" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "saleId" TEXT,
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'MXN',
    "status" "OrderPaymentStatus" NOT NULL DEFAULT 'PENDING',
    "paymentMethod" TEXT,
    "stripePaymentIntentId" TEXT,
    "stripeChargeId" TEXT,
    "stripeCustomerId" TEXT,
    "metadata" JSONB,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "order_payments_pkey" PRIMARY KEY ("id")
);

-- Add shipping fields to orders table
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "shippingRecipientName" TEXT;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "shippingPhone" TEXT;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "shippingStreet" TEXT;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "shippingNumberExterior" TEXT;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "shippingNumberInterior" TEXT;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "shippingColony" TEXT;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "shippingCity" TEXT;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "shippingState" TEXT;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "shippingPostalCode" TEXT;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "shippingReferences" TEXT;

-- Add saleId to orders table
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "saleId" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "order_payments_tenantId_status_idx" ON "order_payments"("tenantId", "status");
CREATE INDEX IF NOT EXISTS "order_payments_customerId_idx" ON "order_payments"("customerId");
CREATE INDEX IF NOT EXISTS "order_payments_stripePaymentIntentId_idx" ON "order_payments"("stripePaymentIntentId");
CREATE INDEX IF NOT EXISTS "orders_saleId_idx" ON "orders"("saleId");

-- CreateUniqueIndex
CREATE UNIQUE INDEX IF NOT EXISTS "order_payments_orderId_key" ON "order_payments"("orderId");
CREATE UNIQUE INDEX IF NOT EXISTS "order_payments_saleId_key" ON "order_payments"("saleId");
CREATE UNIQUE INDEX IF NOT EXISTS "order_payments_stripePaymentIntentId_key" ON "order_payments"("stripePaymentIntentId");
CREATE UNIQUE INDEX IF NOT EXISTS "orders_saleId_key" ON "orders"("saleId");

-- AddForeignKey
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'order_payments_tenantId_fkey'
    ) THEN
        ALTER TABLE "order_payments" ADD CONSTRAINT "order_payments_tenantId_fkey" 
        FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'order_payments_orderId_fkey'
    ) THEN
        ALTER TABLE "order_payments" ADD CONSTRAINT "order_payments_orderId_fkey" 
        FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'order_payments_customerId_fkey'
    ) THEN
        ALTER TABLE "order_payments" ADD CONSTRAINT "order_payments_customerId_fkey" 
        FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'order_payments_saleId_fkey'
    ) THEN
        ALTER TABLE "order_payments" ADD CONSTRAINT "order_payments_saleId_fkey" 
        FOREIGN KEY ("saleId") REFERENCES "sales"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'orders_saleId_fkey'
    ) THEN
        ALTER TABLE "orders" ADD CONSTRAINT "orders_saleId_fkey" 
        FOREIGN KEY ("saleId") REFERENCES "sales"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

