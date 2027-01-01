CREATE TYPE "public"."branch_media_purpose" AS ENUM('cover_image', 'gallery_image');--> statement-breakpoint
CREATE TYPE "public"."business_media_purpose" AS ENUM('logo');--> statement-breakpoint
CREATE TABLE "branch_media" (
	"business_id" uuid NOT NULL,
	"branch_id" uuid NOT NULL,
	"media_file_id" uuid NOT NULL,
	"purpose" "branch_media_purpose" NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "branch_media_branch_id_media_file_id_pk" PRIMARY KEY("branch_id","media_file_id"),
	CONSTRAINT "chk_branch_media_sort_order" CHECK ("branch_media"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "business_media" (
	"business_id" uuid NOT NULL,
	"media_file_id" uuid NOT NULL,
	"purpose" "business_media_purpose" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "business_media_business_id_purpose_pk" PRIMARY KEY("business_id","purpose")
);
--> statement-breakpoint
ALTER TABLE "branch_media" ADD CONSTRAINT "branch_media_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "branch_media" ADD CONSTRAINT "fk_branch_media_branch_tenant" FOREIGN KEY ("business_id","branch_id") REFERENCES "public"."branches"("business_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "branch_media" ADD CONSTRAINT "fk_branch_media_file_tenant" FOREIGN KEY ("business_id","media_file_id") REFERENCES "public"."media_files"("business_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_media" ADD CONSTRAINT "business_media_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_media" ADD CONSTRAINT "fk_business_media_file_tenant" FOREIGN KEY ("business_id","media_file_id") REFERENCES "public"."media_files"("business_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_branch_media_business" ON "branch_media" USING btree ("business_id");--> statement-breakpoint
CREATE INDEX "idx_branch_media_branch_order" ON "branch_media" USING btree ("branch_id","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_branch_media_primary" ON "branch_media" USING btree ("branch_id") WHERE "branch_media"."is_primary" = true;--> statement-breakpoint
CREATE INDEX "idx_business_media_file" ON "business_media" USING btree ("media_file_id");--> statement-breakpoint
ALTER TABLE "staff_members" ADD CONSTRAINT "fk_staff_avatar_media_tenant" FOREIGN KEY ("business_id","avatar_media_id") REFERENCES "public"."media_files"("business_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_service_media_primary" ON "service_media" USING btree ("service_id") WHERE "service_media"."is_primary" = true;--> statement-breakpoint
CREATE INDEX "idx_staff_members_avatar_media" ON "staff_members" USING btree ("business_id","avatar_media_id");--> statement-breakpoint
ALTER TABLE "media_files" ADD CONSTRAINT "chk_media_files_file_size" CHECK ("media_files"."file_size_bytes" > 0);--> statement-breakpoint
ALTER TABLE "media_files" ADD CONSTRAINT "chk_media_files_storage_key" CHECK (length(trim("media_files"."storage_key")) > 0);--> statement-breakpoint
ALTER TABLE "service_media" ADD CONSTRAINT "chk_service_media_sort_order" CHECK ("service_media"."sort_order" IS NULL OR "service_media"."sort_order" >= 0);