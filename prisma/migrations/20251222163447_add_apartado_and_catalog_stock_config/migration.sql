-- AlterTable
ALTER TABLE "online_catalogs" ADD COLUMN     "lowStockThreshold" INTEGER NOT NULL DEFAULT 5,
ADD COLUMN     "stockBranchId" TEXT;

-- AlterTable
ALTER TABLE "product_stocks" ADD COLUMN     "apartado" DECIMAL(10,3) NOT NULL DEFAULT 0;

-- AddForeignKey
ALTER TABLE "online_catalogs" ADD CONSTRAINT "online_catalogs_stockBranchId_fkey" FOREIGN KEY ("stockBranchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
