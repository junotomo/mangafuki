ALTER TABLE "series" ADD COLUMN "left_to_right" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "series" ADD COLUMN "credits" text;--> statement-breakpoint
ALTER TABLE "series" ADD COLUMN "source_url" text;--> statement-breakpoint
ALTER TABLE "series" ADD COLUMN "license_url" text;