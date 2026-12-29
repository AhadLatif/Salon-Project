CREATE INDEX IF NOT EXISTS "idx_branches_location_gist" ON "branches" USING gist ("location");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_branches_name_trgm" ON "branches" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_businesses_name_trgm" ON "businesses" USING gin ("name" gin_trgm_ops);