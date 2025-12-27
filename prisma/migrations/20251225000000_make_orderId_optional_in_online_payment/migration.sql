-- AlterTable: Hacer orderId opcional en online_payments
-- Esto permite guardar pagos exitosos aunque falle la creación del pedido
-- IMPORTANTE: Esta migración es segura porque:
-- 1. Solo elimina la restricción NOT NULL (no afecta datos existentes)
-- 2. Los datos existentes mantienen sus orderId (no se vuelven null)
-- 3. Solo los nuevos pagos pueden tener orderId null

-- Verificar que no hay datos inconsistentes antes de proceder
DO $$
BEGIN
    -- Verificar que todos los registros existentes tienen orderId
    IF EXISTS (
        SELECT 1 FROM "online_payments" 
        WHERE "orderId" IS NULL 
        AND "paymentStatus" = 'SUCCEEDED'
    ) THEN
        RAISE NOTICE 'Advertencia: Se encontraron pagos exitosos sin orderId. Esto es esperado si se aplicó db push previamente.';
    END IF;
END $$;

-- Hacer orderId opcional (nullable)
ALTER TABLE "online_payments" ALTER COLUMN "orderId" DROP NOT NULL;

-- Agregar columna orderDataJson para guardar datos del pedido en caso de fallo
ALTER TABLE "online_payments" ADD COLUMN IF NOT EXISTS "orderDataJson" JSONB;

-- Crear índice para buscar pagos sin pedido (permite null en orderId)
CREATE INDEX IF NOT EXISTS "online_payments_tenantId_orderId_idx" ON "online_payments"("tenantId", "orderId");

-- Nota: El índice único en orderId sigue funcionando porque PostgreSQL
-- permite múltiples valores NULL en columnas con UNIQUE constraint

