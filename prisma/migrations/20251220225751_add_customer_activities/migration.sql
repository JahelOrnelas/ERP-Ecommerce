-- CreateEnum
CREATE TYPE "CustomerActivityType" AS ENUM ('PRODUCT_VIEWED', 'PRODUCT_ADDED_TO_CART', 'PRODUCT_REMOVED_FROM_CART', 'SEARCH_PERFORMED');

-- CreateTable
CREATE TABLE "customer_activities" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "activityType" "CustomerActivityType" NOT NULL,
    "productId" TEXT,
    "searchTerm" TEXT,
    "metadata" JSONB,
    "count" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customer_activities_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "customer_activities_customerId_activityType_createdAt_idx" ON "customer_activities"("customerId", "activityType", "createdAt");

-- CreateIndex
CREATE INDEX "customer_activities_customerId_productId_activityType_idx" ON "customer_activities"("customerId", "productId", "activityType");

-- AddForeignKey
ALTER TABLE "customer_activities" ADD CONSTRAINT "customer_activities_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_activities" ADD CONSTRAINT "customer_activities_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;
