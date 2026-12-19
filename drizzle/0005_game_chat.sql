CREATE TABLE "game_chat_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"clerk_user_id" text NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "game_chat_messages_body_check" CHECK (char_length(body) BETWEEN 1 AND 500)
);
--> statement-breakpoint
ALTER TABLE "game_chat_messages" ADD CONSTRAINT "game_chat_messages_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "game_chat_messages_game_created_at_idx" ON "game_chat_messages" USING btree ("game_id","created_at" DESC NULLS FIRST);