ALTER TABLE "series" ADD COLUMN "authors" text;--> statement-breakpoint
ALTER TABLE "series" ADD COLUMN "genres" text[] DEFAULT '{}' NOT NULL;