import { pgTable, foreignKey, unique, uuid, index, uniqueIndex, check, integer, text, boolean, jsonb, bigint, numeric, smallint, primaryKey, pgEnum, type PgTableExtraConfigValue } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"
import { timestamptz } from "./column-types"

export const auctionStatus = pgEnum("auction_status", ['scheduled', 'open', 'resolving', 'resolved', 'passed'])
export const cardVisibility = pgEnum("card_visibility", ['private', 'room', 'public'])
export const formation = pgEnum("formation", ['3-3-4', '3-4-3', '3-5-2', '4-3-3', '4-4-2', '5-3-2'])
export const gamePhase = pgEnum("game_phase", ['lobby', 'draft', 'offseason_finance', 'offseason_training', 'offseason_scouting', 'offseason_investments', 'off_season', 'deadline_day', 'prematch', 'match', 'season', 'season_end', 'champions_league', 'completed'])
export const lineupZone = pgEnum("lineup_zone", ['bench', 'GK', 'DEF', 'MID', 'ATT'])
export const matchStatus = pgEnum("match_status", ['scheduled', 'lineup_lock', 'resolving', 'completed'])
export const playerArchetype = pgEnum("player_archetype", ['alpha', 'beta', 'gamma'])
export const playerPosition = pgEnum("player_position", ['GK', 'DEF', 'MID', 'ATT', 'UTIL'])


export const clubStaff = pgTable("club_staff", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	club_id: uuid().notNull(),
	staff_card_id: uuid().notNull(),
	hired_at: timestamptz().default(sql`now()`).notNull(),
}, (table) => [
	foreignKey({
			columns: [table.club_id],
			foreignColumns: [clubs.id],
			name: "club_staff_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.staff_card_id],
			foreignColumns: [staffCards.id],
			name: "club_staff_staff_card_id_fkey"
		}).onDelete("restrict"),
	unique("club_staff_club_id_staff_card_id_key").on(table.club_id, table.staff_card_id),
]);

export const staffOffers = pgTable("staff_offers", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	game_id: uuid().notNull(),
	club_id: uuid().notNull(),
	season_number: integer().notNull(),
	offered_card_ids: uuid().array().notNull(),
	chosen_card_id: uuid(),
	status: text().default('open').notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
	resolved_at: timestamptz(),
}, (table) => [
	index("staff_offers_club_season_status_idx").using("btree", table.club_id.asc().nullsLast(), table.season_number.asc().nullsLast(), table.status.asc().nullsLast()),
	uniqueIndex("staff_offers_open_per_club").using("btree", table.club_id.asc().nullsLast(), table.season_number.asc().nullsLast()).where(sql`(status = 'open'::text)`),
	foreignKey({
			columns: [table.chosen_card_id],
			foreignColumns: [staffCards.id],
			name: "staff_offers_chosen_card_id_fkey"
		}),
	foreignKey({
			columns: [table.club_id],
			foreignColumns: [clubs.id],
			name: "staff_offers_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.game_id],
			foreignColumns: [games.id],
			name: "staff_offers_game_id_fkey"
		}).onDelete("cascade"),
	check("staff_offers_status_check", sql`status = ANY (ARRAY['open'::text, 'resolved'::text, 'declined'::text])`),
]);

export const gameMembers = pgTable("game_members", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	game_id: uuid().notNull(),
	clerk_user_id: text().notNull(),
	display_name: text().notNull(),
	image_url: text(),
	is_host: boolean().default(false).notNull(),
	phase_done: boolean().default(false).notNull(),
	phase_done_at: timestamptz(),
	joined_at: timestamptz().default(sql`now()`).notNull(),
}, (table) => [
	index("game_members_game_joined_at_idx").using("btree", table.game_id.asc().nullsLast(), table.joined_at.asc().nullsLast()),
	foreignKey({
			columns: [table.game_id],
			foreignColumns: [games.id],
			name: "game_members_game_id_fkey"
		}).onDelete("cascade"),
	unique("game_members_game_id_clerk_user_id_key").on(table.game_id, table.clerk_user_id),
]);

export const draftRounds = pgTable("draft_rounds", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	game_id: uuid().notNull(),
	round_index: integer().notNull(),
	board_player_ids: uuid().array().notNull(),
	pick_order_club_ids: uuid().array().notNull(),
	picks: jsonb().default([]).notNull(),
	completed: boolean().default(false).notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
}, (table) => [
	index("draft_rounds_game_completed_round_idx").using("btree", table.game_id.asc().nullsLast(), table.completed.asc().nullsLast(), table.round_index.desc().nullsFirst()),
	foreignKey({
			columns: [table.game_id],
			foreignColumns: [games.id],
			name: "draft_rounds_game_id_fkey"
		}).onDelete("cascade"),
	unique("draft_rounds_game_id_round_index_key").on(table.game_id, table.round_index),
]);

export const auctions = pgTable("auctions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	game_id: uuid().notNull(),
	player_id: uuid().notNull(),
	status: auctionStatus().default('scheduled').notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	minimum_bid: bigint({ mode: "number" }).default(0).notNull(),
	winning_club_id: uuid(),
	opened_by_club_id: uuid(),
	season_number: integer().default(1).notNull(),
	auction_index: integer().default(0).notNull(),
	current_bid_club_id: uuid(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	current_amount: bigint({ mode: "number" }).default(0).notNull(),
	turn_started_at: timestamptz(),
	passed_club_ids: uuid().array().default(sql`'{}'`).notNull(),
	bid_order_club_ids: uuid().array().default(sql`'{}'`).notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
	resolved_at: timestamptz(),
}, (table) => [
	index("auctions_game_season_index_idx").using("btree", table.game_id.asc().nullsLast(), table.season_number.asc().nullsLast(), table.auction_index.asc().nullsLast()),
	foreignKey({
			columns: [table.current_bid_club_id],
			foreignColumns: [clubs.id],
			name: "auctions_current_bid_club_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.game_id],
			foreignColumns: [games.id],
			name: "auctions_game_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.opened_by_club_id],
			foreignColumns: [clubs.id],
			name: "auctions_opened_by_club_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.player_id],
			foreignColumns: [players.id],
			name: "auctions_player_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.winning_club_id],
			foreignColumns: [clubs.id],
			name: "auctions_winning_club_id_fkey"
		}).onDelete("set null"),
	unique("auctions_game_id_season_number_auction_index_key").on(table.game_id, table.season_number, table.auction_index),
	check("auctions_auction_index_check", sql`auction_index >= 0`),
	check("auctions_current_amount_check", sql`current_amount >= 0`),
]);

export const transactions = pgTable("transactions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	game_id: uuid().notNull(),
	club_id: uuid(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	amount: bigint({ mode: "number" }).notNull(),
	reason: text().notNull(),
	metadata: jsonb().default({}).notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
}, (table) => [
	index("transactions_game_club_reason_created_at_idx").using("btree", table.game_id.asc().nullsLast(), table.club_id.asc().nullsLast(), table.reason.asc().nullsLast(), table.created_at.desc().nullsFirst()),
	index("transactions_metadata_gin_idx").using("gin", table.metadata.op("jsonb_path_ops")),
	foreignKey({
			columns: [table.club_id],
			foreignColumns: [clubs.id],
			name: "transactions_club_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.game_id],
			foreignColumns: [games.id],
			name: "transactions_game_id_fkey"
		}).onDelete("cascade"),
]);

export const cpuLineups = pgTable("cpu_lineups", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	cpu_team_id: uuid().notNull(),
	display_name: text().notNull(),
	def_stars: numeric({ precision: 4, scale: 1, mode: "number" }).notNull(),
	mid_stars: numeric({ precision: 4, scale: 1, mode: "number" }).notNull(),
	att_stars: numeric({ precision: 4, scale: 1, mode: "number" }).notNull(),
	sort_order: integer().default(0).notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
}, (table) => [
	foreignKey({
			columns: [table.cpu_team_id],
			foreignColumns: [cpuTeams.id],
			name: "cpu_lineups_cpu_team_id_fkey"
		}).onDelete("cascade"),
	unique("cpu_lineups_cpu_team_id_sort_order_key").on(table.cpu_team_id, table.sort_order),
	check("cpu_lineups_att_stars_check", sql`att_stars >= (0)::numeric`),
	check("cpu_lineups_def_stars_check", sql`def_stars >= (0)::numeric`),
	check("cpu_lineups_mid_stars_check", sql`mid_stars >= (0)::numeric`),
]);

export const seasonParticipants = pgTable("season_participants", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	game_id: uuid().notNull(),
	season_number: integer().notNull(),
	kind: text().notNull(),
	club_id: uuid(),
	cpu_team_id: uuid(),
	display_name: text().notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
}, (table) => [
	foreignKey({
			columns: [table.club_id],
			foreignColumns: [clubs.id],
			name: "season_participants_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.cpu_team_id],
			foreignColumns: [cpuTeams.id],
			name: "season_participants_cpu_team_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.game_id],
			foreignColumns: [games.id],
			name: "season_participants_game_id_fkey"
		}).onDelete("cascade"),
	unique("season_participants_game_id_season_number_club_id_key").on(table.game_id, table.season_number, table.club_id),
	unique("season_participants_game_id_season_number_cpu_team_id_key").on(table.game_id, table.season_number, table.cpu_team_id),
	check("season_participants_check", sql`((kind = 'human'::text) AND (club_id IS NOT NULL) AND (cpu_team_id IS NULL)) OR ((kind = 'cpu'::text) AND (cpu_team_id IS NOT NULL) AND (club_id IS NULL))`),
	check("season_participants_kind_check", sql`kind = ANY (ARRAY['human'::text, 'cpu'::text])`),
]);

export const fixtures = pgTable("fixtures", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	game_id: uuid().notNull(),
	season_number: integer().notNull(),
	matchday: integer().notNull(),
	home_participant_id: uuid().notNull(),
	away_participant_id: uuid().notNull(),
	home_cpu_lineup_id: uuid(),
	away_cpu_lineup_id: uuid(),
	home_lineup_locked: boolean().default(false).notNull(),
	away_lineup_locked: boolean().default(false).notNull(),
	home_locked_def: integer(),
	home_locked_mid: integer(),
	home_locked_att: integer(),
	away_locked_def: integer(),
	away_locked_mid: integer(),
	away_locked_att: integer(),
	status: text().default('scheduled').notNull(),
	match_state: text().default('scheduled').notNull(),
	current_third: integer().default(0).notNull(),
	home_ready_for_next_third: boolean().default(false).notNull(),
	away_ready_for_next_third: boolean().default(false).notNull(),
	partial_result: jsonb(),
	home_score: integer(),
	away_score: integer(),
	home_third_points: numeric({ precision: 3, scale: 1, mode: "number" }),
	away_third_points: numeric({ precision: 3, scale: 1, mode: "number" }),
	result: jsonb(),
	derby_day: boolean().default(false).notNull(),
	retro_win_used: boolean().default(false).notNull(),
	retro_win_result: jsonb(),
	created_at: timestamptz().default(sql`now()`).notNull(),
	completed_at: timestamptz(),
	/** Superclub 2.0: hidden team talks before the last third. */
	home_talk: text(),
	away_talk: text(),
}, (table) => [
	index("fixtures_game_season_matchday_idx").using("btree", table.game_id.asc().nullsLast(), table.season_number.asc().nullsLast(), table.matchday.asc().nullsLast()),
	foreignKey({
			columns: [table.away_cpu_lineup_id],
			foreignColumns: [cpuLineups.id],
			name: "fixtures_away_cpu_lineup_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.away_participant_id],
			foreignColumns: [seasonParticipants.id],
			name: "fixtures_away_participant_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.game_id],
			foreignColumns: [games.id],
			name: "fixtures_game_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.home_cpu_lineup_id],
			foreignColumns: [cpuLineups.id],
			name: "fixtures_home_cpu_lineup_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.home_participant_id],
			foreignColumns: [seasonParticipants.id],
			name: "fixtures_home_participant_id_fkey"
		}).onDelete("cascade"),
	unique("fixtures_game_id_season_number_matchday_home_participant_id_key").on(table.game_id, table.season_number, table.matchday, table.home_participant_id, table.away_participant_id),
	check("fixtures_check", sql`home_participant_id <> away_participant_id`),
	check("fixtures_match_state_check", sql`match_state = ANY (ARRAY['scheduled'::text, 'in_progress'::text, 'completed'::text])`),
	check("fixtures_matchday_check", sql`matchday > 0`),
	check("fixtures_status_check", sql`status = ANY (ARRAY['scheduled'::text, 'completed'::text])`),
]);

export const gameChatMessages = pgTable("game_chat_messages", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	game_id: uuid().notNull(),
	clerk_user_id: text().notNull(),
	body: text().notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
}, (table) => [
	index("game_chat_messages_game_created_at_idx").using("btree", table.game_id.asc().nullsLast(), table.created_at.desc().nullsFirst()),
	foreignKey({
			columns: [table.game_id],
			foreignColumns: [games.id],
			name: "game_chat_messages_game_id_fkey"
		}).onDelete("cascade"),
	check("game_chat_messages_body_check", sql`char_length(body) BETWEEN 1 AND 500`),
]);

export const matchNews = pgTable("match_news", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	game_id: uuid().notNull(),
	fixture_id: uuid(),
	club_id: uuid(),
	category: text().notNull(),
	headline: text().notNull(),
	detail: text(),
	created_at: timestamptz().default(sql`now()`).notNull(),
	club_game_changer_id: uuid(),
}, (table) => [
	index("match_news_game_created_at_idx").using("btree", table.game_id.asc().nullsLast(), table.created_at.desc().nullsFirst()),
	index("match_news_game_fixture_created_at_idx").using("btree", table.game_id.asc().nullsLast(), table.fixture_id.asc().nullsLast(), table.created_at.desc().nullsFirst()),
	foreignKey({
			columns: [table.club_game_changer_id],
			foreignColumns: [clubGameChangers.id],
			name: "match_news_club_game_changer_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.club_id],
			foreignColumns: [clubs.id],
			name: "match_news_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.fixture_id],
			foreignColumns: [fixtures.id],
			name: "match_news_fixture_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.game_id],
			foreignColumns: [games.id],
			name: "match_news_game_id_fkey"
		}).onDelete("cascade"),
	check("match_news_category_check", sql`category = ANY (ARRAY['good_news'::text, 'bad_news'::text, 'secret_weapon'::text, 'injury'::text])`),
]);

export const clubPlayers = pgTable("club_players", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	club_id: uuid().notNull(),
	player_id: uuid().notNull(),
	custom_name: text(),
	current_stars: numeric({ precision: 3, scale: 1, mode: "number" }).notNull(),
	current_zone: lineupZone().default('bench').notNull(),
	injured: boolean().default(false).notNull(),
	lineup_slot: integer(),
	acquired_at: timestamptz().default(sql`now()`).notNull(),
	seasons_at_club: integer().default(1).notNull(),
	stars_at_acquisition: numeric({ precision: 3, scale: 1, mode: "number" }).notNull(),
	unavailable_until_season: integer(),
	injured_until_matchday: integer(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	purchase_price: bigint({ mode: "number" }),
	skill_max_bonus: numeric({ precision: 3, scale: 1, mode: "number" }).default(0).notNull(),
	/** Superclub 2.0: last season covered by the contract (4+ stars only). */
	contract_ends_season: integer(),
}, (table): PgTableExtraConfigValue[] => [
	index("club_players_club_acquired_at_idx").using("btree", table.club_id.asc().nullsLast(), table.acquired_at.asc().nullsLast()),
	index("club_players_club_zone_slot_idx").using("btree", table.club_id.asc().nullsLast(), table.current_zone.asc().nullsLast(), table.lineup_slot.asc().nullsLast()),
	foreignKey({
			columns: [table.club_id],
			foreignColumns: [clubs.id],
			name: "club_players_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.player_id],
			foreignColumns: [players.id],
			name: "club_players_player_id_fkey"
		}).onDelete("restrict"),
	unique("club_players_club_id_player_id_key").on(table.club_id, table.player_id),
	check("club_players_custom_name_check", sql`(custom_name IS NULL) OR (char_length(custom_name) <= 32)`),
	check("club_players_custom_name_length_check", sql`(custom_name IS NULL) OR (char_length(custom_name) <= 32)`),
]);

export const transferOffers = pgTable("transfer_offers", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	game_id: uuid().notNull(),
	season_number: integer().notNull(),
	from_club_id: uuid().notNull(),
	to_club_id: uuid().notNull(),
	parent_offer_id: uuid(),
	created_by_club_id: uuid(),
	responder_club_id: uuid(),
	target_club_player_id: uuid().notNull(),
	target_player_id: uuid().notNull(),
	offered_club_player_id: uuid(),
	offered_player_id: uuid(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	cash_amount: bigint({ mode: "number" }).default(0).notNull(),
	status: text().default('open').notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
	resolved_at: timestamptz(),
}, (table) => [
	index("transfer_offers_created_by_club_season_idx").using("btree", table.created_by_club_id.asc().nullsLast(), table.season_number.asc().nullsLast(), table.created_at.desc().nullsFirst()),
	index("transfer_offers_from_club_season_idx").using("btree", table.from_club_id.asc().nullsLast(), table.season_number.asc().nullsLast(), table.created_at.desc().nullsFirst()),
	index("transfer_offers_game_season_open_created_at_idx").using("btree", table.game_id.asc().nullsLast(), table.season_number.asc().nullsLast(), table.created_at.desc().nullsFirst()).where(sql`(status = 'open'::text)`),
	index("transfer_offers_game_season_status_idx").using("btree", table.game_id.asc().nullsLast(), table.season_number.asc().nullsLast(), table.status.asc().nullsLast()),
	uniqueIndex("transfer_offers_open_buyer_target_unique").using("btree", table.from_club_id.asc().nullsLast(), table.target_club_player_id.asc().nullsLast()).where(sql`(status = 'open'::text)`),
	uniqueIndex("transfer_offers_open_offered_player_unique").using("btree", table.offered_club_player_id.asc().nullsLast()).where(sql`((offered_club_player_id IS NOT NULL) AND (status = 'open'::text))`),
	index("transfer_offers_parent_offer_id_idx").using("btree", table.parent_offer_id.asc().nullsLast()),
	index("transfer_offers_responder_club_season_idx").using("btree", table.responder_club_id.asc().nullsLast(), table.season_number.asc().nullsLast(), table.created_at.desc().nullsFirst()),
	index("transfer_offers_to_club_season_idx").using("btree", table.to_club_id.asc().nullsLast(), table.season_number.asc().nullsLast(), table.created_at.desc().nullsFirst()),
	foreignKey({
			columns: [table.created_by_club_id],
			foreignColumns: [clubs.id],
			name: "transfer_offers_created_by_club_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.from_club_id],
			foreignColumns: [clubs.id],
			name: "transfer_offers_from_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.game_id],
			foreignColumns: [games.id],
			name: "transfer_offers_game_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.offered_club_player_id],
			foreignColumns: [clubPlayers.id],
			name: "transfer_offers_offered_club_player_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.offered_player_id],
			foreignColumns: [players.id],
			name: "transfer_offers_offered_player_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.parent_offer_id],
			foreignColumns: [table.id],
			name: "transfer_offers_parent_offer_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.responder_club_id],
			foreignColumns: [clubs.id],
			name: "transfer_offers_responder_club_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.target_club_player_id],
			foreignColumns: [clubPlayers.id],
			name: "transfer_offers_target_club_player_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.target_player_id],
			foreignColumns: [players.id],
			name: "transfer_offers_target_player_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.to_club_id],
			foreignColumns: [clubs.id],
			name: "transfer_offers_to_club_id_fkey"
		}).onDelete("cascade"),
	check("transfer_offers_cash_amount_check", sql`cash_amount >= 0`),
	check("transfer_offers_check", sql`from_club_id <> to_club_id`),
	check("transfer_offers_check1", sql`((offered_club_player_id IS NULL) AND (offered_player_id IS NULL)) OR ((offered_club_player_id IS NOT NULL) AND (offered_player_id IS NOT NULL))`),
	check("transfer_offers_status_check", sql`status = ANY (ARRAY['open'::text, 'accepted'::text, 'declined'::text, 'cancelled'::text, 'countered'::text, 'expired'::text])`),
]);

export const staffCards = pgTable("staff_cards", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	content_key: text().notNull(),
	display_name: text().notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	price: bigint({ mode: "number" }).notNull(),
	effects: jsonb().default([]).notNull(),
	visibility: cardVisibility().default('private').notNull(),
}, (table) => [
	unique("staff_cards_content_key_key").on(table.content_key),
]);

export const poachRequests = pgTable("poach_requests", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	game_id: uuid().notNull(),
	season_number: integer().notNull(),
	from_club_id: uuid().notNull(),
	to_club_id: uuid().notNull(),
	target_club_player_id: uuid().notNull(),
	target_player_id: uuid().notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	cash_amount: bigint({ mode: "number" }).default(0).notNull(),
	status: text().default('open').notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
	resolved_at: timestamptz(),
}, (table) => [
	index("poach_requests_game_season_idx").using("btree", table.game_id.asc().nullsLast(), table.season_number.asc().nullsLast(), table.created_at.desc().nullsFirst()),
	uniqueIndex("poach_requests_open_buyer_target_unique").using("btree", table.from_club_id.asc().nullsLast(), table.target_club_player_id.asc().nullsLast()).where(sql`(status = 'open'::text)`),
	uniqueIndex("poach_requests_season_pair_unique").using("btree", table.game_id.asc().nullsLast(), table.season_number.asc().nullsLast(), table.from_club_id.asc().nullsLast(), table.to_club_id.asc().nullsLast()).where(sql`(status = ANY (ARRAY['open'::text, 'accepted'::text, 'declined'::text]))`),
	index("poach_requests_to_club_season_idx").using("btree", table.to_club_id.asc().nullsLast(), table.season_number.asc().nullsLast(), table.created_at.desc().nullsFirst()),
	foreignKey({
			columns: [table.from_club_id],
			foreignColumns: [clubs.id],
			name: "poach_requests_from_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.game_id],
			foreignColumns: [games.id],
			name: "poach_requests_game_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.target_club_player_id],
			foreignColumns: [clubPlayers.id],
			name: "poach_requests_target_club_player_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.target_player_id],
			foreignColumns: [players.id],
			name: "poach_requests_target_player_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.to_club_id],
			foreignColumns: [clubs.id],
			name: "poach_requests_to_club_id_fkey"
		}).onDelete("cascade"),
	check("poach_requests_cash_amount_check", sql`cash_amount >= 0`),
	check("poach_requests_check", sql`from_club_id <> to_club_id`),
	check("poach_requests_status_check", sql`status = ANY (ARRAY['open'::text, 'accepted'::text, 'declined'::text, 'cancelled'::text])`),
]);

export const investments = pgTable("investments", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	game_id: uuid().notNull(),
	club_id: uuid().notNull(),
	season_number: integer().notNull(),
	action: text().notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	cost: bigint({ mode: "number" }).default(0).notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
}, (table) => [
	index("investments_club_season_created_at_idx").using("btree", table.club_id.asc().nullsLast(), table.season_number.asc().nullsLast(), table.created_at.desc().nullsFirst()),
	uniqueIndex("investments_one_department_per_offseason").using("btree", table.club_id.asc().nullsLast(), table.season_number.asc().nullsLast(), table.action.asc().nullsLast()),
	foreignKey({
			columns: [table.club_id],
			foreignColumns: [clubs.id],
			name: "investments_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.game_id],
			foreignColumns: [games.id],
			name: "investments_game_id_fkey"
		}).onDelete("cascade"),
	check("investments_action_check", sql`action = ANY (ARRAY['training'::text, 'scouting'::text, 'stadium'::text, 'staff'::text, 'medical'::text, 'analytics'::text, 'youth_academy'::text, 'construction_yard'::text])`),
]);

export const gameChangerCards = pgTable("game_changer_cards", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	content_key: text().notNull(),
	display_name: text().notNull(),
	description: text().default("").notNull(),
	category: text().default('secret_weapon').notNull(),
	timing: text().default('after_match').notNull(),
	draw_weight: integer().default(1).notNull(),
	play_window: text(),
	effects: jsonb().default([]).notNull(),
	visibility: cardVisibility().default('private').notNull(),
}, (table) => [
	unique("game_changer_cards_content_key_key").on(table.content_key),
	check("game_changer_cards_category_check", sql`category = ANY (ARRAY['good_news'::text, 'bad_news'::text, 'secret_weapon'::text])`),
	check("game_changer_cards_play_window_check", sql`play_window = ANY (ARRAY['before_match'::text, 'during_match'::text, 'after_match'::text])`),
]);

export const bids = pgTable("bids", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	auction_id: uuid().notNull(),
	club_id: uuid().notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	amount: bigint({ mode: "number" }).notNull(),
	locked: boolean().default(false).notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
}, (table) => [
	index("bids_auction_created_at_idx").using("btree", table.auction_id.asc().nullsLast(), table.created_at.asc().nullsLast()),
	foreignKey({
			columns: [table.auction_id],
			foreignColumns: [auctions.id],
			name: "bids_auction_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.club_id],
			foreignColumns: [clubs.id],
			name: "bids_club_id_fkey"
		}).onDelete("cascade"),
	unique("bids_auction_id_club_id_key").on(table.auction_id, table.club_id),
	check("bids_amount_check", sql`amount >= 0`),
]);

export const continentalParticipants = pgTable("continental_participants", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	tournament_id: uuid().notNull(),
	kind: text().notNull(),
	club_id: uuid(),
	continental_cpu_team_id: uuid(),
	display_name: text().notNull(),
	bracket_seed: integer().notNull(),
	eliminated_round: integer(),
	created_at: timestamptz().default(sql`now()`).notNull(),
	cpu_strength_tier: text(),
}, (table) => [
	foreignKey({
			columns: [table.club_id],
			foreignColumns: [clubs.id],
			name: "continental_participants_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.continental_cpu_team_id],
			foreignColumns: [continentalCpuTeams.id],
			name: "continental_participants_continental_cpu_team_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.tournament_id],
			foreignColumns: [continentalTournaments.id],
			name: "continental_participants_tournament_id_fkey"
		}).onDelete("cascade"),
	unique("continental_participants_tournament_id_club_id_key").on(table.tournament_id, table.club_id),
	unique("continental_participants_tournament_id_continental_cpu_team_key").on(table.tournament_id, table.continental_cpu_team_id),
	check("continental_participants_check", sql`((kind = 'human'::text) AND (club_id IS NOT NULL) AND (continental_cpu_team_id IS NULL)) OR ((kind = 'cpu'::text) AND (continental_cpu_team_id IS NOT NULL) AND (club_id IS NULL))`),
	check("continental_participants_cpu_strength_tier_check", sql`(cpu_strength_tier IS NULL) OR (cpu_strength_tier = ANY (ARRAY['underdog'::text, 'schwer'::text, 'sehr_schwer'::text, 'elite'::text]))`),
	check("continental_participants_kind_check", sql`kind = ANY (ARRAY['human'::text, 'cpu'::text])`),
]);

export const continentalTournaments = pgTable("continental_tournaments", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	game_id: uuid().notNull(),
	season_number: integer().notNull(),
	status: text().default('setup').notNull(),
	bracket_size: integer().default(32).notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	prize_amount: bigint({ mode: "number" }).default(100000000).notNull(),
	winner_club_id: uuid(),
	current_round: integer().default(32).notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
}, (table) => [
	foreignKey({
			columns: [table.game_id],
			foreignColumns: [games.id],
			name: "continental_tournaments_game_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.winner_club_id],
			foreignColumns: [clubs.id],
			name: "continental_tournaments_winner_club_id_fkey"
		}).onDelete("set null"),
	unique("continental_tournaments_game_id_season_number_key").on(table.game_id, table.season_number),
	check("continental_tournaments_status_check", sql`status = ANY (ARRAY['setup'::text, 'in_progress'::text, 'completed'::text])`),
]);

export const players = pgTable("players", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	content_key: text().notNull(),
	display_name: text().notNull(),
	position: playerPosition().notNull(),
	attacker_archetype: playerArchetype(),
	defender_archetype: playerArchetype(),
	role: text(),
	nationality: text(),
	age: integer(),
	age_group: text().default('prime').notNull(),
	eligible_positions: playerPosition().array().default(sql`'{}'`).notNull(),
	base_stars: numeric({ precision: 3, scale: 1, mode: "number" }).notNull(),
	potential_stars: numeric({ precision: 3, scale: 1, mode: "number" }).default(0).notNull(),
	skill_max: numeric({ precision: 3, scale: 1, mode: "number" }).default(5).notNull(),
	veteran_fallback: numeric({ precision: 3, scale: 1, mode: "number" }),
	chemistry: text().default('none').notNull(),
	chemistry_left: boolean().default(false).notNull(),
	chemistry_right: boolean().default(false).notNull(),
	chemistry_symbol: text().default('star').notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	scouting_price: bigint({ mode: "number" }).default(0).notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	minimum_bid: bigint({ mode: "number" }).default(0).notNull(),
	region: text().default('generic').notNull(),
	metadata: jsonb().default({}).notNull(),
	visibility: cardVisibility().default('private').notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
	card_tier: text().default('standard').notNull(),
	card_theme: text(),
}, (table) => [
	unique("players_content_key_key").on(table.content_key),
	check("players_age_check", sql`(age IS NULL) OR (age > 0)`),
	check("players_age_group_check", sql`age_group = ANY (ARRAY['talent'::text, 'prime'::text, 'veteran'::text])`),
	check("players_base_stars_check", sql`base_stars >= (0)::numeric`),
	check("players_card_tier_check", sql`card_tier = ANY (ARRAY['standard'::text, 'rare'::text, 'epic'::text, 'legend'::text, 'veteran'::text])`),
	check("players_chemistry_check", sql`chemistry = ANY (ARRAY['none'::text, 'left'::text, 'right'::text, 'both'::text])`),
	check("players_chemistry_left_check", sql`chemistry_left = ANY (ARRAY[true, false])`),
	check("players_chemistry_right_check", sql`chemistry_right = ANY (ARRAY[true, false])`),
	check("players_chemistry_symbol_check", sql`chemistry_symbol = ANY (ARRAY['star'::text, 'dot'::text, 'link'::text])`),
	check("players_potential_stars_check", sql`potential_stars >= (0)::numeric`),
	check("players_skill_max_check", sql`skill_max > (0)::numeric`),
	check("players_veteran_fallback_check", sql`(veteran_fallback IS NULL) OR (veteran_fallback >= (0)::numeric)`),
]);

export const clubTemplates = pgTable("club_templates", {
	id: text().primaryKey().notNull(),
	name: text().notNull(),
	slogan: text().notNull(),
	color: text().notNull(),
	tailwind: text().notNull(),
	vibe: text().notNull(),
	sort_order: integer().notNull(),
	is_active: boolean().default(true).notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
}, (table) => [
	unique("club_templates_name_key").on(table.name),
	unique("club_templates_sort_order_key").on(table.sort_order),
	check("club_templates_color_check", sql`color ~ '^#[0-9a-fA-F]{6}$'::text`),
]);

export const scoutingDraws = pgTable("scouting_draws", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	game_id: uuid().notNull(),
	club_id: uuid().notNull(),
	season_number: integer().notNull(),
	pile_key: text().notNull(),
	draw_index: integer().notNull(),
	player_id: uuid().notNull(),
	status: text().default('drawn').notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
	resolved_at: timestamptz(),
}, (table) => [
	index("scouting_draws_game_season_club_draw_idx").using("btree", table.game_id.asc().nullsLast(), table.season_number.asc().nullsLast(), table.club_id.asc().nullsLast(), table.draw_index.asc().nullsLast()),
	uniqueIndex("scouting_draws_open_player_unique").using("btree", table.game_id.asc().nullsLast(), table.season_number.asc().nullsLast(), table.player_id.asc().nullsLast()).where(sql`(status = 'drawn'::text)`),
	foreignKey({
			columns: [table.club_id],
			foreignColumns: [clubs.id],
			name: "scouting_draws_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.game_id],
			foreignColumns: [games.id],
			name: "scouting_draws_game_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.player_id],
			foreignColumns: [players.id],
			name: "scouting_draws_player_id_fkey"
		}).onDelete("restrict"),
	unique("scouting_draws_game_id_club_id_season_number_draw_index_key").on(table.game_id, table.club_id, table.season_number, table.draw_index),
	check("scouting_draws_draw_index_check", sql`draw_index >= 0`),
	check("scouting_draws_pile_key_check", sql`pile_key = ANY (ARRAY['europe'::text, 'africa'::text, 'asia'::text, 'north_america'::text, 'south_america'::text, 'oceania'::text])`),
	check("scouting_draws_status_check", sql`status = ANY (ARRAY['drawn'::text, 'bought'::text, 'passed'::text])`),
]);

export const gameSaves = pgTable("game_saves", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	game_id: uuid().notNull(),
	saved_by_clerk_user_id: text().notNull(),
	save_name: text().notNull(),
	save_version: integer().notNull(),
	phase: gamePhase().notNull(),
	snapshot: jsonb().notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
}, (table) => [
	foreignKey({
			columns: [table.game_id],
			foreignColumns: [games.id],
			name: "game_saves_game_id_fkey"
		}).onDelete("cascade"),
	unique("game_saves_game_id_save_version_key").on(table.game_id, table.save_version),
	check("game_saves_save_version_check", sql`save_version > 0`),
]);

export const continentalFixtures = pgTable("continental_fixtures", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	tournament_id: uuid().notNull(),
	round: integer().notNull(),
	match_index: integer().notNull(),
	home_participant_id: uuid().notNull(),
	away_participant_id: uuid().notNull(),
	home_continental_cpu_lineup_id: uuid(),
	away_continental_cpu_lineup_id: uuid(),
	home_lineup_locked: boolean().default(false).notNull(),
	away_lineup_locked: boolean().default(false).notNull(),
	home_locked_def: integer(),
	home_locked_mid: integer(),
	home_locked_att: integer(),
	away_locked_def: integer(),
	away_locked_mid: integer(),
	away_locked_att: integer(),
	status: text().default('scheduled').notNull(),
	match_state: text().default('scheduled').notNull(),
	current_third: integer().default(0).notNull(),
	home_ready_for_next_third: boolean().default(false).notNull(),
	away_ready_for_next_third: boolean().default(false).notNull(),
	partial_result: jsonb(),
	home_score: integer(),
	away_score: integer(),
	home_third_points: numeric({ precision: 3, scale: 1, mode: "number" }),
	away_third_points: numeric({ precision: 3, scale: 1, mode: "number" }),
	result: jsonb(),
	winner_participant_id: uuid(),
	created_at: timestamptz().default(sql`now()`).notNull(),
	completed_at: timestamptz(),
	home_cpu_formation_index: smallint(),
	away_cpu_formation_index: smallint(),
}, (table) => [
	foreignKey({
			columns: [table.away_continental_cpu_lineup_id],
			foreignColumns: [continentalCpuLineups.id],
			name: "continental_fixtures_away_continental_cpu_lineup_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.away_participant_id],
			foreignColumns: [continentalParticipants.id],
			name: "continental_fixtures_away_participant_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.home_continental_cpu_lineup_id],
			foreignColumns: [continentalCpuLineups.id],
			name: "continental_fixtures_home_continental_cpu_lineup_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.home_participant_id],
			foreignColumns: [continentalParticipants.id],
			name: "continental_fixtures_home_participant_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.tournament_id],
			foreignColumns: [continentalTournaments.id],
			name: "continental_fixtures_tournament_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.winner_participant_id],
			foreignColumns: [continentalParticipants.id],
			name: "continental_fixtures_winner_participant_id_fkey"
		}).onDelete("set null"),
	unique("continental_fixtures_tournament_id_round_match_index_key").on(table.tournament_id, table.round, table.match_index),
	check("continental_fixtures_away_cpu_formation_index_check", sql`(away_cpu_formation_index IS NULL) OR ((away_cpu_formation_index >= 0) AND (away_cpu_formation_index <= 2))`),
	check("continental_fixtures_check", sql`home_participant_id <> away_participant_id`),
	check("continental_fixtures_home_cpu_formation_index_check", sql`(home_cpu_formation_index IS NULL) OR ((home_cpu_formation_index >= 0) AND (home_cpu_formation_index <= 2))`),
	check("continental_fixtures_match_index_check", sql`match_index >= 0`),
	check("continental_fixtures_match_state_check", sql`match_state = ANY (ARRAY['scheduled'::text, 'in_progress'::text, 'completed'::text])`),
	check("continental_fixtures_round_check", sql`round = ANY (ARRAY[32, 16, 8, 4, 2, 1])`),
	check("continental_fixtures_status_check", sql`status = ANY (ARRAY['scheduled'::text, 'completed'::text])`),
]);

export const clubSponsorContracts = pgTable("club_sponsor_contracts", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	game_id: uuid().notNull(),
	club_id: uuid().notNull(),
	deal_id: text().notNull(),
	prestige_tier: text().notNull(),
	status: text().default('active').notNull(),
	signed_season: integer().notNull(),
	ends_season: integer().notNull(),
	seasons_elapsed: integer().default(0).notNull(),
	progress: jsonb().default({}).notNull(),
	reward_payload: jsonb(),
	resolved_season: integer(),
	resolved_at: timestamptz(),
	created_at: timestamptz().default(sql`now()`).notNull(),
}, (table) => [
	index("club_sponsor_contracts_club_created_at_idx").using("btree", table.club_id.asc().nullsLast(), table.created_at.asc().nullsLast()),
	index("club_sponsor_contracts_club_status_idx").using("btree", table.club_id.asc().nullsLast(), table.status.asc().nullsLast()),
	uniqueIndex("club_sponsor_contracts_one_active_idx").using("btree", table.club_id.asc().nullsLast()).where(sql`(status = 'active'::text)`),
	foreignKey({
			columns: [table.club_id],
			foreignColumns: [clubs.id],
			name: "club_sponsor_contracts_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.deal_id],
			foreignColumns: [sponsorDeals.id],
			name: "club_sponsor_contracts_deal_id_fkey"
		}),
	foreignKey({
			columns: [table.game_id],
			foreignColumns: [games.id],
			name: "club_sponsor_contracts_game_id_fkey"
		}).onDelete("cascade"),
	unique("club_sponsor_contracts_club_id_prestige_tier_key").on(table.club_id, table.prestige_tier),
	check("club_sponsor_contracts_prestige_tier_check", sql`prestige_tier = ANY (ARRAY['newly_promoted'::text, 'established'::text, 'mid_table'::text, 'title_contender'::text])`),
	check("club_sponsor_contracts_status_check", sql`status = ANY (ARRAY['active'::text, 'completed'::text, 'failed'::text, 'awaiting_reward_pick'::text])`),
]);

export const prestigeAwards = pgTable("prestige_awards", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	game_id: uuid().notNull(),
	club_id: uuid().notNull(),
	season_number: integer().notNull(),
	category: text().notNull(),
	ref: text().notNull(),
	points: integer().notNull(),
	metadata: jsonb().default({}).notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
}, (table) => [
	index("prestige_awards_club_created_idx").using("btree", table.club_id.asc().nullsLast(), table.created_at.desc().nullsFirst()),
	index("prestige_awards_game_club_idx").using("btree", table.game_id.asc().nullsLast(), table.club_id.asc().nullsLast(), table.season_number.desc().nullsFirst()),
	foreignKey({
			columns: [table.club_id],
			foreignColumns: [clubs.id],
			name: "prestige_awards_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.game_id],
			foreignColumns: [games.id],
			name: "prestige_awards_game_id_fkey"
		}).onDelete("cascade"),
	unique("prestige_awards_club_id_category_ref_key").on(table.club_id, table.category, table.ref),
	check("prestige_awards_points_check", sql`points <> 0`),
]);

export const clubs = pgTable("clubs", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	game_id: uuid().notNull(),
	clerk_user_id: text().notNull(),
	club_template_id: text(),
	club_name: text().notNull(),
	club_slogan: text(),
	club_color: text(),
	manager_name: text().notNull(),
	image_url: text(),
	is_ready: boolean().default(false).notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	money: bigint({ mode: "number" }).default(120000000).notNull(),
	points: integer().default(0).notNull(),
	season_rank: integer().default(1).notNull(),
	status: text().default('newly_promoted').notNull(),
	attractiveness_stars: integer().default(3).notNull(),
	stadium_level: integer().default(1).notNull(),
	scouting_level: integer().default(1).notNull(),
	training_level: integer().default(1).notNull(),
	offseason_scouting_capacity: integer(),
	offseason_training_capacity: integer(),
	supercup_cards: integer().default(0).notNull(),
	captain_boost_rank: integer(),
	captain_club_player_id: uuid(),
	squad_stars: integer().default(0).notNull(),
	squad_size: integer().default(0).notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
	status_override: text(),
	status_override_until_season: integer(),
	stadium_level_cap: integer(),
	stadium_level_cap_until_season: integer(),
	medical_center_level: integer().default(0).notNull(),
	analytics_hub_level: integer().default(0).notNull(),
	youth_academy_level: integer().default(0).notNull(),
	construction_yard_built: boolean().default(false).notNull(),
	medical_heals_used_season: integer().default(0).notNull(),
	staff_heals_window: text(),
	staff_heals_used: integer().default(0).notNull(),
	nlz_archetype_respecs_used_season: integer().default(0).notNull(),
	prestige_points: integer().default(0).notNull(),
	continental_wins: integer().default(0).notNull(),
	philosophy_id: text(),
	philosophy_fulfilled: boolean().default(false).notNull(),
	prestige_state: jsonb().default({}).notNull(),
}, (table): PgTableExtraConfigValue[] => [
	index("clubs_game_created_at_idx").using("btree", table.game_id.asc().nullsLast(), table.created_at.asc().nullsLast()),
	uniqueIndex("clubs_game_template_unique").using("btree", table.game_id.asc().nullsLast(), table.club_template_id.asc().nullsLast()).where(sql`(club_template_id IS NOT NULL)`),
	foreignKey({
			columns: [table.captain_club_player_id],
			foreignColumns: [clubPlayers.id],
			name: "clubs_captain_club_player_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.club_template_id],
			foreignColumns: [clubTemplates.id],
			name: "clubs_club_template_id_fkey"
		}),
	foreignKey({
			columns: [table.game_id],
			foreignColumns: [games.id],
			name: "clubs_game_id_fkey"
		}).onDelete("cascade"),
	unique("clubs_game_id_clerk_user_id_key").on(table.game_id, table.clerk_user_id),
	check("clubs_analytics_hub_level_check", sql`(analytics_hub_level >= 0) AND (analytics_hub_level <= 3)`),
	check("clubs_attractiveness_stars_check", sql`(attractiveness_stars >= 1) AND (attractiveness_stars <= 6)`),
	check("clubs_club_color_check", sql`(club_color IS NULL) OR (club_color ~ '^#[0-9a-fA-F]{6}$'::text)`),
	check("clubs_continental_wins_check", sql`continental_wins >= 0`),
	check("clubs_medical_center_level_check", sql`(medical_center_level >= 0) AND (medical_center_level <= 3)`),
	check("clubs_medical_heals_used_season_check", sql`medical_heals_used_season >= 0`),
	check("clubs_nlz_archetype_respecs_used_season_check", sql`nlz_archetype_respecs_used_season >= 0`),
	check("clubs_scouting_level_check", sql`(scouting_level >= 1) AND (scouting_level <= 4)`),
	check("clubs_stadium_level_check", sql`(stadium_level >= 1) AND (stadium_level <= 4)`),
	check("clubs_training_level_check", sql`(training_level >= 1) AND (training_level <= 4)`),
	check("clubs_youth_academy_level_check", sql`(youth_academy_level >= 0) AND (youth_academy_level <= 3)`),
]);

export const gameEvents = pgTable("game_events", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	game_id: uuid().notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	seq: bigint({ mode: "number" }).notNull(),
	type: text().notNull(),
	actor_clerk_user_id: text(),
	payload: jsonb().default({}).notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
}, (table) => [
	index("game_events_game_created_at_idx").using("btree", table.game_id.asc().nullsLast(), table.created_at.desc().nullsFirst()),
	index("game_events_game_seq_desc_idx").using("btree", table.game_id.asc().nullsLast(), table.seq.desc().nullsFirst()),
	index("game_events_game_seq_idx").using("btree", table.game_id.asc().nullsLast(), table.seq.asc().nullsLast()),
	foreignKey({
			columns: [table.game_id],
			foreignColumns: [games.id],
			name: "game_events_game_id_fkey"
		}).onDelete("cascade"),
	unique("game_events_game_id_seq_key").on(table.game_id, table.seq),
]);

export const games = pgTable("games", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	room_code: text().notNull(),
	phase: gamePhase().default('lobby').notNull(),
	settings: jsonb().default({"season_number":1,"squad_max_size":23,"starting_money":120000000,"max_draft_stars":3,"squad_draft_size":16,"archetypes_enabled":true,"sponsoring_enabled":true}).notNull(),
	host_clerk_user_id: text().notNull(),
	current_turn_club_id: uuid(),
	save_name: text().default('Superclub Spielstand').notNull(),
	save_status: text().default('active').notNull(),
	save_version: integer().default(1).notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	live_seq: bigint({ mode: "number" }).default(0).notNull(),
	last_saved_at: timestamptz().default(sql`now()`).notNull(),
	last_saved_by_clerk_user_id: text(),
	created_at: timestamptz().default(sql`now()`).notNull(),
	updated_at: timestamptz().default(sql`now()`).notNull(),
}, (table) => [
	foreignKey({
			columns: [table.current_turn_club_id],
			foreignColumns: [clubs.id],
			name: "games_current_turn_club_id_fkey"
		}).onDelete("set null"),
	unique("games_room_code_key").on(table.room_code),
	check("games_save_status_check", sql`save_status = ANY (ARRAY['active'::text, 'paused'::text, 'completed'::text])`),
	check("games_save_version_check", sql`save_version > 0`),
]);

export const cpuTeams = pgTable("cpu_teams", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	content_key: text().notNull(),
	display_name: text().notNull(),
	color: text().default('#52525b').notNull(),
	active: boolean().default(true).notNull(),
	strength_tier: text().default('schwach').notNull(),
	metadata: jsonb().default({}).notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
}, (table) => [
	unique("cpu_teams_content_key_key").on(table.content_key),
	check("cpu_teams_strength_tier_check", sql`strength_tier = ANY (ARRAY['stark'::text, 'mittel'::text, 'schwach'::text])`),
]);

export const continentalCpuTeams = pgTable("continental_cpu_teams", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	content_key: text().notNull(),
	display_name: text().notNull(),
	color: text().default('#52525b').notNull(),
	active: boolean().default(true).notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
}, (table) => [
	unique("continental_cpu_teams_content_key_key").on(table.content_key),
]);

export const continentalCpuLineups = pgTable("continental_cpu_lineups", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	continental_cpu_team_id: uuid().notNull(),
	display_name: text().notNull(),
	def_stars: numeric({ precision: 4, scale: 1, mode: "number" }).notNull(),
	mid_stars: numeric({ precision: 4, scale: 1, mode: "number" }).notNull(),
	att_stars: numeric({ precision: 4, scale: 1, mode: "number" }).notNull(),
	sort_order: integer().default(0).notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
}, (table) => [
	foreignKey({
			columns: [table.continental_cpu_team_id],
			foreignColumns: [continentalCpuTeams.id],
			name: "continental_cpu_lineups_continental_cpu_team_id_fkey"
		}).onDelete("cascade"),
	unique("continental_cpu_lineups_continental_cpu_team_id_sort_order_key").on(table.continental_cpu_team_id, table.sort_order),
	check("continental_cpu_lineups_att_stars_check", sql`att_stars >= (0)::numeric`),
	check("continental_cpu_lineups_def_stars_check", sql`def_stars >= (0)::numeric`),
	check("continental_cpu_lineups_mid_stars_check", sql`mid_stars >= (0)::numeric`),
]);

export const sponsorDeals = pgTable("sponsor_deals", {
	id: text().primaryKey().notNull(),
	prestige_tier: text().notNull(),
	display_name: text().notNull(),
	task_description: text().notNull(),
	flavor_text: text().default("").notNull(),
	objective_type: text().notNull(),
	objective_config: jsonb().default({}).notNull(),
	duration_seasons: integer().notNull(),
	reward_type: text().notNull(),
	reward_config: jsonb().default({}).notNull(),
	sort_order: integer().default(0).notNull(),
}, () => [
	check("sponsor_deals_duration_seasons_check", sql`(duration_seasons >= 1) AND (duration_seasons <= 3)`),
	check("sponsor_deals_prestige_tier_check", sql`prestige_tier = ANY (ARRAY['newly_promoted'::text, 'established'::text, 'mid_table'::text, 'title_contender'::text])`),
]);

export const clubGameChangers = pgTable("club_game_changers", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	club_id: uuid().notNull(),
	game_changer_card_id: uuid().notNull(),
	season_number: integer().default(1).notNull(),
	used_at: timestamptz(),
	fixture_id: uuid(),
	applied_third: integer(),
	applied_window: text(),
	status: text().default('resolved').notNull(),
	choice_payload: jsonb(),
	resolved_payload: jsonb(),
	created_at: timestamptz().default(sql`now()`).notNull(),
}, (table) => [
	index("club_game_changers_club_created_at_idx").using("btree", table.club_id.asc().nullsLast(), table.created_at.asc().nullsLast()),
	index("club_game_changers_club_season_created_at_idx").using("btree", table.club_id.asc().nullsLast(), table.season_number.asc().nullsLast(), table.created_at.asc().nullsLast()),
	foreignKey({
			columns: [table.club_id],
			foreignColumns: [clubs.id],
			name: "club_game_changers_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.fixture_id],
			foreignColumns: [fixtures.id],
			name: "club_game_changers_fixture_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.game_changer_card_id],
			foreignColumns: [gameChangerCards.id],
			name: "club_game_changers_game_changer_card_id_fkey"
		}).onDelete("restrict"),
	check("club_game_changers_status_check", sql`status = ANY (ARRAY['pending'::text, 'resolved'::text, 'consumed'::text, 'expired'::text])`),
]);

export const clubPendingEffects = pgTable("club_pending_effects", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	club_id: uuid().notNull(),
	season_number: integer().default(1).notNull(),
	effect_type: text().notNull(),
	payload: jsonb().default({}).notNull(),
	scope: text().notNull(),
	consumed_at: timestamptz(),
	fixture_id: uuid(),
	source_club_game_changer_id: uuid(),
	created_at: timestamptz().default(sql`now()`).notNull(),
}, (table) => [
	index("club_pending_effects_club_scope_idx").using("btree", table.club_id.asc().nullsLast(), table.scope.asc().nullsLast()).where(sql`(consumed_at IS NULL)`),
	index("club_pending_effects_club_season_open_idx").using("btree", table.club_id.asc().nullsLast(), table.season_number.asc().nullsLast(), table.created_at.asc().nullsLast()).where(sql`(consumed_at IS NULL)`),
	foreignKey({
			columns: [table.club_id],
			foreignColumns: [clubs.id],
			name: "club_pending_effects_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.fixture_id],
			foreignColumns: [fixtures.id],
			name: "club_pending_effects_fixture_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.source_club_game_changer_id],
			foreignColumns: [clubGameChangers.id],
			name: "club_pending_effects_source_club_game_changer_id_fkey"
		}).onDelete("set null"),
	check("club_pending_effects_scope_check", sql`scope = ANY (ARRAY['next_match'::text, 'next_transfer'::text, 'next_offseason'::text, 'current_offseason'::text, 'this_season'::text])`),
]);

export const seasonStandings = pgTable("season_standings", {
	game_id: uuid().notNull(),
	season_number: integer().notNull(),
	participant_id: uuid().notNull(),
	played: integer().default(0).notNull(),
	wins: integer().default(0).notNull(),
	draws: integer().default(0).notNull(),
	losses: integer().default(0).notNull(),
	match_points: integer().default(0).notNull(),
	manager_match_points: integer().default(0).notNull(),
	third_points_for: numeric({ precision: 5, scale: 1, mode: "number" }).default(0).notNull(),
	third_points_against: numeric({ precision: 5, scale: 1, mode: "number" }).default(0).notNull(),
	fixture_points_for: integer().default(0).notNull(),
	fixture_points_against: integer().default(0).notNull(),
	rank: integer().default(1).notNull(),
	updated_at: timestamptz().default(sql`now()`).notNull(),
}, (table) => [
	index("season_standings_game_season_rank_idx").using("btree", table.game_id.asc().nullsLast(), table.season_number.asc().nullsLast(), table.rank.asc().nullsLast()),
	foreignKey({
			columns: [table.game_id],
			foreignColumns: [games.id],
			name: "season_standings_game_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.participant_id],
			foreignColumns: [seasonParticipants.id],
			name: "season_standings_participant_id_fkey"
		}).onDelete("cascade"),
	primaryKey({ columns: [table.game_id, table.season_number, table.participant_id], name: "season_standings_pkey"}),
]);

/** Superclub 2.0: board goal and season sponsor a club picked for a season. */
export const clubSeasonGoals = pgTable("club_season_goals", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	game_id: uuid().notNull().references(() => games.id, { onDelete: "cascade" }),
	club_id: uuid().notNull().references(() => clubs.id, { onDelete: "cascade" }),
	season_number: integer().notNull(),
	kind: text().notNull(),
	option_id: text().notNull(),
	/** Highest league rank that still fulfils the goal; null: nothing to fulfil. */
	target_rank: integer(),
	status: text().default('open').notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
	resolved_at: timestamptz(),
}, (table) => [
	unique("club_season_goals_club_season_kind_key").on(table.club_id, table.season_number, table.kind),
	index("club_season_goals_game_season_idx").on(table.game_id, table.season_number),
	check("club_season_goals_kind_check", sql`kind = ANY (ARRAY['board'::text, 'sponsor'::text])`),
	check("club_season_goals_status_check", sql`status = ANY (ARRAY['open'::text, 'met'::text, 'failed'::text])`),
]);

/** Superclub 2.0: a star whose contract was not renewed, up for sealed bids. */
export const contractListings = pgTable("contract_listings", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	game_id: uuid().notNull().references(() => games.id, { onDelete: "cascade" }),
	season_number: integer().notNull(),
	player_id: uuid().notNull().references(() => players.id, { onDelete: "restrict" }),
	from_club_id: uuid().references(() => clubs.id, { onDelete: "set null" }),
	/** Current stars, own name and bonus of the player when released. */
	player_state: jsonb().default({}).notNull(),
	minimum_bid: bigint({ mode: "number" }).notNull(),
	status: text().default('open').notNull(),
	winning_club_id: uuid().references(() => clubs.id, { onDelete: "set null" }),
	price: bigint({ mode: "number" }),
	created_at: timestamptz().default(sql`now()`).notNull(),
	resolved_at: timestamptz(),
}, (table) => [
	unique("contract_listings_game_season_player_key").on(table.game_id, table.season_number, table.player_id),
	check("contract_listings_status_check", sql`status = ANY (ARRAY['open'::text, 'sold'::text, 'unsold'::text])`),
]);

/** Superclub 2.0: sealed bids; amount 0 means the club passed. Never sent to other managers before the reveal. */
export const contractBids = pgTable("contract_bids", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	listing_id: uuid().notNull().references(() => contractListings.id, { onDelete: "cascade" }),
	club_id: uuid().notNull().references(() => clubs.id, { onDelete: "cascade" }),
	amount: bigint({ mode: "number" }).notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
}, (table) => [
	unique("contract_bids_listing_club_key").on(table.listing_id, table.club_id),
	check("contract_bids_amount_check", sql`amount >= 0`),
]);

/** Superclub 2.0: "pick one of three" for academy talents and scouting orders. */
export const playerChoiceOffers = pgTable("player_choice_offers", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	game_id: uuid().notNull().references(() => games.id, { onDelete: "cascade" }),
	club_id: uuid().notNull().references(() => clubs.id, { onDelete: "cascade" }),
	season_number: integer().notNull(),
	kind: text().notNull(),
	offer_index: integer().notNull(),
	/** nlz: seeds of not yet created players. scouting_order: catalogue players. */
	candidates: jsonb().default([]).notNull(),
	criteria: jsonb().default({}).notNull(),
	cost: bigint({ mode: "number" }).default(0).notNull(),
	status: text().default('open').notNull(),
	chosen_index: integer(),
	created_at: timestamptz().default(sql`now()`).notNull(),
	resolved_at: timestamptz(),
}, (table) => [
	unique("player_choice_offers_club_season_kind_index_key").on(table.club_id, table.season_number, table.kind, table.offer_index),
	index("player_choice_offers_game_status_idx").on(table.game_id, table.status),
	check("player_choice_offers_kind_check", sql`kind = ANY (ARRAY['nlz'::text, 'scouting_order'::text])`),
	check("player_choice_offers_status_check", sql`status = ANY (ARRAY['open'::text, 'chosen'::text, 'declined'::text])`),
]);

/** Superclub 2.0: the "Superclub Zeitung" of a finished season. */
export const seasonChronicles = pgTable("season_chronicles", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	game_id: uuid().notNull().references(() => games.id, { onDelete: "cascade" }),
	season_number: integer().notNull(),
	content: jsonb().notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
}, (table) => [
	unique("season_chronicles_game_season_key").on(table.game_id, table.season_number),
]);
