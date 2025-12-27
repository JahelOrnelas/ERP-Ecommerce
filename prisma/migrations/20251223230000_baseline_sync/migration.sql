-- Migración baseline para sincronizar el estado actual de la base de datos
-- Esta migración captura las diferencias entre el historial de migraciones y el estado actual
-- Los siguientes enums y tablas ya existen en la base de datos pero no están en las migraciones anteriores

-- Crear enums si no existen
DO $$ BEGIN
    CREATE TYPE "ConnectAccountStatus" AS ENUM ('PENDING', 'ONBOARDING', 'ACTIVE', 'RESTRICTED', 'DISABLED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "OnlinePaymentStatus" AS ENUM ('PENDING', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'CANCELED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "TransferStatus" AS ENUM ('PENDING', 'SCHEDULED', 'COMPLETED', 'FAILED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "RefundStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Crear tabla platform_config si no existe
CREATE TABLE IF NOT EXISTS "platform_config" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "platform_config_pkey" PRIMARY KEY ("id")
);

-- Crear índice único en key si no existe
CREATE UNIQUE INDEX IF NOT EXISTS "platform_config_key_key" ON "platform_config"("key");

-- Crear tabla stripe_connect_accounts si no existe
CREATE TABLE IF NOT EXISTS "stripe_connect_accounts" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "stripeAccountId" TEXT NOT NULL,
    "accountStatus" "ConnectAccountStatus" NOT NULL DEFAULT 'PENDING',
    "chargesEnabled" BOOLEAN NOT NULL DEFAULT false,
    "payoutsEnabled" BOOLEAN NOT NULL DEFAULT false,
    "detailsSubmitted" BOOLEAN NOT NULL DEFAULT false,
    "onboardingCompleted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stripe_connect_accounts_pkey" PRIMARY KEY ("id")
);

-- Crear índices únicos si no existen
CREATE UNIQUE INDEX IF NOT EXISTS "stripe_connect_accounts_tenantId_key" ON "stripe_connect_accounts"("tenantId");
CREATE UNIQUE INDEX IF NOT EXISTS "stripe_connect_accounts_stripeAccountId_key" ON "stripe_connect_accounts"("stripeAccountId");

-- Crear tabla online_payments si no existe
CREATE TABLE IF NOT EXISTS "online_payments" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "orderPaymentId" TEXT,
    "stripePaymentIntentId" TEXT NOT NULL,
    "stripeChargeId" TEXT,
    "subtotal" DECIMAL(10,2) NOT NULL,
    "tax" DECIMAL(10,2) NOT NULL,
    "shippingCost" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "productTotal" DECIMAL(10,2) NOT NULL,
    "stripeFee" DECIMAL(10,2) NOT NULL,
    "platformFee" DECIMAL(10,2) NOT NULL,
    "totalFees" DECIMAL(10,2) NOT NULL,
    "amountCharged" DECIMAL(10,2) NOT NULL,
    "amountToTransfer" DECIMAL(10,2) NOT NULL,
    "paymentStatus" "OnlinePaymentStatus" NOT NULL DEFAULT 'PENDING',
    "transferStatus" "TransferStatus" NOT NULL DEFAULT 'PENDING',
    "stripeTransferId" TEXT,
    "transferredAt" TIMESTAMP(3),
    "refundStatus" "RefundStatus",
    "refundAmount" DECIMAL(10,2),
    "stripeRefundId" TEXT,
    "refundedAt" TIMESTAMP(3),
    "refundReason" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'MXN',
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "online_payments_pkey" PRIMARY KEY ("id")
);

-- Crear índices si no existen
CREATE UNIQUE INDEX IF NOT EXISTS "online_payments_orderId_key" ON "online_payments"("orderId");
CREATE UNIQUE INDEX IF NOT EXISTS "online_payments_orderPaymentId_key" ON "online_payments"("orderPaymentId");
CREATE UNIQUE INDEX IF NOT EXISTS "online_payments_stripePaymentIntentId_key" ON "online_payments"("stripePaymentIntentId");
CREATE INDEX IF NOT EXISTS "online_payments_stripePaymentIntentId_idx" ON "online_payments"("stripePaymentIntentId");
CREATE INDEX IF NOT EXISTS "online_payments_tenantId_paymentStatus_idx" ON "online_payments"("tenantId", "paymentStatus");
CREATE INDEX IF NOT EXISTS "online_payments_tenantId_transferStatus_idx" ON "online_payments"("tenantId", "transferStatus");

-- Agregar foreign keys si no existen
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'stripe_connect_accounts_tenantId_fkey'
    ) THEN
        ALTER TABLE "stripe_connect_accounts" ADD CONSTRAINT "stripe_connect_accounts_tenantId_fkey" 
        FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'online_payments_tenantId_fkey'
    ) THEN
        ALTER TABLE "online_payments" ADD CONSTRAINT "online_payments_tenantId_fkey" 
        FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'online_payments_orderId_fkey'
    ) THEN
        ALTER TABLE "online_payments" ADD CONSTRAINT "online_payments_orderId_fkey" 
        FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- Agregar foreign key a order_payments solo si la tabla existe
DO $$ 
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'order_payments'
    ) THEN
        IF NOT EXISTS (
            SELECT 1 FROM pg_constraint 
            WHERE conname = 'online_payments_orderPaymentId_fkey'
        ) THEN
            ALTER TABLE "online_payments" ADD CONSTRAINT "online_payments_orderPaymentId_fkey" 
            FOREIGN KEY ("orderPaymentId") REFERENCES "order_payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
        END IF;
    END IF;
END $$;

