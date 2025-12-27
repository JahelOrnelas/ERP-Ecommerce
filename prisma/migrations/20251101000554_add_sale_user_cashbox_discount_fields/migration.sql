-- AlterEnum
ALTER TYPE "SaleStatus" ADD VALUE 'RETURNED';

-- AlterTable
ALTER TABLE "sales" ADD COLUMN     "cashboxSessionId" TEXT,
ADD COLUMN     "discount" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "userId" TEXT;

-- CreateIndex
CREATE INDEX "sales_userId_idx" ON "sales"("userId");

-- CreateIndex
CREATE INDEX "sales_cashboxSessionId_idx" ON "sales"("cashboxSessionId");

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_userId_fkey" FOREIGN KEY ("userId") REFERENCES "tenant_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_cashboxSessionId_fkey" FOREIGN KEY ("cashboxSessionId") REFERENCES "cashbox_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
