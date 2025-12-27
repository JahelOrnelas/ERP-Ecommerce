-- CreateEnum
CREATE TYPE "StampCreditStatus" AS ENUM ('ACTIVE', 'EXHAUSTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "StampSource" AS ENUM ('PLAN', 'PURCHASED');

-- CreateTable
CREATE TABLE "stamp_packages" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "stripePriceId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stamp_packages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stamp_credits" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "packageId" TEXT,
    "quantity" INTEGER NOT NULL,
    "used" INTEGER NOT NULL DEFAULT 0,
    "purchasedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "stripePaymentId" TEXT,
    "status" "StampCreditStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stamp_credits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stamp_consumptions" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "creditId" TEXT,
    "consumedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "periodMonth" INTEGER NOT NULL,
    "periodYear" INTEGER NOT NULL,
    "source" "StampSource" NOT NULL,

    CONSTRAINT "stamp_consumptions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "stamp_packages_stripePriceId_key" ON "stamp_packages"("stripePriceId");

-- CreateIndex
CREATE INDEX "stamp_packages_isActive_displayOrder_idx" ON "stamp_packages"("isActive", "displayOrder");

-- CreateIndex
CREATE UNIQUE INDEX "stamp_credits_stripePaymentId_key" ON "stamp_credits"("stripePaymentId");

-- CreateIndex
CREATE INDEX "stamp_credits_tenantId_status_idx" ON "stamp_credits"("tenantId", "status");

-- CreateIndex
CREATE INDEX "stamp_credits_tenantId_purchasedAt_idx" ON "stamp_credits"("tenantId", "purchasedAt");

-- CreateIndex
CREATE UNIQUE INDEX "stamp_consumptions_invoiceId_key" ON "stamp_consumptions"("invoiceId");

-- CreateIndex
CREATE INDEX "stamp_consumptions_tenantId_periodYear_periodMonth_idx" ON "stamp_consumptions"("tenantId", "periodYear", "periodMonth");

-- CreateIndex
CREATE INDEX "stamp_consumptions_creditId_idx" ON "stamp_consumptions"("creditId");

-- CreateIndex
CREATE UNIQUE INDEX "stamp_consumptions_tenantId_invoiceId_key" ON "stamp_consumptions"("tenantId", "invoiceId");

-- AddForeignKey
ALTER TABLE "stamp_credits" ADD CONSTRAINT "stamp_credits_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stamp_credits" ADD CONSTRAINT "stamp_credits_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "stamp_packages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stamp_consumptions" ADD CONSTRAINT "stamp_consumptions_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stamp_consumptions" ADD CONSTRAINT "stamp_consumptions_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stamp_consumptions" ADD CONSTRAINT "stamp_consumptions_creditId_fkey" FOREIGN KEY ("creditId") REFERENCES "stamp_credits"("id") ON DELETE SET NULL ON UPDATE CASCADE;
