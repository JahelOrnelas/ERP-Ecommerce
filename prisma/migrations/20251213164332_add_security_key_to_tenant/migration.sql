/*
  Warnings:

  - A unique constraint covering the columns `[securityKey]` on the table `tenants` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "tenants" ADD COLUMN     "securityKey" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "tenants_securityKey_key" ON "tenants"("securityKey");
