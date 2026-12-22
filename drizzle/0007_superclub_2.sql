CREATE TABLE "club_season_goals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"club_id" uuid NOT NULL,
	"season_number" integer NOT NULL,
	"kind" text NOT NULL,
	"option_id" text NOT NULL,
	"target_rank" integer,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	CONSTRAINT "club_season_goals_club_season_kind_key" UNIQUE("club_id","season_number","kind"),
	CONSTRAINT "club_season_goals_kind_check" CHECK (kind = ANY (ARRAY['board'::text, 'sponsor'::text])),
	CONSTRAINT "club_season_goals_status_check" CHECK (status = ANY (ARRAY['open'::text, 'met'::text, 'failed'::text]))
);
--> statement-breakpoint
CREATE TABLE "contract_bids" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"listing_id" uuid NOT NULL,
	"club_id" uuid NOT NULL,
	"amount" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contract_bids_listing_club_key" UNIQUE("listing_id","club_id"),
	CONSTRAINT "contract_bids_amount_check" CHECK (amount >= 0)
);
--> statement-breakpoint
CREATE TABLE "contract_listings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"season_number" integer NOT NULL,
	"player_id" uuid NOT NULL,
	"from_club_id" uuid,
	"player_state" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"minimum_bid" bigint NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"winning_club_id" uuid,
	"price" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	CONSTRAINT "contract_listings_game_season_player_key" UNIQUE("game_id","season_number","player_id"),
	CONSTRAINT "contract_listings_status_check" CHECK (status = ANY (ARRAY['open'::text, 'sold'::text, 'unsold'::text]))
);
--> statement-breakpoint
CREATE TABLE "player_choice_offers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"club_id" uuid NOT NULL,
	"season_number" integer NOT NULL,
	"kind" text NOT NULL,
	"offer_index" integer NOT NULL,
	"candidates" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"criteria" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"cost" bigint DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"chosen_index" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	CONSTRAINT "player_choice_offers_club_season_kind_index_key" UNIQUE("club_id","season_number","kind","offer_index"),
	CONSTRAINT "player_choice_offers_kind_check" CHECK (kind = ANY (ARRAY['nlz'::text, 'scouting_order'::text])),
	CONSTRAINT "player_choice_offers_status_check" CHECK (status = ANY (ARRAY['open'::text, 'chosen'::text, 'declined'::text]))
);
--> statement-breakpoint
CREATE TABLE "season_chronicles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"season_number" integer NOT NULL,
	"content" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "season_chronicles_game_season_key" UNIQUE("game_id","season_number")
);
--> statement-breakpoint
ALTER TABLE "club_players" ADD COLUMN "contract_ends_season" integer;--> statement-breakpoint
ALTER TABLE "fixtures" ADD COLUMN "home_talk" text;--> statement-breakpoint
ALTER TABLE "fixtures" ADD COLUMN "away_talk" text;--> statement-breakpoint
ALTER TABLE "club_season_goals" ADD CONSTRAINT "club_season_goals_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_season_goals" ADD CONSTRAINT "club_season_goals_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract_bids" ADD CONSTRAINT "contract_bids_listing_id_contract_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."contract_listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract_bids" ADD CONSTRAINT "contract_bids_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract_listings" ADD CONSTRAINT "contract_listings_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract_listings" ADD CONSTRAINT "contract_listings_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract_listings" ADD CONSTRAINT "contract_listings_from_club_id_clubs_id_fk" FOREIGN KEY ("from_club_id") REFERENCES "public"."clubs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract_listings" ADD CONSTRAINT "contract_listings_winning_club_id_clubs_id_fk" FOREIGN KEY ("winning_club_id") REFERENCES "public"."clubs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_choice_offers" ADD CONSTRAINT "player_choice_offers_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_choice_offers" ADD CONSTRAINT "player_choice_offers_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "season_chronicles" ADD CONSTRAINT "season_chronicles_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "club_season_goals_game_season_idx" ON "club_season_goals" USING btree ("game_id","season_number");--> statement-breakpoint
CREATE INDEX "player_choice_offers_game_status_idx" ON "player_choice_offers" USING btree ("game_id","status");