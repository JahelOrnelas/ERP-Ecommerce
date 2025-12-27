-- AlterTable
ALTER TABLE "tenants" ADD COLUMN     "isInTrial" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "trialEndsAt" TIMESTAMP(3);
