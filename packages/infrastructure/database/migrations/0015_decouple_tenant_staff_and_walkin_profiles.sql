ALTER TABLE "business_customers" DROP CONSTRAINT "chk_bus_customers_contact";--> statement-breakpoint
UPDATE "business_customers" SET "email" = NULL, "phone_number" = NULL WHERE "email" LIKE '%@walkin.internal';--> statement-breakpoint
ALTER TABLE "appointments" ALTER COLUMN "business_customer_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "payment_transactions" ALTER COLUMN "business_customer_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "user_tokens" ALTER COLUMN "user_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "business_members" ALTER COLUMN "user_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "business_members" ADD COLUMN "invited_email" varchar(320);--> statement-breakpoint
UPDATE "business_members" AS bm SET "invited_email" = lower(u."primary_email") FROM "users" AS u WHERE bm."user_id" = u."id" AND bm."status" = 'invited' AND u."primary_email" IS NOT NULL;--> statement-breakpoint
UPDATE "business_members" SET "user_id" = NULL WHERE "user_id" IN (SELECT "id" FROM "users" AS u WHERE u."primary_email" IS NULL OR NOT EXISTS (SELECT 1 FROM "user_auth_providers" AS uap WHERE uap."user_id" = u."id"));--> statement-breakpoint
UPDATE "user_tokens" SET "user_id" = NULL WHERE "user_id" IN (SELECT "id" FROM "users" AS u WHERE u."primary_email" IS NULL OR NOT EXISTS (SELECT 1 FROM "user_auth_providers" AS uap WHERE uap."user_id" = u."id"));--> statement-breakpoint
DELETE FROM "users" AS u WHERE u."primary_email" IS NULL OR NOT EXISTS (SELECT 1 FROM "user_auth_providers" AS uap WHERE uap."user_id" = u."id");--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "primary_email" SET NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_business_member_invited_email" ON "business_members" USING btree ("business_id",lower("invited_email")) WHERE "business_members"."invited_email" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "chk_appointments_walk_in_customer" CHECK ("appointments"."booking_channel" = 'walk_in' OR "appointments"."business_customer_id" IS NOT NULL);