-- CreateTable
CREATE TABLE "code_verification_attempts" (
    "id" TEXT NOT NULL,
    "ipAddress" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "attemptCount" INTEGER NOT NULL DEFAULT 1,
    "firstAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "blockedUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "code_verification_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "code_verification_attempts_ipAddress_idx" ON "code_verification_attempts"("ipAddress");

-- CreateIndex
CREATE INDEX "code_verification_attempts_email_idx" ON "code_verification_attempts"("email");

-- CreateIndex
CREATE INDEX "code_verification_attempts_blockedUntil_idx" ON "code_verification_attempts"("blockedUntil");

-- CreateIndex
CREATE UNIQUE INDEX "code_verification_attempts_ipAddress_email_key" ON "code_verification_attempts"("ipAddress", "email");
