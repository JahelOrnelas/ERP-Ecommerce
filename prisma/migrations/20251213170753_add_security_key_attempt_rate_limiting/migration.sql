-- CreateTable
CREATE TABLE "security_key_attempts" (
    "id" TEXT NOT NULL,
    "ipAddress" TEXT NOT NULL,
    "attemptCount" INTEGER NOT NULL DEFAULT 1,
    "firstAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "blockedUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "security_key_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "security_key_attempts_ipAddress_idx" ON "security_key_attempts"("ipAddress");

-- CreateIndex
CREATE INDEX "security_key_attempts_blockedUntil_idx" ON "security_key_attempts"("blockedUntil");

-- CreateIndex
CREATE UNIQUE INDEX "security_key_attempts_ipAddress_key" ON "security_key_attempts"("ipAddress");
