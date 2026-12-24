ALTER TABLE "series" ADD COLUMN "mangadex_rating" numeric(4, 2);--> statement-breakpoint
ALTER TABLE "series" ADD COLUMN "mangadex_chapter" numeric(7, 2);--> statement-breakpoint
ALTER TABLE "series" ADD COLUMN "mangadex_checked_at" timestamp with time zone;