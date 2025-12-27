-- Remove envioClickApiKey column from shipping_configs table
-- La API key ahora se obtiene de la variable de entorno ENVIOCLICK_API_KEY

ALTER TABLE "shipping_configs" DROP COLUMN IF EXISTS "envioClickApiKey";

