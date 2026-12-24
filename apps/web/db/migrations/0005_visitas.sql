CREATE TABLE "visits" (
	"reader" text NOT NULL,
	"series_id" uuid NOT NULL,
	"day" date NOT NULL,
	CONSTRAINT "visits_reader_series_id_day_pk" PRIMARY KEY("reader","series_id","day")
);
--> statement-breakpoint
ALTER TABLE "visits" ADD CONSTRAINT "visits_series_id_series_id_fk" FOREIGN KEY ("series_id") REFERENCES "public"."series"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "visits_day_series_id_idx" ON "visits" USING btree ("day","series_id");