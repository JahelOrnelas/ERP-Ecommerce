-- CreateTable
CREATE TABLE "ticket_configurations"
(
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "paperSize" TEXT NOT NULL DEFAULT 'ThermalReceipt58',
  "lineWidth" INTEGER NOT NULL DEFAULT 32,
  "logoUrl" TEXT,
  "businessName" TEXT,
  "businessAddress" TEXT,
  "businessPhone" TEXT,
  "businessEmail" TEXT,
  "footerMessage" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "ticket_configurations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ticket_configurations_tenantId_key" ON "ticket_configurations"("tenantId");

-- AddForeignKey
ALTER TABLE "ticket_configurations"
ADD CONSTRAINT "ticket_configurations_tenantId_fkey"
FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

