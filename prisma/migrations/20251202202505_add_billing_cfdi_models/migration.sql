-- CreateEnum
CREATE TYPE "InvoiceStatus" AS ENUM ('ACTIVE', 'CANCELLED', 'PENDING_CANCEL');

-- CreateTable
CREATE TABLE "tenant_billing_configs" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "isEnabled" BOOLEAN NOT NULL DEFAULT false,
    "pacProvider" TEXT NOT NULL DEFAULT 'facturaloplus',
    "pacApiKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenant_billing_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_emitters" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "billingConfigId" TEXT NOT NULL,
    "rfc" TEXT NOT NULL,
    "razonSocial" TEXT NOT NULL,
    "regimenFiscal" TEXT NOT NULL,
    "domicilioFiscal" TEXT NOT NULL,
    "cerPem" TEXT,
    "keyPem" TEXT,
    "noCertificado" TEXT,
    "certValidFrom" TIMESTAMP(3),
    "certValidTo" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenant_emitters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoices" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "emitterId" TEXT NOT NULL,
    "saleId" TEXT,
    "uuid" TEXT NOT NULL,
    "serie" TEXT,
    "folio" TEXT,
    "tipoComprobante" TEXT NOT NULL,
    "rfcReceptor" TEXT NOT NULL,
    "nombreReceptor" TEXT NOT NULL,
    "total" DECIMAL(18,6) NOT NULL,
    "xmlBase64" TEXT NOT NULL,
    "pdfBase64" TEXT,
    "status" "InvoiceStatus" NOT NULL DEFAULT 'ACTIVE',
    "cancelledAt" TIMESTAMP(3),
    "cancelMotivo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "invoices_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tenant_billing_configs_tenantId_key" ON "tenant_billing_configs"("tenantId");

-- CreateIndex
CREATE INDEX "tenant_emitters_tenantId_isActive_idx" ON "tenant_emitters"("tenantId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_emitters_tenantId_rfc_key" ON "tenant_emitters"("tenantId", "rfc");

-- CreateIndex
CREATE UNIQUE INDEX "invoices_saleId_key" ON "invoices"("saleId");

-- CreateIndex
CREATE UNIQUE INDEX "invoices_uuid_key" ON "invoices"("uuid");

-- CreateIndex
CREATE INDEX "invoices_tenantId_uuid_idx" ON "invoices"("tenantId", "uuid");

-- CreateIndex
CREATE INDEX "invoices_tenantId_rfcReceptor_idx" ON "invoices"("tenantId", "rfcReceptor");

-- CreateIndex
CREATE INDEX "invoices_tenantId_createdAt_idx" ON "invoices"("tenantId", "createdAt");

-- AddForeignKey
ALTER TABLE "tenant_billing_configs" ADD CONSTRAINT "tenant_billing_configs_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_emitters" ADD CONSTRAINT "tenant_emitters_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_emitters" ADD CONSTRAINT "tenant_emitters_billingConfigId_fkey" FOREIGN KEY ("billingConfigId") REFERENCES "tenant_billing_configs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_emitterId_fkey" FOREIGN KEY ("emitterId") REFERENCES "tenant_emitters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sales"("id") ON DELETE SET NULL ON UPDATE CASCADE;
