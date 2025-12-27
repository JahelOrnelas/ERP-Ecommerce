-- AlterTable
ALTER TABLE "cashbox_sessions" ADD COLUMN     "closingDenominations" JSONB,
ADD COLUMN     "openingDenominations" JSONB;
