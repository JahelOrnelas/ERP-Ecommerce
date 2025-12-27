-- CreateEnum
CREATE TYPE "LimitType" AS ENUM ('NUMERIC', 'BOOLEAN', 'STRING');

-- AlterTable
ALTER TABLE "plans" ADD COLUMN     "benefits" JSONB,
ADD COLUMN     "description" TEXT,
ADD COLUMN     "displayOrder" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "tag" TEXT;

-- CreateTable
CREATE TABLE "plan_limits" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "type" "LimitType" NOT NULL,
    "category" TEXT NOT NULL,
    "defaultValue" TEXT NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "plan_limits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_limit_values" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "limitId" TEXT NOT NULL,
    "value" TEXT NOT NULL,

    CONSTRAINT "plan_limit_values_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "plan_limits_code_key" ON "plan_limits"("code");

-- CreateIndex
CREATE UNIQUE INDEX "plan_limit_values_planId_limitId_key" ON "plan_limit_values"("planId", "limitId");

-- AddForeignKey
ALTER TABLE "plan_limit_values" ADD CONSTRAINT "plan_limit_values_planId_fkey" FOREIGN KEY ("planId") REFERENCES "plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_limit_values" ADD CONSTRAINT "plan_limit_values_limitId_fkey" FOREIGN KEY ("limitId") REFERENCES "plan_limits"("id") ON DELETE CASCADE ON UPDATE CASCADE;
