-- CreateEnum
CREATE TYPE "FolioModule" AS ENUM ('SALES', 'INVOICES', 'PURCHASES', 'ORDERS');

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "folio" TEXT,
ADD COLUMN     "serie" TEXT;

-- AlterTable
ALTER TABLE "purchases" ADD COLUMN     "folio" TEXT,
ADD COLUMN     "serie" TEXT;

-- AlterTable
ALTER TABLE "sales" ADD COLUMN     "folio" TEXT,
ADD COLUMN     "serie" TEXT;

-- CreateTable
CREATE TABLE "folio_series" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "branchId" TEXT,
    "module" "FolioModule" NOT NULL,
    "serie" TEXT NOT NULL,
    "currentNumber" INTEGER NOT NULL DEFAULT 0,
    "isPreferred" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "folio_series_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "folio_series_tenantId_module_isPreferred_idx" ON "folio_series"("tenantId", "module", "isPreferred");

-- CreateIndex
CREATE INDEX "folio_series_tenantId_branchId_module_idx" ON "folio_series"("tenantId", "branchId", "module");

-- CreateIndex
CREATE UNIQUE INDEX "folio_series_tenantId_branchId_module_serie_key" ON "folio_series"("tenantId", "branchId", "module", "serie");

-- AddForeignKey
ALTER TABLE "folio_series" ADD CONSTRAINT "folio_series_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folio_series" ADD CONSTRAINT "folio_series_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
