-- DropIndex (with IF EXISTS to handle cases where index doesn't exist)
DROP INDEX IF EXISTS "public"."idx_suppliers_contact_name_gin";

-- DropIndex
DROP INDEX IF EXISTS "public"."idx_suppliers_email_gin";

-- DropIndex
DROP INDEX IF EXISTS "public"."idx_suppliers_name_gin";

-- DropIndex
DROP INDEX IF EXISTS "public"."idx_suppliers_phone_gin";
