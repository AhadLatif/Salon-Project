ALTER TABLE "review_responses" ADD COLUMN "responder_name" text;--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN "author_user_id" uuid;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_author_user_id_users_id_fk" FOREIGN KEY ("author_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;