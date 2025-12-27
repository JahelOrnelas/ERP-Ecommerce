-- AlterTable: Agregar campo arrivalDate a order_shipments
-- Este campo almacena la fecha estimada de llegada/entrega del envío
ALTER TABLE "order_shipments" ADD COLUMN IF NOT EXISTS "arrivalDate" TIMESTAMP(3);

