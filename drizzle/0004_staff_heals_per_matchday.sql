ALTER TABLE "clubs" ADD COLUMN "staff_heals_window" text;--> statement-breakpoint
ALTER TABLE "clubs" ADD COLUMN "staff_heals_used" integer DEFAULT 0 NOT NULL;