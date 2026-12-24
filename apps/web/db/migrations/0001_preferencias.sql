CREATE TABLE "preferences" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"theme" text DEFAULT 'dark' NOT NULL,
	"theme_auto" boolean DEFAULT false NOT NULL,
	"light_from" text DEFAULT '07:00' NOT NULL,
	"dark_from" text DEFAULT '18:00' NOT NULL,
	"theme_manual_until" timestamp with time zone,
	"locale" text DEFAULT 'pt-BR' NOT NULL,
	"notify" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "preferences" ADD CONSTRAINT "preferences_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;