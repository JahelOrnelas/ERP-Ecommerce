/*
  Warnings:

  - Added the required column `fecha` to the `invoices` table without a default value. This is not possible if the table is not empty.
  - Added the required column `lugarExpedicion` to the `invoices` table without a default value. This is not possible if the table is not empty.
  - Added the required column `subtotal` to the `invoices` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "TaxType" AS ENUM ('TRASLADO', 'RETENCION');

-- AlterTable
ALTER TABLE "invoice_templates" ALTER COLUMN "layoutVariant" SET DEFAULT 'classic-vertical';

-- AlterTable
ALTER TABLE "invoices" ADD COLUMN     "cadenaOriginal" TEXT,
ADD COLUMN     "condicionesPago" TEXT,
ADD COLUMN     "descuento" DECIMAL(18,6),
ADD COLUMN     "exportacion" TEXT,
ADD COLUMN     "fecha" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "fechaTimbrado" TIMESTAMP(3),
ADD COLUMN     "formaPago" TEXT,
ADD COLUMN     "lugarExpedicion" TEXT NOT NULL,
ADD COLUMN     "metodoPago" TEXT,
ADD COLUMN     "moneda" TEXT NOT NULL DEFAULT 'MXN',
ADD COLUMN     "noCertificadoEmisor" TEXT,
ADD COLUMN     "noCertificadoSAT" TEXT,
ADD COLUMN     "qrCodeBase64" TEXT,
ADD COLUMN     "selloDigital" TEXT,
ADD COLUMN     "selloSAT" TEXT,
ADD COLUMN     "subtotal" DECIMAL(18,6) NOT NULL,
ADD COLUMN     "tipoCambio" DECIMAL(10,6),
ADD COLUMN     "totalConLetra" TEXT;

-- AlterTable
ALTER TABLE "tenant_emitters" ADD COLUMN     "correo" TEXT,
ADD COLUMN     "nombreComercial" TEXT,
ADD COLUMN     "telefono" TEXT;

-- CreateTable
CREATE TABLE "invoice_receptors" (
    "id" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "rfc" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "regimenFiscal" TEXT NOT NULL,
    "usoCFDI" TEXT NOT NULL,
    "domicilioFiscal" TEXT NOT NULL,
    "calle" TEXT,
    "numeroExterior" TEXT,
    "numeroInterior" TEXT,
    "colonia" TEXT,
    "municipio" TEXT,
    "estado" TEXT,
    "codigoPostal" TEXT,
    "pais" TEXT DEFAULT 'México',
    "correo" TEXT,
    "telefono" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "invoice_receptors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice_concepts" (
    "id" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "claveProdServ" TEXT NOT NULL,
    "noIdentificacion" TEXT,
    "cantidad" DECIMAL(18,6) NOT NULL,
    "claveUnidad" TEXT NOT NULL,
    "unidad" TEXT,
    "descripcion" TEXT NOT NULL,
    "valorUnitario" DECIMAL(18,6) NOT NULL,
    "importe" DECIMAL(18,6) NOT NULL,
    "descuento" DECIMAL(18,6),
    "objetoImp" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "invoice_concepts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice_concept_taxes" (
    "id" TEXT NOT NULL,
    "conceptId" TEXT NOT NULL,
    "tipo" "TaxType" NOT NULL,
    "base" DECIMAL(18,6) NOT NULL,
    "impuesto" TEXT NOT NULL,
    "tipoFactor" TEXT NOT NULL,
    "tasaOCuota" TEXT,
    "importe" DECIMAL(18,6),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "invoice_concept_taxes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice_related_cfdis" (
    "id" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "tipoRelacion" TEXT NOT NULL,
    "uuid" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invoice_related_cfdis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice_global_data" (
    "id" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "periodicidad" TEXT NOT NULL,
    "meses" TEXT NOT NULL,
    "anio" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "invoice_global_data_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "invoice_receptors_invoiceId_key" ON "invoice_receptors"("invoiceId");

-- CreateIndex
CREATE INDEX "invoice_receptors_invoiceId_idx" ON "invoice_receptors"("invoiceId");

-- CreateIndex
CREATE INDEX "invoice_concepts_invoiceId_position_idx" ON "invoice_concepts"("invoiceId", "position");

-- CreateIndex
CREATE INDEX "invoice_concept_taxes_conceptId_idx" ON "invoice_concept_taxes"("conceptId");

-- CreateIndex
CREATE INDEX "invoice_related_cfdis_invoiceId_idx" ON "invoice_related_cfdis"("invoiceId");

-- CreateIndex
CREATE UNIQUE INDEX "invoice_global_data_invoiceId_key" ON "invoice_global_data"("invoiceId");

-- CreateIndex
CREATE INDEX "invoice_global_data_invoiceId_idx" ON "invoice_global_data"("invoiceId");

-- AddForeignKey
ALTER TABLE "invoice_receptors" ADD CONSTRAINT "invoice_receptors_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_concepts" ADD CONSTRAINT "invoice_concepts_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_concept_taxes" ADD CONSTRAINT "invoice_concept_taxes_conceptId_fkey" FOREIGN KEY ("conceptId") REFERENCES "invoice_concepts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_related_cfdis" ADD CONSTRAINT "invoice_related_cfdis_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_global_data" ADD CONSTRAINT "invoice_global_data_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;
