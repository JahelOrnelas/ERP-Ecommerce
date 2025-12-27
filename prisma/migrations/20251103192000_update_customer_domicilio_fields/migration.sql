-- AlterTable: Agregar campos detallados de domicilio
-- Mantener address por compatibilidad, se puede eliminar después si es necesario
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'street') THEN
        ALTER TABLE "customers" ADD COLUMN "street" TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'numberExterior') THEN
        ALTER TABLE "customers" ADD COLUMN "numberExterior" TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'numberInterior') THEN
        ALTER TABLE "customers" ADD COLUMN "numberInterior" TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'colony') THEN
        ALTER TABLE "customers" ADD COLUMN "colony" TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'betweenStreets') THEN
        ALTER TABLE "customers" ADD COLUMN "betweenStreets" TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'references') THEN
        ALTER TABLE "customers" ADD COLUMN "references" TEXT;
    END IF;
END $$;

