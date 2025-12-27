-- AlterTable
ALTER TABLE "subscriptions" ADD COLUMN     "isLifetime" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "tenants" ADD COLUMN     "hasUnlimitedAccess" BOOLEAN NOT NULL DEFAULT false;
