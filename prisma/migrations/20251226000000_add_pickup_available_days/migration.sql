-- AlterTable: Agregar campo pickupAvailableDays a shipping_configs
-- Días disponibles para recolección (0=Domingo, 1=Lunes, ..., 6=Sábado)
-- Por defecto: Lunes a Viernes [1, 2, 3, 4, 5]
ALTER TABLE "shipping_configs" ADD COLUMN IF NOT EXISTS "pickupAvailableDays" INTEGER[] DEFAULT ARRAY[1, 2, 3, 4, 5]::INTEGER[];

