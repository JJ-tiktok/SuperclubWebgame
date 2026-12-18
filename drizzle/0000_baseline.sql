CREATE TYPE "public"."auction_status" AS ENUM('scheduled', 'open', 'resolving', 'resolved', 'passed');--> statement-breakpoint
CREATE TYPE "public"."card_visibility" AS ENUM('private', 'room', 'public');--> statement-breakpoint
CREATE TYPE "public"."formation" AS ENUM('3-3-4', '3-4-3', '3-5-2', '4-3-3', '4-4-2', '5-3-2');--> statement-breakpoint
CREATE TYPE "public"."game_phase" AS ENUM('lobby', 'draft', 'offseason_finance', 'offseason_training', 'offseason_scouting', 'offseason_investments', 'off_season', 'deadline_day', 'prematch', 'match', 'season', 'season_end', 'champions_league', 'completed');--> statement-breakpoint
CREATE TYPE "public"."lineup_zone" AS ENUM('bench', 'GK', 'DEF', 'MID', 'ATT');--> statement-breakpoint
CREATE TYPE "public"."match_status" AS ENUM('scheduled', 'lineup_lock', 'resolving', 'completed');--> statement-breakpoint
CREATE TYPE "public"."player_archetype" AS ENUM('alpha', 'beta', 'gamma');--> statement-breakpoint
CREATE TYPE "public"."player_position" AS ENUM('GK', 'DEF', 'MID', 'ATT', 'UTIL');--> statement-breakpoint
CREATE TABLE "auctions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"player_id" uuid NOT NULL,
	"status" "auction_status" DEFAULT 'scheduled' NOT NULL,
	"minimum_bid" bigint DEFAULT 0 NOT NULL,
	"winning_club_id" uuid,
	"opened_by_club_id" uuid,
	"season_number" integer DEFAULT 1 NOT NULL,
	"auction_index" integer DEFAULT 0 NOT NULL,
	"current_bid_club_id" uuid,
	"current_amount" bigint DEFAULT 0 NOT NULL,
	"turn_started_at" timestamp with time zone,
	"passed_club_ids" uuid[] DEFAULT '{}' NOT NULL,
	"bid_order_club_ids" uuid[] DEFAULT '{}' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	CONSTRAINT "auctions_game_id_season_number_auction_index_key" UNIQUE("game_id","season_number","auction_index"),
	CONSTRAINT "auctions_auction_index_check" CHECK (auction_index >= 0),
	CONSTRAINT "auctions_current_amount_check" CHECK (current_amount >= 0)
);
--> statement-breakpoint
CREATE TABLE "bids" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"auction_id" uuid NOT NULL,
	"club_id" uuid NOT NULL,
	"amount" bigint NOT NULL,
	"locked" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bids_auction_id_club_id_key" UNIQUE("auction_id","club_id"),
	CONSTRAINT "bids_amount_check" CHECK (amount >= 0)
);
--> statement-breakpoint
CREATE TABLE "club_game_changers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"club_id" uuid NOT NULL,
	"game_changer_card_id" uuid NOT NULL,
	"season_number" integer DEFAULT 1 NOT NULL,
	"used_at" timestamp with time zone,
	"fixture_id" uuid,
	"applied_third" integer,
	"applied_window" text,
	"status" text DEFAULT 'resolved' NOT NULL,
	"choice_payload" jsonb,
	"resolved_payload" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "club_game_changers_status_check" CHECK (status = ANY (ARRAY['pending'::text, 'resolved'::text, 'consumed'::text, 'expired'::text]))
);
--> statement-breakpoint
CREATE TABLE "club_pending_effects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"club_id" uuid NOT NULL,
	"season_number" integer DEFAULT 1 NOT NULL,
	"effect_type" text NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"scope" text NOT NULL,
	"consumed_at" timestamp with time zone,
	"fixture_id" uuid,
	"source_club_game_changer_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "club_pending_effects_scope_check" CHECK (scope = ANY (ARRAY['next_match'::text, 'next_transfer'::text, 'next_offseason'::text, 'current_offseason'::text, 'this_season'::text]))
);
--> statement-breakpoint
CREATE TABLE "club_players" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"club_id" uuid NOT NULL,
	"player_id" uuid NOT NULL,
	"custom_name" text,
	"current_stars" numeric(3, 1) NOT NULL,
	"current_zone" "lineup_zone" DEFAULT 'bench' NOT NULL,
	"injured" boolean DEFAULT false NOT NULL,
	"lineup_slot" integer,
	"acquired_at" timestamp with time zone DEFAULT now() NOT NULL,
	"seasons_at_club" integer DEFAULT 1 NOT NULL,
	"stars_at_acquisition" numeric(3, 1) NOT NULL,
	"unavailable_until_season" integer,
	"injured_until_matchday" integer,
	"purchase_price" bigint,
	CONSTRAINT "club_players_club_id_player_id_key" UNIQUE("club_id","player_id"),
	CONSTRAINT "club_players_custom_name_check" CHECK ((custom_name IS NULL) OR (char_length(custom_name) <= 32)),
	CONSTRAINT "club_players_custom_name_length_check" CHECK ((custom_name IS NULL) OR (char_length(custom_name) <= 32))
);
--> statement-breakpoint
CREATE TABLE "club_sponsor_contracts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"club_id" uuid NOT NULL,
	"deal_id" text NOT NULL,
	"prestige_tier" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"signed_season" integer NOT NULL,
	"ends_season" integer NOT NULL,
	"seasons_elapsed" integer DEFAULT 0 NOT NULL,
	"progress" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"reward_payload" jsonb,
	"resolved_season" integer,
	"resolved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "club_sponsor_contracts_club_id_prestige_tier_key" UNIQUE("club_id","prestige_tier"),
	CONSTRAINT "club_sponsor_contracts_prestige_tier_check" CHECK (prestige_tier = ANY (ARRAY['newly_promoted'::text, 'established'::text, 'mid_table'::text, 'title_contender'::text])),
	CONSTRAINT "club_sponsor_contracts_status_check" CHECK (status = ANY (ARRAY['active'::text, 'completed'::text, 'failed'::text, 'awaiting_reward_pick'::text]))
);
--> statement-breakpoint
CREATE TABLE "club_staff" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"club_id" uuid NOT NULL,
	"staff_card_id" uuid NOT NULL,
	"hired_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "club_staff_club_id_staff_card_id_key" UNIQUE("club_id","staff_card_id")
);
--> statement-breakpoint
CREATE TABLE "club_templates" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slogan" text NOT NULL,
	"color" text NOT NULL,
	"tailwind" text NOT NULL,
	"vibe" text NOT NULL,
	"sort_order" integer NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "club_templates_name_key" UNIQUE("name"),
	CONSTRAINT "club_templates_sort_order_key" UNIQUE("sort_order"),
	CONSTRAINT "club_templates_color_check" CHECK (color ~ '^#[0-9a-fA-F]{6}$'::text)
);
--> statement-breakpoint
CREATE TABLE "clubs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"clerk_user_id" text NOT NULL,
	"club_template_id" text,
	"club_name" text NOT NULL,
	"club_slogan" text,
	"club_color" text,
	"manager_name" text NOT NULL,
	"image_url" text,
	"is_ready" boolean DEFAULT false NOT NULL,
	"money" bigint DEFAULT 120000000 NOT NULL,
	"points" integer DEFAULT 0 NOT NULL,
	"season_rank" integer DEFAULT 1 NOT NULL,
	"status" text DEFAULT 'newly_promoted' NOT NULL,
	"attractiveness_stars" integer DEFAULT 3 NOT NULL,
	"stadium_level" integer DEFAULT 1 NOT NULL,
	"scouting_level" integer DEFAULT 1 NOT NULL,
	"training_level" integer DEFAULT 1 NOT NULL,
	"offseason_scouting_capacity" integer,
	"offseason_training_capacity" integer,
	"supercup_cards" integer DEFAULT 0 NOT NULL,
	"captain_boost_rank" integer,
	"captain_club_player_id" uuid,
	"squad_stars" integer DEFAULT 0 NOT NULL,
	"squad_size" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"status_override" text,
	"status_override_until_season" integer,
	"stadium_level_cap" integer,
	"stadium_level_cap_until_season" integer,
	"medical_center_level" integer DEFAULT 0 NOT NULL,
	"analytics_hub_level" integer DEFAULT 0 NOT NULL,
	"youth_academy_level" integer DEFAULT 0 NOT NULL,
	"construction_yard_built" boolean DEFAULT false NOT NULL,
	"medical_heals_used_season" integer DEFAULT 0 NOT NULL,
	"nlz_archetype_respecs_used_season" integer DEFAULT 0 NOT NULL,
	"prestige_points" integer DEFAULT 0 NOT NULL,
	"continental_wins" integer DEFAULT 0 NOT NULL,
	"philosophy_id" text,
	"philosophy_fulfilled" boolean DEFAULT false NOT NULL,
	"prestige_state" jsonb DEFAULT '{}'::jsonb NOT NULL,
	CONSTRAINT "clubs_game_id_clerk_user_id_key" UNIQUE("game_id","clerk_user_id"),
	CONSTRAINT "clubs_analytics_hub_level_check" CHECK ((analytics_hub_level >= 0) AND (analytics_hub_level <= 3)),
	CONSTRAINT "clubs_attractiveness_stars_check" CHECK ((attractiveness_stars >= 1) AND (attractiveness_stars <= 6)),
	CONSTRAINT "clubs_club_color_check" CHECK ((club_color IS NULL) OR (club_color ~ '^#[0-9a-fA-F]{6}$'::text)),
	CONSTRAINT "clubs_continental_wins_check" CHECK (continental_wins >= 0),
	CONSTRAINT "clubs_medical_center_level_check" CHECK ((medical_center_level >= 0) AND (medical_center_level <= 3)),
	CONSTRAINT "clubs_medical_heals_used_season_check" CHECK (medical_heals_used_season >= 0),
	CONSTRAINT "clubs_nlz_archetype_respecs_used_season_check" CHECK (nlz_archetype_respecs_used_season >= 0),
	CONSTRAINT "clubs_prestige_points_check" CHECK (prestige_points >= 0),
	CONSTRAINT "clubs_scouting_level_check" CHECK ((scouting_level >= 1) AND (scouting_level <= 4)),
	CONSTRAINT "clubs_stadium_level_check" CHECK ((stadium_level >= 1) AND (stadium_level <= 4)),
	CONSTRAINT "clubs_training_level_check" CHECK ((training_level >= 1) AND (training_level <= 4)),
	CONSTRAINT "clubs_youth_academy_level_check" CHECK ((youth_academy_level >= 0) AND (youth_academy_level <= 3))
);
--> statement-breakpoint
CREATE TABLE "continental_cpu_lineups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"continental_cpu_team_id" uuid NOT NULL,
	"display_name" text NOT NULL,
	"def_stars" numeric(4, 1) NOT NULL,
	"mid_stars" numeric(4, 1) NOT NULL,
	"att_stars" numeric(4, 1) NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "continental_cpu_lineups_continental_cpu_team_id_sort_order_key" UNIQUE("continental_cpu_team_id","sort_order"),
	CONSTRAINT "continental_cpu_lineups_att_stars_check" CHECK (att_stars >= (0)::numeric),
	CONSTRAINT "continental_cpu_lineups_def_stars_check" CHECK (def_stars >= (0)::numeric),
	CONSTRAINT "continental_cpu_lineups_mid_stars_check" CHECK (mid_stars >= (0)::numeric)
);
--> statement-breakpoint
CREATE TABLE "continental_cpu_teams" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"content_key" text NOT NULL,
	"display_name" text NOT NULL,
	"color" text DEFAULT '#52525b' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "continental_cpu_teams_content_key_key" UNIQUE("content_key")
);
--> statement-breakpoint
CREATE TABLE "continental_fixtures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tournament_id" uuid NOT NULL,
	"round" integer NOT NULL,
	"match_index" integer NOT NULL,
	"home_participant_id" uuid NOT NULL,
	"away_participant_id" uuid NOT NULL,
	"home_continental_cpu_lineup_id" uuid,
	"away_continental_cpu_lineup_id" uuid,
	"home_lineup_locked" boolean DEFAULT false NOT NULL,
	"away_lineup_locked" boolean DEFAULT false NOT NULL,
	"home_locked_def" integer,
	"home_locked_mid" integer,
	"home_locked_att" integer,
	"away_locked_def" integer,
	"away_locked_mid" integer,
	"away_locked_att" integer,
	"status" text DEFAULT 'scheduled' NOT NULL,
	"match_state" text DEFAULT 'scheduled' NOT NULL,
	"current_third" integer DEFAULT 0 NOT NULL,
	"home_ready_for_next_third" boolean DEFAULT false NOT NULL,
	"away_ready_for_next_third" boolean DEFAULT false NOT NULL,
	"partial_result" jsonb,
	"home_score" integer,
	"away_score" integer,
	"home_third_points" numeric(3, 1),
	"away_third_points" numeric(3, 1),
	"result" jsonb,
	"winner_participant_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	"home_cpu_formation_index" smallint,
	"away_cpu_formation_index" smallint,
	CONSTRAINT "continental_fixtures_tournament_id_round_match_index_key" UNIQUE("tournament_id","round","match_index"),
	CONSTRAINT "continental_fixtures_away_cpu_formation_index_check" CHECK ((away_cpu_formation_index IS NULL) OR ((away_cpu_formation_index >= 0) AND (away_cpu_formation_index <= 2))),
	CONSTRAINT "continental_fixtures_check" CHECK (home_participant_id <> away_participant_id),
	CONSTRAINT "continental_fixtures_home_cpu_formation_index_check" CHECK ((home_cpu_formation_index IS NULL) OR ((home_cpu_formation_index >= 0) AND (home_cpu_formation_index <= 2))),
	CONSTRAINT "continental_fixtures_match_index_check" CHECK (match_index >= 0),
	CONSTRAINT "continental_fixtures_match_state_check" CHECK (match_state = ANY (ARRAY['scheduled'::text, 'in_progress'::text, 'completed'::text])),
	CONSTRAINT "continental_fixtures_round_check" CHECK (round = ANY (ARRAY[32, 16, 8, 4, 2, 1])),
	CONSTRAINT "continental_fixtures_status_check" CHECK (status = ANY (ARRAY['scheduled'::text, 'completed'::text]))
);
--> statement-breakpoint
CREATE TABLE "continental_participants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tournament_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"club_id" uuid,
	"continental_cpu_team_id" uuid,
	"display_name" text NOT NULL,
	"bracket_seed" integer NOT NULL,
	"eliminated_round" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"cpu_strength_tier" text,
	CONSTRAINT "continental_participants_tournament_id_club_id_key" UNIQUE("tournament_id","club_id"),
	CONSTRAINT "continental_participants_tournament_id_continental_cpu_team_key" UNIQUE("tournament_id","continental_cpu_team_id"),
	CONSTRAINT "continental_participants_check" CHECK (((kind = 'human'::text) AND (club_id IS NOT NULL) AND (continental_cpu_team_id IS NULL)) OR ((kind = 'cpu'::text) AND (continental_cpu_team_id IS NOT NULL) AND (club_id IS NULL))),
	CONSTRAINT "continental_participants_cpu_strength_tier_check" CHECK ((cpu_strength_tier IS NULL) OR (cpu_strength_tier = ANY (ARRAY['underdog'::text, 'schwer'::text, 'sehr_schwer'::text, 'elite'::text]))),
	CONSTRAINT "continental_participants_kind_check" CHECK (kind = ANY (ARRAY['human'::text, 'cpu'::text]))
);
--> statement-breakpoint
CREATE TABLE "continental_tournaments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"season_number" integer NOT NULL,
	"status" text DEFAULT 'setup' NOT NULL,
	"bracket_size" integer DEFAULT 32 NOT NULL,
	"prize_amount" bigint DEFAULT 100000000 NOT NULL,
	"winner_club_id" uuid,
	"current_round" integer DEFAULT 32 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "continental_tournaments_game_id_season_number_key" UNIQUE("game_id","season_number"),
	CONSTRAINT "continental_tournaments_status_check" CHECK (status = ANY (ARRAY['setup'::text, 'in_progress'::text, 'completed'::text]))
);
--> statement-breakpoint
CREATE TABLE "cpu_lineups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cpu_team_id" uuid NOT NULL,
	"display_name" text NOT NULL,
	"def_stars" numeric(4, 1) NOT NULL,
	"mid_stars" numeric(4, 1) NOT NULL,
	"att_stars" numeric(4, 1) NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cpu_lineups_cpu_team_id_sort_order_key" UNIQUE("cpu_team_id","sort_order"),
	CONSTRAINT "cpu_lineups_att_stars_check" CHECK (att_stars >= (0)::numeric),
	CONSTRAINT "cpu_lineups_def_stars_check" CHECK (def_stars >= (0)::numeric),
	CONSTRAINT "cpu_lineups_mid_stars_check" CHECK (mid_stars >= (0)::numeric)
);
--> statement-breakpoint
CREATE TABLE "cpu_teams" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"content_key" text NOT NULL,
	"display_name" text NOT NULL,
	"color" text DEFAULT '#52525b' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"strength_tier" text DEFAULT 'schwach' NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cpu_teams_content_key_key" UNIQUE("content_key"),
	CONSTRAINT "cpu_teams_strength_tier_check" CHECK (strength_tier = ANY (ARRAY['stark'::text, 'mittel'::text, 'schwach'::text]))
);
--> statement-breakpoint
CREATE TABLE "draft_rounds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"round_index" integer NOT NULL,
	"board_player_ids" uuid[] NOT NULL,
	"pick_order_club_ids" uuid[] NOT NULL,
	"picks" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"completed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "draft_rounds_game_id_round_index_key" UNIQUE("game_id","round_index")
);
--> statement-breakpoint
CREATE TABLE "fixtures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"season_number" integer NOT NULL,
	"matchday" integer NOT NULL,
	"home_participant_id" uuid NOT NULL,
	"away_participant_id" uuid NOT NULL,
	"home_cpu_lineup_id" uuid,
	"away_cpu_lineup_id" uuid,
	"home_lineup_locked" boolean DEFAULT false NOT NULL,
	"away_lineup_locked" boolean DEFAULT false NOT NULL,
	"home_locked_def" integer,
	"home_locked_mid" integer,
	"home_locked_att" integer,
	"away_locked_def" integer,
	"away_locked_mid" integer,
	"away_locked_att" integer,
	"status" text DEFAULT 'scheduled' NOT NULL,
	"match_state" text DEFAULT 'scheduled' NOT NULL,
	"current_third" integer DEFAULT 0 NOT NULL,
	"home_ready_for_next_third" boolean DEFAULT false NOT NULL,
	"away_ready_for_next_third" boolean DEFAULT false NOT NULL,
	"partial_result" jsonb,
	"home_score" integer,
	"away_score" integer,
	"home_third_points" numeric(3, 1),
	"away_third_points" numeric(3, 1),
	"result" jsonb,
	"derby_day" boolean DEFAULT false NOT NULL,
	"retro_win_used" boolean DEFAULT false NOT NULL,
	"retro_win_result" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "fixtures_game_id_season_number_matchday_home_participant_id_key" UNIQUE("game_id","season_number","matchday","home_participant_id","away_participant_id"),
	CONSTRAINT "fixtures_check" CHECK (home_participant_id <> away_participant_id),
	CONSTRAINT "fixtures_match_state_check" CHECK (match_state = ANY (ARRAY['scheduled'::text, 'in_progress'::text, 'completed'::text])),
	CONSTRAINT "fixtures_matchday_check" CHECK (matchday > 0),
	CONSTRAINT "fixtures_status_check" CHECK (status = ANY (ARRAY['scheduled'::text, 'completed'::text]))
);
--> statement-breakpoint
CREATE TABLE "game_changer_cards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"content_key" text NOT NULL,
	"display_name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"category" text DEFAULT 'secret_weapon' NOT NULL,
	"timing" text DEFAULT 'after_match' NOT NULL,
	"draw_weight" integer DEFAULT 1 NOT NULL,
	"play_window" text,
	"effects" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"visibility" "card_visibility" DEFAULT 'private' NOT NULL,
	CONSTRAINT "game_changer_cards_content_key_key" UNIQUE("content_key"),
	CONSTRAINT "game_changer_cards_category_check" CHECK (category = ANY (ARRAY['good_news'::text, 'bad_news'::text, 'secret_weapon'::text])),
	CONSTRAINT "game_changer_cards_play_window_check" CHECK (play_window = ANY (ARRAY['before_match'::text, 'during_match'::text, 'after_match'::text]))
);
--> statement-breakpoint
CREATE TABLE "game_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"seq" bigint NOT NULL,
	"type" text NOT NULL,
	"actor_clerk_user_id" text,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "game_events_game_id_seq_key" UNIQUE("game_id","seq")
);
--> statement-breakpoint
CREATE TABLE "game_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"clerk_user_id" text NOT NULL,
	"display_name" text NOT NULL,
	"image_url" text,
	"is_host" boolean DEFAULT false NOT NULL,
	"phase_done" boolean DEFAULT false NOT NULL,
	"phase_done_at" timestamp with time zone,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "game_members_game_id_clerk_user_id_key" UNIQUE("game_id","clerk_user_id")
);
--> statement-breakpoint
CREATE TABLE "game_saves" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"saved_by_clerk_user_id" text NOT NULL,
	"save_name" text NOT NULL,
	"save_version" integer NOT NULL,
	"phase" "game_phase" NOT NULL,
	"snapshot" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "game_saves_game_id_save_version_key" UNIQUE("game_id","save_version"),
	CONSTRAINT "game_saves_save_version_check" CHECK (save_version > 0)
);
--> statement-breakpoint
CREATE TABLE "games" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"room_code" text NOT NULL,
	"phase" "game_phase" DEFAULT 'lobby' NOT NULL,
	"settings" jsonb DEFAULT '{"season_number":1,"squad_max_size":23,"starting_money":120000000,"max_draft_stars":3,"squad_draft_size":16,"archetypes_enabled":true,"sponsoring_enabled":true}'::jsonb NOT NULL,
	"host_clerk_user_id" text NOT NULL,
	"current_turn_club_id" uuid,
	"save_name" text DEFAULT 'Superclub Spielstand' NOT NULL,
	"save_status" text DEFAULT 'active' NOT NULL,
	"save_version" integer DEFAULT 1 NOT NULL,
	"live_seq" bigint DEFAULT 0 NOT NULL,
	"last_saved_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_saved_by_clerk_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "games_room_code_key" UNIQUE("room_code"),
	CONSTRAINT "games_save_status_check" CHECK (save_status = ANY (ARRAY['active'::text, 'paused'::text, 'completed'::text])),
	CONSTRAINT "games_save_version_check" CHECK (save_version > 0)
);
--> statement-breakpoint
CREATE TABLE "investments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"club_id" uuid NOT NULL,
	"season_number" integer NOT NULL,
	"action" text NOT NULL,
	"cost" bigint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "investments_action_check" CHECK (action = ANY (ARRAY['training'::text, 'scouting'::text, 'stadium'::text, 'staff'::text, 'medical'::text, 'analytics'::text, 'youth_academy'::text, 'construction_yard'::text]))
);
--> statement-breakpoint
CREATE TABLE "match_news" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"fixture_id" uuid,
	"club_id" uuid,
	"category" text NOT NULL,
	"headline" text NOT NULL,
	"detail" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"club_game_changer_id" uuid,
	CONSTRAINT "match_news_category_check" CHECK (category = ANY (ARRAY['good_news'::text, 'bad_news'::text, 'secret_weapon'::text, 'injury'::text]))
);
--> statement-breakpoint
CREATE TABLE "players" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"content_key" text NOT NULL,
	"display_name" text NOT NULL,
	"position" "player_position" NOT NULL,
	"attacker_archetype" "player_archetype",
	"defender_archetype" "player_archetype",
	"role" text,
	"nationality" text,
	"age" integer,
	"age_group" text DEFAULT 'prime' NOT NULL,
	"eligible_positions" "player_position"[] DEFAULT '{}' NOT NULL,
	"base_stars" numeric(3, 1) NOT NULL,
	"potential_stars" numeric(3, 1) DEFAULT '0' NOT NULL,
	"skill_max" numeric(3, 1) DEFAULT '5' NOT NULL,
	"veteran_fallback" numeric(3, 1),
	"chemistry" text DEFAULT 'none' NOT NULL,
	"chemistry_left" boolean DEFAULT false NOT NULL,
	"chemistry_right" boolean DEFAULT false NOT NULL,
	"chemistry_symbol" text DEFAULT 'star' NOT NULL,
	"scouting_price" bigint DEFAULT 0 NOT NULL,
	"minimum_bid" bigint DEFAULT 0 NOT NULL,
	"region" text DEFAULT 'generic' NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"visibility" "card_visibility" DEFAULT 'private' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"card_tier" text DEFAULT 'standard' NOT NULL,
	"card_theme" text,
	CONSTRAINT "players_content_key_key" UNIQUE("content_key"),
	CONSTRAINT "players_age_check" CHECK ((age IS NULL) OR (age > 0)),
	CONSTRAINT "players_age_group_check" CHECK (age_group = ANY (ARRAY['talent'::text, 'prime'::text, 'veteran'::text])),
	CONSTRAINT "players_base_stars_check" CHECK (base_stars >= (0)::numeric),
	CONSTRAINT "players_card_tier_check" CHECK (card_tier = ANY (ARRAY['standard'::text, 'rare'::text, 'epic'::text, 'legend'::text, 'veteran'::text])),
	CONSTRAINT "players_chemistry_check" CHECK (chemistry = ANY (ARRAY['none'::text, 'left'::text, 'right'::text, 'both'::text])),
	CONSTRAINT "players_chemistry_left_check" CHECK (chemistry_left = ANY (ARRAY[true, false])),
	CONSTRAINT "players_chemistry_right_check" CHECK (chemistry_right = ANY (ARRAY[true, false])),
	CONSTRAINT "players_chemistry_symbol_check" CHECK (chemistry_symbol = ANY (ARRAY['star'::text, 'dot'::text, 'link'::text])),
	CONSTRAINT "players_potential_stars_check" CHECK (potential_stars >= (0)::numeric),
	CONSTRAINT "players_skill_max_check" CHECK (skill_max > (0)::numeric),
	CONSTRAINT "players_veteran_fallback_check" CHECK ((veteran_fallback IS NULL) OR (veteran_fallback >= (0)::numeric))
);
--> statement-breakpoint
CREATE TABLE "poach_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"season_number" integer NOT NULL,
	"from_club_id" uuid NOT NULL,
	"to_club_id" uuid NOT NULL,
	"target_club_player_id" uuid NOT NULL,
	"target_player_id" uuid NOT NULL,
	"cash_amount" bigint DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	CONSTRAINT "poach_requests_cash_amount_check" CHECK (cash_amount >= 0),
	CONSTRAINT "poach_requests_check" CHECK (from_club_id <> to_club_id),
	CONSTRAINT "poach_requests_status_check" CHECK (status = ANY (ARRAY['open'::text, 'accepted'::text, 'declined'::text, 'cancelled'::text]))
);
--> statement-breakpoint
CREATE TABLE "prestige_awards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"club_id" uuid NOT NULL,
	"season_number" integer NOT NULL,
	"category" text NOT NULL,
	"ref" text NOT NULL,
	"points" integer NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "prestige_awards_club_id_category_ref_key" UNIQUE("club_id","category","ref"),
	CONSTRAINT "prestige_awards_points_check" CHECK (points <> 0)
);
--> statement-breakpoint
CREATE TABLE "scouting_draws" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"club_id" uuid NOT NULL,
	"season_number" integer NOT NULL,
	"pile_key" text NOT NULL,
	"draw_index" integer NOT NULL,
	"player_id" uuid NOT NULL,
	"status" text DEFAULT 'drawn' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	CONSTRAINT "scouting_draws_game_id_club_id_season_number_draw_index_key" UNIQUE("game_id","club_id","season_number","draw_index"),
	CONSTRAINT "scouting_draws_draw_index_check" CHECK (draw_index >= 0),
	CONSTRAINT "scouting_draws_pile_key_check" CHECK (pile_key = ANY (ARRAY['europe'::text, 'africa'::text, 'asia'::text, 'north_america'::text, 'south_america'::text, 'oceania'::text])),
	CONSTRAINT "scouting_draws_status_check" CHECK (status = ANY (ARRAY['drawn'::text, 'bought'::text, 'passed'::text]))
);
--> statement-breakpoint
CREATE TABLE "season_participants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"season_number" integer NOT NULL,
	"kind" text NOT NULL,
	"club_id" uuid,
	"cpu_team_id" uuid,
	"display_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "season_participants_game_id_season_number_club_id_key" UNIQUE("game_id","season_number","club_id"),
	CONSTRAINT "season_participants_game_id_season_number_cpu_team_id_key" UNIQUE("game_id","season_number","cpu_team_id"),
	CONSTRAINT "season_participants_check" CHECK (((kind = 'human'::text) AND (club_id IS NOT NULL) AND (cpu_team_id IS NULL)) OR ((kind = 'cpu'::text) AND (cpu_team_id IS NOT NULL) AND (club_id IS NULL))),
	CONSTRAINT "season_participants_kind_check" CHECK (kind = ANY (ARRAY['human'::text, 'cpu'::text]))
);
--> statement-breakpoint
CREATE TABLE "season_standings" (
	"game_id" uuid NOT NULL,
	"season_number" integer NOT NULL,
	"participant_id" uuid NOT NULL,
	"played" integer DEFAULT 0 NOT NULL,
	"wins" integer DEFAULT 0 NOT NULL,
	"draws" integer DEFAULT 0 NOT NULL,
	"losses" integer DEFAULT 0 NOT NULL,
	"match_points" integer DEFAULT 0 NOT NULL,
	"manager_match_points" integer DEFAULT 0 NOT NULL,
	"third_points_for" numeric(5, 1) DEFAULT '0' NOT NULL,
	"third_points_against" numeric(5, 1) DEFAULT '0' NOT NULL,
	"fixture_points_for" integer DEFAULT 0 NOT NULL,
	"fixture_points_against" integer DEFAULT 0 NOT NULL,
	"rank" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "season_standings_pkey" PRIMARY KEY("game_id","season_number","participant_id")
);
--> statement-breakpoint
CREATE TABLE "sponsor_deals" (
	"id" text PRIMARY KEY NOT NULL,
	"prestige_tier" text NOT NULL,
	"display_name" text NOT NULL,
	"task_description" text NOT NULL,
	"flavor_text" text DEFAULT '' NOT NULL,
	"objective_type" text NOT NULL,
	"objective_config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"duration_seasons" integer NOT NULL,
	"reward_type" text NOT NULL,
	"reward_config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "sponsor_deals_duration_seasons_check" CHECK ((duration_seasons >= 1) AND (duration_seasons <= 3)),
	CONSTRAINT "sponsor_deals_prestige_tier_check" CHECK (prestige_tier = ANY (ARRAY['newly_promoted'::text, 'established'::text, 'mid_table'::text, 'title_contender'::text]))
);
--> statement-breakpoint
CREATE TABLE "staff_cards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"content_key" text NOT NULL,
	"display_name" text NOT NULL,
	"price" bigint NOT NULL,
	"effects" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"visibility" "card_visibility" DEFAULT 'private' NOT NULL,
	CONSTRAINT "staff_cards_content_key_key" UNIQUE("content_key")
);
--> statement-breakpoint
CREATE TABLE "staff_offers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"club_id" uuid NOT NULL,
	"season_number" integer NOT NULL,
	"offered_card_ids" uuid[] NOT NULL,
	"chosen_card_id" uuid,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	CONSTRAINT "staff_offers_status_check" CHECK (status = ANY (ARRAY['open'::text, 'resolved'::text, 'declined'::text]))
);
--> statement-breakpoint
CREATE TABLE "transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"club_id" uuid,
	"amount" bigint NOT NULL,
	"reason" text NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "transfer_offers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"season_number" integer NOT NULL,
	"from_club_id" uuid NOT NULL,
	"to_club_id" uuid NOT NULL,
	"parent_offer_id" uuid,
	"created_by_club_id" uuid,
	"responder_club_id" uuid,
	"target_club_player_id" uuid NOT NULL,
	"target_player_id" uuid NOT NULL,
	"offered_club_player_id" uuid,
	"offered_player_id" uuid,
	"cash_amount" bigint DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	CONSTRAINT "transfer_offers_cash_amount_check" CHECK (cash_amount >= 0),
	CONSTRAINT "transfer_offers_check" CHECK (from_club_id <> to_club_id),
	CONSTRAINT "transfer_offers_check1" CHECK (((offered_club_player_id IS NULL) AND (offered_player_id IS NULL)) OR ((offered_club_player_id IS NOT NULL) AND (offered_player_id IS NOT NULL))),
	CONSTRAINT "transfer_offers_status_check" CHECK (status = ANY (ARRAY['open'::text, 'accepted'::text, 'declined'::text, 'cancelled'::text, 'countered'::text, 'expired'::text]))
);
--> statement-breakpoint
ALTER TABLE "auctions" ADD CONSTRAINT "auctions_current_bid_club_id_fkey" FOREIGN KEY ("current_bid_club_id") REFERENCES "public"."clubs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auctions" ADD CONSTRAINT "auctions_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auctions" ADD CONSTRAINT "auctions_opened_by_club_id_fkey" FOREIGN KEY ("opened_by_club_id") REFERENCES "public"."clubs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auctions" ADD CONSTRAINT "auctions_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auctions" ADD CONSTRAINT "auctions_winning_club_id_fkey" FOREIGN KEY ("winning_club_id") REFERENCES "public"."clubs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bids" ADD CONSTRAINT "bids_auction_id_fkey" FOREIGN KEY ("auction_id") REFERENCES "public"."auctions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bids" ADD CONSTRAINT "bids_club_id_fkey" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_game_changers" ADD CONSTRAINT "club_game_changers_club_id_fkey" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_game_changers" ADD CONSTRAINT "club_game_changers_fixture_id_fkey" FOREIGN KEY ("fixture_id") REFERENCES "public"."fixtures"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_game_changers" ADD CONSTRAINT "club_game_changers_game_changer_card_id_fkey" FOREIGN KEY ("game_changer_card_id") REFERENCES "public"."game_changer_cards"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_pending_effects" ADD CONSTRAINT "club_pending_effects_club_id_fkey" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_pending_effects" ADD CONSTRAINT "club_pending_effects_fixture_id_fkey" FOREIGN KEY ("fixture_id") REFERENCES "public"."fixtures"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_pending_effects" ADD CONSTRAINT "club_pending_effects_source_club_game_changer_id_fkey" FOREIGN KEY ("source_club_game_changer_id") REFERENCES "public"."club_game_changers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_players" ADD CONSTRAINT "club_players_club_id_fkey" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_players" ADD CONSTRAINT "club_players_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_sponsor_contracts" ADD CONSTRAINT "club_sponsor_contracts_club_id_fkey" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_sponsor_contracts" ADD CONSTRAINT "club_sponsor_contracts_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "public"."sponsor_deals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_sponsor_contracts" ADD CONSTRAINT "club_sponsor_contracts_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_staff" ADD CONSTRAINT "club_staff_club_id_fkey" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_staff" ADD CONSTRAINT "club_staff_staff_card_id_fkey" FOREIGN KEY ("staff_card_id") REFERENCES "public"."staff_cards"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clubs" ADD CONSTRAINT "clubs_captain_club_player_id_fkey" FOREIGN KEY ("captain_club_player_id") REFERENCES "public"."club_players"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clubs" ADD CONSTRAINT "clubs_club_template_id_fkey" FOREIGN KEY ("club_template_id") REFERENCES "public"."club_templates"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clubs" ADD CONSTRAINT "clubs_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "continental_cpu_lineups" ADD CONSTRAINT "continental_cpu_lineups_continental_cpu_team_id_fkey" FOREIGN KEY ("continental_cpu_team_id") REFERENCES "public"."continental_cpu_teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "continental_fixtures" ADD CONSTRAINT "continental_fixtures_away_continental_cpu_lineup_id_fkey" FOREIGN KEY ("away_continental_cpu_lineup_id") REFERENCES "public"."continental_cpu_lineups"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "continental_fixtures" ADD CONSTRAINT "continental_fixtures_away_participant_id_fkey" FOREIGN KEY ("away_participant_id") REFERENCES "public"."continental_participants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "continental_fixtures" ADD CONSTRAINT "continental_fixtures_home_continental_cpu_lineup_id_fkey" FOREIGN KEY ("home_continental_cpu_lineup_id") REFERENCES "public"."continental_cpu_lineups"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "continental_fixtures" ADD CONSTRAINT "continental_fixtures_home_participant_id_fkey" FOREIGN KEY ("home_participant_id") REFERENCES "public"."continental_participants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "continental_fixtures" ADD CONSTRAINT "continental_fixtures_tournament_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "public"."continental_tournaments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "continental_fixtures" ADD CONSTRAINT "continental_fixtures_winner_participant_id_fkey" FOREIGN KEY ("winner_participant_id") REFERENCES "public"."continental_participants"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "continental_participants" ADD CONSTRAINT "continental_participants_club_id_fkey" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "continental_participants" ADD CONSTRAINT "continental_participants_continental_cpu_team_id_fkey" FOREIGN KEY ("continental_cpu_team_id") REFERENCES "public"."continental_cpu_teams"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "continental_participants" ADD CONSTRAINT "continental_participants_tournament_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "public"."continental_tournaments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "continental_tournaments" ADD CONSTRAINT "continental_tournaments_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "continental_tournaments" ADD CONSTRAINT "continental_tournaments_winner_club_id_fkey" FOREIGN KEY ("winner_club_id") REFERENCES "public"."clubs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cpu_lineups" ADD CONSTRAINT "cpu_lineups_cpu_team_id_fkey" FOREIGN KEY ("cpu_team_id") REFERENCES "public"."cpu_teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "draft_rounds" ADD CONSTRAINT "draft_rounds_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_away_cpu_lineup_id_fkey" FOREIGN KEY ("away_cpu_lineup_id") REFERENCES "public"."cpu_lineups"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_away_participant_id_fkey" FOREIGN KEY ("away_participant_id") REFERENCES "public"."season_participants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_home_cpu_lineup_id_fkey" FOREIGN KEY ("home_cpu_lineup_id") REFERENCES "public"."cpu_lineups"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_home_participant_id_fkey" FOREIGN KEY ("home_participant_id") REFERENCES "public"."season_participants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_events" ADD CONSTRAINT "game_events_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_members" ADD CONSTRAINT "game_members_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_saves" ADD CONSTRAINT "game_saves_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "games" ADD CONSTRAINT "games_current_turn_club_id_fkey" FOREIGN KEY ("current_turn_club_id") REFERENCES "public"."clubs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "investments" ADD CONSTRAINT "investments_club_id_fkey" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "investments" ADD CONSTRAINT "investments_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_news" ADD CONSTRAINT "match_news_club_game_changer_id_fkey" FOREIGN KEY ("club_game_changer_id") REFERENCES "public"."club_game_changers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_news" ADD CONSTRAINT "match_news_club_id_fkey" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_news" ADD CONSTRAINT "match_news_fixture_id_fkey" FOREIGN KEY ("fixture_id") REFERENCES "public"."fixtures"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_news" ADD CONSTRAINT "match_news_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "poach_requests" ADD CONSTRAINT "poach_requests_from_club_id_fkey" FOREIGN KEY ("from_club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "poach_requests" ADD CONSTRAINT "poach_requests_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "poach_requests" ADD CONSTRAINT "poach_requests_target_club_player_id_fkey" FOREIGN KEY ("target_club_player_id") REFERENCES "public"."club_players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "poach_requests" ADD CONSTRAINT "poach_requests_target_player_id_fkey" FOREIGN KEY ("target_player_id") REFERENCES "public"."players"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "poach_requests" ADD CONSTRAINT "poach_requests_to_club_id_fkey" FOREIGN KEY ("to_club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prestige_awards" ADD CONSTRAINT "prestige_awards_club_id_fkey" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prestige_awards" ADD CONSTRAINT "prestige_awards_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scouting_draws" ADD CONSTRAINT "scouting_draws_club_id_fkey" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scouting_draws" ADD CONSTRAINT "scouting_draws_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scouting_draws" ADD CONSTRAINT "scouting_draws_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "season_participants" ADD CONSTRAINT "season_participants_club_id_fkey" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "season_participants" ADD CONSTRAINT "season_participants_cpu_team_id_fkey" FOREIGN KEY ("cpu_team_id") REFERENCES "public"."cpu_teams"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "season_participants" ADD CONSTRAINT "season_participants_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "season_standings" ADD CONSTRAINT "season_standings_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "season_standings" ADD CONSTRAINT "season_standings_participant_id_fkey" FOREIGN KEY ("participant_id") REFERENCES "public"."season_participants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_offers" ADD CONSTRAINT "staff_offers_chosen_card_id_fkey" FOREIGN KEY ("chosen_card_id") REFERENCES "public"."staff_cards"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_offers" ADD CONSTRAINT "staff_offers_club_id_fkey" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_offers" ADD CONSTRAINT "staff_offers_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_club_id_fkey" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_offers" ADD CONSTRAINT "transfer_offers_created_by_club_id_fkey" FOREIGN KEY ("created_by_club_id") REFERENCES "public"."clubs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_offers" ADD CONSTRAINT "transfer_offers_from_club_id_fkey" FOREIGN KEY ("from_club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_offers" ADD CONSTRAINT "transfer_offers_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_offers" ADD CONSTRAINT "transfer_offers_offered_club_player_id_fkey" FOREIGN KEY ("offered_club_player_id") REFERENCES "public"."club_players"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_offers" ADD CONSTRAINT "transfer_offers_offered_player_id_fkey" FOREIGN KEY ("offered_player_id") REFERENCES "public"."players"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_offers" ADD CONSTRAINT "transfer_offers_parent_offer_id_fkey" FOREIGN KEY ("parent_offer_id") REFERENCES "public"."transfer_offers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_offers" ADD CONSTRAINT "transfer_offers_responder_club_id_fkey" FOREIGN KEY ("responder_club_id") REFERENCES "public"."clubs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_offers" ADD CONSTRAINT "transfer_offers_target_club_player_id_fkey" FOREIGN KEY ("target_club_player_id") REFERENCES "public"."club_players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_offers" ADD CONSTRAINT "transfer_offers_target_player_id_fkey" FOREIGN KEY ("target_player_id") REFERENCES "public"."players"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_offers" ADD CONSTRAINT "transfer_offers_to_club_id_fkey" FOREIGN KEY ("to_club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "auctions_game_season_index_idx" ON "auctions" USING btree ("game_id","season_number","auction_index");--> statement-breakpoint
CREATE INDEX "bids_auction_created_at_idx" ON "bids" USING btree ("auction_id","created_at");--> statement-breakpoint
CREATE INDEX "club_game_changers_club_created_at_idx" ON "club_game_changers" USING btree ("club_id","created_at");--> statement-breakpoint
CREATE INDEX "club_game_changers_club_season_created_at_idx" ON "club_game_changers" USING btree ("club_id","season_number","created_at");--> statement-breakpoint
CREATE INDEX "club_pending_effects_club_scope_idx" ON "club_pending_effects" USING btree ("club_id","scope") WHERE (consumed_at IS NULL);--> statement-breakpoint
CREATE INDEX "club_pending_effects_club_season_open_idx" ON "club_pending_effects" USING btree ("club_id","season_number","created_at") WHERE (consumed_at IS NULL);--> statement-breakpoint
CREATE INDEX "club_players_club_acquired_at_idx" ON "club_players" USING btree ("club_id","acquired_at");--> statement-breakpoint
CREATE INDEX "club_players_club_zone_slot_idx" ON "club_players" USING btree ("club_id","current_zone","lineup_slot");--> statement-breakpoint
CREATE INDEX "club_sponsor_contracts_club_created_at_idx" ON "club_sponsor_contracts" USING btree ("club_id","created_at");--> statement-breakpoint
CREATE INDEX "club_sponsor_contracts_club_status_idx" ON "club_sponsor_contracts" USING btree ("club_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "club_sponsor_contracts_one_active_idx" ON "club_sponsor_contracts" USING btree ("club_id") WHERE (status = 'active'::text);--> statement-breakpoint
CREATE INDEX "clubs_game_created_at_idx" ON "clubs" USING btree ("game_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "clubs_game_template_unique" ON "clubs" USING btree ("game_id","club_template_id") WHERE (club_template_id IS NOT NULL);--> statement-breakpoint
CREATE INDEX "draft_rounds_game_completed_round_idx" ON "draft_rounds" USING btree ("game_id","completed","round_index" DESC NULLS FIRST);--> statement-breakpoint
CREATE INDEX "fixtures_game_season_matchday_idx" ON "fixtures" USING btree ("game_id","season_number","matchday");--> statement-breakpoint
CREATE INDEX "game_events_game_created_at_idx" ON "game_events" USING btree ("game_id","created_at" DESC NULLS FIRST);--> statement-breakpoint
CREATE INDEX "game_events_game_seq_desc_idx" ON "game_events" USING btree ("game_id","seq" DESC NULLS FIRST);--> statement-breakpoint
CREATE INDEX "game_events_game_seq_idx" ON "game_events" USING btree ("game_id","seq");--> statement-breakpoint
CREATE INDEX "game_members_game_joined_at_idx" ON "game_members" USING btree ("game_id","joined_at");--> statement-breakpoint
CREATE INDEX "investments_club_season_created_at_idx" ON "investments" USING btree ("club_id","season_number","created_at" DESC NULLS FIRST);--> statement-breakpoint
CREATE UNIQUE INDEX "investments_one_department_per_offseason" ON "investments" USING btree ("club_id","season_number","action");--> statement-breakpoint
CREATE INDEX "match_news_game_created_at_idx" ON "match_news" USING btree ("game_id","created_at" DESC NULLS FIRST);--> statement-breakpoint
CREATE INDEX "match_news_game_fixture_created_at_idx" ON "match_news" USING btree ("game_id","fixture_id","created_at" DESC NULLS FIRST);--> statement-breakpoint
CREATE INDEX "poach_requests_game_season_idx" ON "poach_requests" USING btree ("game_id","season_number","created_at" DESC NULLS FIRST);--> statement-breakpoint
CREATE UNIQUE INDEX "poach_requests_open_buyer_target_unique" ON "poach_requests" USING btree ("from_club_id","target_club_player_id") WHERE (status = 'open'::text);--> statement-breakpoint
CREATE UNIQUE INDEX "poach_requests_season_pair_unique" ON "poach_requests" USING btree ("game_id","season_number","from_club_id","to_club_id") WHERE (status = ANY (ARRAY['open'::text, 'accepted'::text, 'declined'::text]));--> statement-breakpoint
CREATE INDEX "poach_requests_to_club_season_idx" ON "poach_requests" USING btree ("to_club_id","season_number","created_at" DESC NULLS FIRST);--> statement-breakpoint
CREATE INDEX "prestige_awards_club_created_idx" ON "prestige_awards" USING btree ("club_id","created_at" DESC NULLS FIRST);--> statement-breakpoint
CREATE INDEX "prestige_awards_game_club_idx" ON "prestige_awards" USING btree ("game_id","club_id","season_number" DESC NULLS FIRST);--> statement-breakpoint
CREATE INDEX "scouting_draws_game_season_club_draw_idx" ON "scouting_draws" USING btree ("game_id","season_number","club_id","draw_index");--> statement-breakpoint
CREATE UNIQUE INDEX "scouting_draws_open_player_unique" ON "scouting_draws" USING btree ("game_id","season_number","player_id") WHERE (status = 'drawn'::text);--> statement-breakpoint
CREATE INDEX "season_standings_game_season_rank_idx" ON "season_standings" USING btree ("game_id","season_number","rank");--> statement-breakpoint
CREATE INDEX "staff_offers_club_season_status_idx" ON "staff_offers" USING btree ("club_id","season_number","status");--> statement-breakpoint
CREATE UNIQUE INDEX "staff_offers_open_per_club" ON "staff_offers" USING btree ("club_id","season_number") WHERE (status = 'open'::text);--> statement-breakpoint
CREATE INDEX "transactions_game_club_reason_created_at_idx" ON "transactions" USING btree ("game_id","club_id","reason","created_at" DESC NULLS FIRST);--> statement-breakpoint
CREATE INDEX "transactions_metadata_gin_idx" ON "transactions" USING gin ("metadata" jsonb_path_ops);--> statement-breakpoint
CREATE INDEX "transfer_offers_created_by_club_season_idx" ON "transfer_offers" USING btree ("created_by_club_id","season_number","created_at" DESC NULLS FIRST);--> statement-breakpoint
CREATE INDEX "transfer_offers_from_club_season_idx" ON "transfer_offers" USING btree ("from_club_id","season_number","created_at" DESC NULLS FIRST);--> statement-breakpoint
CREATE INDEX "transfer_offers_game_season_open_created_at_idx" ON "transfer_offers" USING btree ("game_id","season_number","created_at" DESC NULLS FIRST) WHERE (status = 'open'::text);--> statement-breakpoint
CREATE INDEX "transfer_offers_game_season_status_idx" ON "transfer_offers" USING btree ("game_id","season_number","status");--> statement-breakpoint
CREATE UNIQUE INDEX "transfer_offers_open_buyer_target_unique" ON "transfer_offers" USING btree ("from_club_id","target_club_player_id") WHERE (status = 'open'::text);--> statement-breakpoint
CREATE UNIQUE INDEX "transfer_offers_open_offered_player_unique" ON "transfer_offers" USING btree ("offered_club_player_id") WHERE ((offered_club_player_id IS NOT NULL) AND (status = 'open'::text));--> statement-breakpoint
CREATE INDEX "transfer_offers_parent_offer_id_idx" ON "transfer_offers" USING btree ("parent_offer_id");--> statement-breakpoint
CREATE INDEX "transfer_offers_responder_club_season_idx" ON "transfer_offers" USING btree ("responder_club_id","season_number","created_at" DESC NULLS FIRST);--> statement-breakpoint
CREATE INDEX "transfer_offers_to_club_season_idx" ON "transfer_offers" USING btree ("to_club_id","season_number","created_at" DESC NULLS FIRST);