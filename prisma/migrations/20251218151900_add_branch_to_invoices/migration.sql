/*
  Warnings:

  - Added the required column `branchId` to the `invoices` table without a default value. This is not possible if the table is not empty.

*/
-- Step 1: Add column as nullable first
ALTER TABLE "invoices" ADD COLUMN     "branchId" TEXT;

-- Step 2: Update existing invoices with branchId from associated sale, or default branch
UPDATE "invoices" i
SET "branchId"
= COALESCE
(
  (SELECT s."branchId"
FROM "sales" s
WHERE s."id" = i."saleId")
,
(SELECT b."id"
FROM "branches" b
WHERE b."tenantId" = i."tenantId" AND b."isDefault" = true
LIMIT 1)
)
WHERE "branchId" IS NULL;

-- Step 3: Make column NOT NULL (should be safe now as all rows have been updated)
ALTER TABLE "invoices" ALTER COLUMN "branchId"
SET
NOT NULL;

-- CreateIndex
CREATE INDEX "invoices_tenantId_branchId_idx" ON "invoices"("tenantId", "branchId");

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id")
ON DELETE RESTRICT ON
UPDATE CASCADE;
