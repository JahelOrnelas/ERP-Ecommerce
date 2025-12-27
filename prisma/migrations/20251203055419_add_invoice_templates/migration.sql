-- CreateTable
CREATE TABLE "invoice_templates" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "layoutVariant" TEXT NOT NULL DEFAULT 'classic',
    "primaryColor" TEXT NOT NULL DEFAULT '#000000',
    "logoUrl" TEXT,
    "fontFamily" TEXT NOT NULL DEFAULT 'Arial',
    "fontSizeHeader" INTEGER NOT NULL DEFAULT 14,
    "fontSizeBody" INTEGER NOT NULL DEFAULT 10,
    "textAlignment" TEXT NOT NULL DEFAULT 'left',
    "config" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "invoice_templates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "invoice_templates_tenantId_isDefault_idx" ON "invoice_templates"("tenantId", "isDefault");

-- CreateIndex
CREATE INDEX "invoice_templates_tenantId_idx" ON "invoice_templates"("tenantId");

-- AddForeignKey
ALTER TABLE "invoice_templates" ADD CONSTRAINT "invoice_templates_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
