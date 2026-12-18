import { pgTable, foreignKey, unique, uuid, timestamp, index, uniqueIndex, check, integer, text, boolean, jsonb, bigint, numeric, smallint, primaryKey, pgEnum, type PgTableExtraConfigValue } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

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
	clubId: uuid("club_id").notNull(),
	staffCardId: uuid("staff_card_id").notNull(),
	hiredAt: timestamp("hired_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.clubId],
			foreignColumns: [clubs.id],
			name: "club_staff_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.staffCardId],
			foreignColumns: [staffCards.id],
			name: "club_staff_staff_card_id_fkey"
		}).onDelete("restrict"),
	unique("club_staff_club_id_staff_card_id_key").on(table.clubId, table.staffCardId),
]);

export const staffOffers = pgTable("staff_offers", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	gameId: uuid("game_id").notNull(),
	clubId: uuid("club_id").notNull(),
	seasonNumber: integer("season_number").notNull(),
	offeredCardIds: uuid("offered_card_ids").array().notNull(),
	chosenCardId: uuid("chosen_card_id"),
	status: text().default('open').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	resolvedAt: timestamp("resolved_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("staff_offers_club_season_status_idx").using("btree", table.clubId.asc().nullsLast(), table.seasonNumber.asc().nullsLast(), table.status.asc().nullsLast()),
	uniqueIndex("staff_offers_open_per_club").using("btree", table.clubId.asc().nullsLast(), table.seasonNumber.asc().nullsLast()).where(sql`(status = 'open'::text)`),
	foreignKey({
			columns: [table.chosenCardId],
			foreignColumns: [staffCards.id],
			name: "staff_offers_chosen_card_id_fkey"
		}),
	foreignKey({
			columns: [table.clubId],
			foreignColumns: [clubs.id],
			name: "staff_offers_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.gameId],
			foreignColumns: [games.id],
			name: "staff_offers_game_id_fkey"
		}).onDelete("cascade"),
	check("staff_offers_status_check", sql`status = ANY (ARRAY['open'::text, 'resolved'::text, 'declined'::text])`),
]);

export const gameMembers = pgTable("game_members", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	gameId: uuid("game_id").notNull(),
	clerkUserId: text("clerk_user_id").notNull(),
	displayName: text("display_name").notNull(),
	imageUrl: text("image_url"),
	isHost: boolean("is_host").default(false).notNull(),
	phaseDone: boolean("phase_done").default(false).notNull(),
	phaseDoneAt: timestamp("phase_done_at", { withTimezone: true, mode: 'string' }),
	joinedAt: timestamp("joined_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("game_members_game_joined_at_idx").using("btree", table.gameId.asc().nullsLast(), table.joinedAt.asc().nullsLast()),
	foreignKey({
			columns: [table.gameId],
			foreignColumns: [games.id],
			name: "game_members_game_id_fkey"
		}).onDelete("cascade"),
	unique("game_members_game_id_clerk_user_id_key").on(table.gameId, table.clerkUserId),
]);

export const draftRounds = pgTable("draft_rounds", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	gameId: uuid("game_id").notNull(),
	roundIndex: integer("round_index").notNull(),
	boardPlayerIds: uuid("board_player_ids").array().notNull(),
	pickOrderClubIds: uuid("pick_order_club_ids").array().notNull(),
	picks: jsonb().default([]).notNull(),
	completed: boolean().default(false).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("draft_rounds_game_completed_round_idx").using("btree", table.gameId.asc().nullsLast(), table.completed.asc().nullsLast(), table.roundIndex.desc().nullsFirst()),
	foreignKey({
			columns: [table.gameId],
			foreignColumns: [games.id],
			name: "draft_rounds_game_id_fkey"
		}).onDelete("cascade"),
	unique("draft_rounds_game_id_round_index_key").on(table.gameId, table.roundIndex),
]);

export const auctions = pgTable("auctions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	gameId: uuid("game_id").notNull(),
	playerId: uuid("player_id").notNull(),
	status: auctionStatus().default('scheduled').notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	minimumBid: bigint("minimum_bid", { mode: "number" }).default(0).notNull(),
	winningClubId: uuid("winning_club_id"),
	openedByClubId: uuid("opened_by_club_id"),
	seasonNumber: integer("season_number").default(1).notNull(),
	auctionIndex: integer("auction_index").default(0).notNull(),
	currentBidClubId: uuid("current_bid_club_id"),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	currentAmount: bigint("current_amount", { mode: "number" }).default(0).notNull(),
	turnStartedAt: timestamp("turn_started_at", { withTimezone: true, mode: 'string' }),
	passedClubIds: uuid("passed_club_ids").array().default(sql`'{}'`).notNull(),
	bidOrderClubIds: uuid("bid_order_club_ids").array().default(sql`'{}'`).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	resolvedAt: timestamp("resolved_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("auctions_game_season_index_idx").using("btree", table.gameId.asc().nullsLast(), table.seasonNumber.asc().nullsLast(), table.auctionIndex.asc().nullsLast()),
	foreignKey({
			columns: [table.currentBidClubId],
			foreignColumns: [clubs.id],
			name: "auctions_current_bid_club_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.gameId],
			foreignColumns: [games.id],
			name: "auctions_game_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.openedByClubId],
			foreignColumns: [clubs.id],
			name: "auctions_opened_by_club_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.playerId],
			foreignColumns: [players.id],
			name: "auctions_player_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.winningClubId],
			foreignColumns: [clubs.id],
			name: "auctions_winning_club_id_fkey"
		}).onDelete("set null"),
	unique("auctions_game_id_season_number_auction_index_key").on(table.gameId, table.seasonNumber, table.auctionIndex),
	check("auctions_auction_index_check", sql`auction_index >= 0`),
	check("auctions_current_amount_check", sql`current_amount >= 0`),
]);

export const transactions = pgTable("transactions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	gameId: uuid("game_id").notNull(),
	clubId: uuid("club_id"),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	amount: bigint({ mode: "number" }).notNull(),
	reason: text().notNull(),
	metadata: jsonb().default({}).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("transactions_game_club_reason_created_at_idx").using("btree", table.gameId.asc().nullsLast(), table.clubId.asc().nullsLast(), table.reason.asc().nullsLast(), table.createdAt.desc().nullsFirst()),
	index("transactions_metadata_gin_idx").using("gin", table.metadata.op("jsonb_path_ops")),
	foreignKey({
			columns: [table.clubId],
			foreignColumns: [clubs.id],
			name: "transactions_club_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.gameId],
			foreignColumns: [games.id],
			name: "transactions_game_id_fkey"
		}).onDelete("cascade"),
]);

export const cpuLineups = pgTable("cpu_lineups", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	cpuTeamId: uuid("cpu_team_id").notNull(),
	displayName: text("display_name").notNull(),
	defStars: numeric("def_stars", { precision: 4, scale:  1 }).notNull(),
	midStars: numeric("mid_stars", { precision: 4, scale:  1 }).notNull(),
	attStars: numeric("att_stars", { precision: 4, scale:  1 }).notNull(),
	sortOrder: integer("sort_order").default(0).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.cpuTeamId],
			foreignColumns: [cpuTeams.id],
			name: "cpu_lineups_cpu_team_id_fkey"
		}).onDelete("cascade"),
	unique("cpu_lineups_cpu_team_id_sort_order_key").on(table.cpuTeamId, table.sortOrder),
	check("cpu_lineups_att_stars_check", sql`att_stars >= (0)::numeric`),
	check("cpu_lineups_def_stars_check", sql`def_stars >= (0)::numeric`),
	check("cpu_lineups_mid_stars_check", sql`mid_stars >= (0)::numeric`),
]);

export const seasonParticipants = pgTable("season_participants", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	gameId: uuid("game_id").notNull(),
	seasonNumber: integer("season_number").notNull(),
	kind: text().notNull(),
	clubId: uuid("club_id"),
	cpuTeamId: uuid("cpu_team_id"),
	displayName: text("display_name").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.clubId],
			foreignColumns: [clubs.id],
			name: "season_participants_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.cpuTeamId],
			foreignColumns: [cpuTeams.id],
			name: "season_participants_cpu_team_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.gameId],
			foreignColumns: [games.id],
			name: "season_participants_game_id_fkey"
		}).onDelete("cascade"),
	unique("season_participants_game_id_season_number_club_id_key").on(table.gameId, table.seasonNumber, table.clubId),
	unique("season_participants_game_id_season_number_cpu_team_id_key").on(table.gameId, table.seasonNumber, table.cpuTeamId),
	check("season_participants_check", sql`((kind = 'human'::text) AND (club_id IS NOT NULL) AND (cpu_team_id IS NULL)) OR ((kind = 'cpu'::text) AND (cpu_team_id IS NOT NULL) AND (club_id IS NULL))`),
	check("season_participants_kind_check", sql`kind = ANY (ARRAY['human'::text, 'cpu'::text])`),
]);

export const fixtures = pgTable("fixtures", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	gameId: uuid("game_id").notNull(),
	seasonNumber: integer("season_number").notNull(),
	matchday: integer().notNull(),
	homeParticipantId: uuid("home_participant_id").notNull(),
	awayParticipantId: uuid("away_participant_id").notNull(),
	homeCpuLineupId: uuid("home_cpu_lineup_id"),
	awayCpuLineupId: uuid("away_cpu_lineup_id"),
	homeLineupLocked: boolean("home_lineup_locked").default(false).notNull(),
	awayLineupLocked: boolean("away_lineup_locked").default(false).notNull(),
	homeLockedDef: integer("home_locked_def"),
	homeLockedMid: integer("home_locked_mid"),
	homeLockedAtt: integer("home_locked_att"),
	awayLockedDef: integer("away_locked_def"),
	awayLockedMid: integer("away_locked_mid"),
	awayLockedAtt: integer("away_locked_att"),
	status: text().default('scheduled').notNull(),
	matchState: text("match_state").default('scheduled').notNull(),
	currentThird: integer("current_third").default(0).notNull(),
	homeReadyForNextThird: boolean("home_ready_for_next_third").default(false).notNull(),
	awayReadyForNextThird: boolean("away_ready_for_next_third").default(false).notNull(),
	partialResult: jsonb("partial_result"),
	homeScore: integer("home_score"),
	awayScore: integer("away_score"),
	homeThirdPoints: numeric("home_third_points", { precision: 3, scale:  1 }),
	awayThirdPoints: numeric("away_third_points", { precision: 3, scale:  1 }),
	result: jsonb(),
	derbyDay: boolean("derby_day").default(false).notNull(),
	retroWinUsed: boolean("retro_win_used").default(false).notNull(),
	retroWinResult: jsonb("retro_win_result"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	completedAt: timestamp("completed_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("fixtures_game_season_matchday_idx").using("btree", table.gameId.asc().nullsLast(), table.seasonNumber.asc().nullsLast(), table.matchday.asc().nullsLast()),
	foreignKey({
			columns: [table.awayCpuLineupId],
			foreignColumns: [cpuLineups.id],
			name: "fixtures_away_cpu_lineup_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.awayParticipantId],
			foreignColumns: [seasonParticipants.id],
			name: "fixtures_away_participant_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.gameId],
			foreignColumns: [games.id],
			name: "fixtures_game_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.homeCpuLineupId],
			foreignColumns: [cpuLineups.id],
			name: "fixtures_home_cpu_lineup_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.homeParticipantId],
			foreignColumns: [seasonParticipants.id],
			name: "fixtures_home_participant_id_fkey"
		}).onDelete("cascade"),
	unique("fixtures_game_id_season_number_matchday_home_participant_id_key").on(table.gameId, table.seasonNumber, table.matchday, table.homeParticipantId, table.awayParticipantId),
	check("fixtures_check", sql`home_participant_id <> away_participant_id`),
	check("fixtures_match_state_check", sql`match_state = ANY (ARRAY['scheduled'::text, 'in_progress'::text, 'completed'::text])`),
	check("fixtures_matchday_check", sql`matchday > 0`),
	check("fixtures_status_check", sql`status = ANY (ARRAY['scheduled'::text, 'completed'::text])`),
]);

export const matchNews = pgTable("match_news", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	gameId: uuid("game_id").notNull(),
	fixtureId: uuid("fixture_id"),
	clubId: uuid("club_id"),
	category: text().notNull(),
	headline: text().notNull(),
	detail: text(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	clubGameChangerId: uuid("club_game_changer_id"),
}, (table) => [
	index("match_news_game_created_at_idx").using("btree", table.gameId.asc().nullsLast(), table.createdAt.desc().nullsFirst()),
	index("match_news_game_fixture_created_at_idx").using("btree", table.gameId.asc().nullsLast(), table.fixtureId.asc().nullsLast(), table.createdAt.desc().nullsFirst()),
	foreignKey({
			columns: [table.clubGameChangerId],
			foreignColumns: [clubGameChangers.id],
			name: "match_news_club_game_changer_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.clubId],
			foreignColumns: [clubs.id],
			name: "match_news_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.fixtureId],
			foreignColumns: [fixtures.id],
			name: "match_news_fixture_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.gameId],
			foreignColumns: [games.id],
			name: "match_news_game_id_fkey"
		}).onDelete("cascade"),
	check("match_news_category_check", sql`category = ANY (ARRAY['good_news'::text, 'bad_news'::text, 'secret_weapon'::text, 'injury'::text])`),
]);

export const clubPlayers = pgTable("club_players", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	clubId: uuid("club_id").notNull(),
	playerId: uuid("player_id").notNull(),
	customName: text("custom_name"),
	currentStars: numeric("current_stars", { precision: 3, scale:  1 }).notNull(),
	currentZone: lineupZone("current_zone").default('bench').notNull(),
	injured: boolean().default(false).notNull(),
	lineupSlot: integer("lineup_slot"),
	acquiredAt: timestamp("acquired_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	seasonsAtClub: integer("seasons_at_club").default(1).notNull(),
	starsAtAcquisition: numeric("stars_at_acquisition", { precision: 3, scale:  1 }).notNull(),
	unavailableUntilSeason: integer("unavailable_until_season"),
	injuredUntilMatchday: integer("injured_until_matchday"),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	purchasePrice: bigint("purchase_price", { mode: "number" }),
}, (table): PgTableExtraConfigValue[] => [
	index("club_players_club_acquired_at_idx").using("btree", table.clubId.asc().nullsLast(), table.acquiredAt.asc().nullsLast()),
	index("club_players_club_zone_slot_idx").using("btree", table.clubId.asc().nullsLast(), table.currentZone.asc().nullsLast(), table.lineupSlot.asc().nullsLast()),
	foreignKey({
			columns: [table.clubId],
			foreignColumns: [clubs.id],
			name: "club_players_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.playerId],
			foreignColumns: [players.id],
			name: "club_players_player_id_fkey"
		}).onDelete("restrict"),
	unique("club_players_club_id_player_id_key").on(table.clubId, table.playerId),
	check("club_players_custom_name_check", sql`(custom_name IS NULL) OR (char_length(custom_name) <= 32)`),
	check("club_players_custom_name_length_check", sql`(custom_name IS NULL) OR (char_length(custom_name) <= 32)`),
]);

export const transferOffers = pgTable("transfer_offers", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	gameId: uuid("game_id").notNull(),
	seasonNumber: integer("season_number").notNull(),
	fromClubId: uuid("from_club_id").notNull(),
	toClubId: uuid("to_club_id").notNull(),
	parentOfferId: uuid("parent_offer_id"),
	createdByClubId: uuid("created_by_club_id"),
	responderClubId: uuid("responder_club_id"),
	targetClubPlayerId: uuid("target_club_player_id").notNull(),
	targetPlayerId: uuid("target_player_id").notNull(),
	offeredClubPlayerId: uuid("offered_club_player_id"),
	offeredPlayerId: uuid("offered_player_id"),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	cashAmount: bigint("cash_amount", { mode: "number" }).default(0).notNull(),
	status: text().default('open').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	resolvedAt: timestamp("resolved_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("transfer_offers_created_by_club_season_idx").using("btree", table.createdByClubId.asc().nullsLast(), table.seasonNumber.asc().nullsLast(), table.createdAt.desc().nullsFirst()),
	index("transfer_offers_from_club_season_idx").using("btree", table.fromClubId.asc().nullsLast(), table.seasonNumber.asc().nullsLast(), table.createdAt.desc().nullsFirst()),
	index("transfer_offers_game_season_open_created_at_idx").using("btree", table.gameId.asc().nullsLast(), table.seasonNumber.asc().nullsLast(), table.createdAt.desc().nullsFirst()).where(sql`(status = 'open'::text)`),
	index("transfer_offers_game_season_status_idx").using("btree", table.gameId.asc().nullsLast(), table.seasonNumber.asc().nullsLast(), table.status.asc().nullsLast()),
	uniqueIndex("transfer_offers_open_buyer_target_unique").using("btree", table.fromClubId.asc().nullsLast(), table.targetClubPlayerId.asc().nullsLast()).where(sql`(status = 'open'::text)`),
	uniqueIndex("transfer_offers_open_offered_player_unique").using("btree", table.offeredClubPlayerId.asc().nullsLast()).where(sql`((offered_club_player_id IS NOT NULL) AND (status = 'open'::text))`),
	index("transfer_offers_parent_offer_id_idx").using("btree", table.parentOfferId.asc().nullsLast()),
	index("transfer_offers_responder_club_season_idx").using("btree", table.responderClubId.asc().nullsLast(), table.seasonNumber.asc().nullsLast(), table.createdAt.desc().nullsFirst()),
	index("transfer_offers_to_club_season_idx").using("btree", table.toClubId.asc().nullsLast(), table.seasonNumber.asc().nullsLast(), table.createdAt.desc().nullsFirst()),
	foreignKey({
			columns: [table.createdByClubId],
			foreignColumns: [clubs.id],
			name: "transfer_offers_created_by_club_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.fromClubId],
			foreignColumns: [clubs.id],
			name: "transfer_offers_from_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.gameId],
			foreignColumns: [games.id],
			name: "transfer_offers_game_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.offeredClubPlayerId],
			foreignColumns: [clubPlayers.id],
			name: "transfer_offers_offered_club_player_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.offeredPlayerId],
			foreignColumns: [players.id],
			name: "transfer_offers_offered_player_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.parentOfferId],
			foreignColumns: [table.id],
			name: "transfer_offers_parent_offer_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.responderClubId],
			foreignColumns: [clubs.id],
			name: "transfer_offers_responder_club_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.targetClubPlayerId],
			foreignColumns: [clubPlayers.id],
			name: "transfer_offers_target_club_player_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.targetPlayerId],
			foreignColumns: [players.id],
			name: "transfer_offers_target_player_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.toClubId],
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
	contentKey: text("content_key").notNull(),
	displayName: text("display_name").notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	price: bigint({ mode: "number" }).notNull(),
	effects: jsonb().default([]).notNull(),
	visibility: cardVisibility().default('private').notNull(),
}, (table) => [
	unique("staff_cards_content_key_key").on(table.contentKey),
]);

export const poachRequests = pgTable("poach_requests", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	gameId: uuid("game_id").notNull(),
	seasonNumber: integer("season_number").notNull(),
	fromClubId: uuid("from_club_id").notNull(),
	toClubId: uuid("to_club_id").notNull(),
	targetClubPlayerId: uuid("target_club_player_id").notNull(),
	targetPlayerId: uuid("target_player_id").notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	cashAmount: bigint("cash_amount", { mode: "number" }).default(0).notNull(),
	status: text().default('open').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	resolvedAt: timestamp("resolved_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("poach_requests_game_season_idx").using("btree", table.gameId.asc().nullsLast(), table.seasonNumber.asc().nullsLast(), table.createdAt.desc().nullsFirst()),
	uniqueIndex("poach_requests_open_buyer_target_unique").using("btree", table.fromClubId.asc().nullsLast(), table.targetClubPlayerId.asc().nullsLast()).where(sql`(status = 'open'::text)`),
	uniqueIndex("poach_requests_season_pair_unique").using("btree", table.gameId.asc().nullsLast(), table.seasonNumber.asc().nullsLast(), table.fromClubId.asc().nullsLast(), table.toClubId.asc().nullsLast()).where(sql`(status = ANY (ARRAY['open'::text, 'accepted'::text, 'declined'::text]))`),
	index("poach_requests_to_club_season_idx").using("btree", table.toClubId.asc().nullsLast(), table.seasonNumber.asc().nullsLast(), table.createdAt.desc().nullsFirst()),
	foreignKey({
			columns: [table.fromClubId],
			foreignColumns: [clubs.id],
			name: "poach_requests_from_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.gameId],
			foreignColumns: [games.id],
			name: "poach_requests_game_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.targetClubPlayerId],
			foreignColumns: [clubPlayers.id],
			name: "poach_requests_target_club_player_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.targetPlayerId],
			foreignColumns: [players.id],
			name: "poach_requests_target_player_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.toClubId],
			foreignColumns: [clubs.id],
			name: "poach_requests_to_club_id_fkey"
		}).onDelete("cascade"),
	check("poach_requests_cash_amount_check", sql`cash_amount >= 0`),
	check("poach_requests_check", sql`from_club_id <> to_club_id`),
	check("poach_requests_status_check", sql`status = ANY (ARRAY['open'::text, 'accepted'::text, 'declined'::text, 'cancelled'::text])`),
]);

export const investments = pgTable("investments", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	gameId: uuid("game_id").notNull(),
	clubId: uuid("club_id").notNull(),
	seasonNumber: integer("season_number").notNull(),
	action: text().notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	cost: bigint({ mode: "number" }).default(0).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("investments_club_season_created_at_idx").using("btree", table.clubId.asc().nullsLast(), table.seasonNumber.asc().nullsLast(), table.createdAt.desc().nullsFirst()),
	uniqueIndex("investments_one_department_per_offseason").using("btree", table.clubId.asc().nullsLast(), table.seasonNumber.asc().nullsLast(), table.action.asc().nullsLast()),
	foreignKey({
			columns: [table.clubId],
			foreignColumns: [clubs.id],
			name: "investments_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.gameId],
			foreignColumns: [games.id],
			name: "investments_game_id_fkey"
		}).onDelete("cascade"),
	check("investments_action_check", sql`action = ANY (ARRAY['training'::text, 'scouting'::text, 'stadium'::text, 'staff'::text, 'medical'::text, 'analytics'::text, 'youth_academy'::text, 'construction_yard'::text])`),
]);

export const gameChangerCards = pgTable("game_changer_cards", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	contentKey: text("content_key").notNull(),
	displayName: text("display_name").notNull(),
	description: text().default("").notNull(),
	category: text().default('secret_weapon').notNull(),
	timing: text().default('after_match').notNull(),
	drawWeight: integer("draw_weight").default(1).notNull(),
	playWindow: text("play_window"),
	effects: jsonb().default([]).notNull(),
	visibility: cardVisibility().default('private').notNull(),
}, (table) => [
	unique("game_changer_cards_content_key_key").on(table.contentKey),
	check("game_changer_cards_category_check", sql`category = ANY (ARRAY['good_news'::text, 'bad_news'::text, 'secret_weapon'::text])`),
	check("game_changer_cards_play_window_check", sql`play_window = ANY (ARRAY['before_match'::text, 'during_match'::text, 'after_match'::text])`),
]);

export const bids = pgTable("bids", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	auctionId: uuid("auction_id").notNull(),
	clubId: uuid("club_id").notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	amount: bigint({ mode: "number" }).notNull(),
	locked: boolean().default(false).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("bids_auction_created_at_idx").using("btree", table.auctionId.asc().nullsLast(), table.createdAt.asc().nullsLast()),
	foreignKey({
			columns: [table.auctionId],
			foreignColumns: [auctions.id],
			name: "bids_auction_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.clubId],
			foreignColumns: [clubs.id],
			name: "bids_club_id_fkey"
		}).onDelete("cascade"),
	unique("bids_auction_id_club_id_key").on(table.auctionId, table.clubId),
	check("bids_amount_check", sql`amount >= 0`),
]);

export const continentalParticipants = pgTable("continental_participants", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	tournamentId: uuid("tournament_id").notNull(),
	kind: text().notNull(),
	clubId: uuid("club_id"),
	continentalCpuTeamId: uuid("continental_cpu_team_id"),
	displayName: text("display_name").notNull(),
	bracketSeed: integer("bracket_seed").notNull(),
	eliminatedRound: integer("eliminated_round"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	cpuStrengthTier: text("cpu_strength_tier"),
}, (table) => [
	foreignKey({
			columns: [table.clubId],
			foreignColumns: [clubs.id],
			name: "continental_participants_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.continentalCpuTeamId],
			foreignColumns: [continentalCpuTeams.id],
			name: "continental_participants_continental_cpu_team_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.tournamentId],
			foreignColumns: [continentalTournaments.id],
			name: "continental_participants_tournament_id_fkey"
		}).onDelete("cascade"),
	unique("continental_participants_tournament_id_club_id_key").on(table.tournamentId, table.clubId),
	unique("continental_participants_tournament_id_continental_cpu_team_key").on(table.tournamentId, table.continentalCpuTeamId),
	check("continental_participants_check", sql`((kind = 'human'::text) AND (club_id IS NOT NULL) AND (continental_cpu_team_id IS NULL)) OR ((kind = 'cpu'::text) AND (continental_cpu_team_id IS NOT NULL) AND (club_id IS NULL))`),
	check("continental_participants_cpu_strength_tier_check", sql`(cpu_strength_tier IS NULL) OR (cpu_strength_tier = ANY (ARRAY['underdog'::text, 'schwer'::text, 'sehr_schwer'::text, 'elite'::text]))`),
	check("continental_participants_kind_check", sql`kind = ANY (ARRAY['human'::text, 'cpu'::text])`),
]);

export const continentalTournaments = pgTable("continental_tournaments", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	gameId: uuid("game_id").notNull(),
	seasonNumber: integer("season_number").notNull(),
	status: text().default('setup').notNull(),
	bracketSize: integer("bracket_size").default(32).notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	prizeAmount: bigint("prize_amount", { mode: "number" }).default(100000000).notNull(),
	winnerClubId: uuid("winner_club_id"),
	currentRound: integer("current_round").default(32).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.gameId],
			foreignColumns: [games.id],
			name: "continental_tournaments_game_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.winnerClubId],
			foreignColumns: [clubs.id],
			name: "continental_tournaments_winner_club_id_fkey"
		}).onDelete("set null"),
	unique("continental_tournaments_game_id_season_number_key").on(table.gameId, table.seasonNumber),
	check("continental_tournaments_status_check", sql`status = ANY (ARRAY['setup'::text, 'in_progress'::text, 'completed'::text])`),
]);

export const players = pgTable("players", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	contentKey: text("content_key").notNull(),
	displayName: text("display_name").notNull(),
	position: playerPosition().notNull(),
	attackerArchetype: playerArchetype("attacker_archetype"),
	defenderArchetype: playerArchetype("defender_archetype"),
	role: text(),
	nationality: text(),
	age: integer(),
	ageGroup: text("age_group").default('prime').notNull(),
	eligiblePositions: playerPosition("eligible_positions").array().default(sql`'{}'`).notNull(),
	baseStars: numeric("base_stars", { precision: 3, scale:  1 }).notNull(),
	potentialStars: numeric("potential_stars", { precision: 3, scale:  1 }).default('0').notNull(),
	skillMax: numeric("skill_max", { precision: 3, scale:  1 }).default('5').notNull(),
	veteranFallback: numeric("veteran_fallback", { precision: 3, scale:  1 }),
	chemistry: text().default('none').notNull(),
	chemistryLeft: boolean("chemistry_left").default(false).notNull(),
	chemistryRight: boolean("chemistry_right").default(false).notNull(),
	chemistrySymbol: text("chemistry_symbol").default('star').notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	scoutingPrice: bigint("scouting_price", { mode: "number" }).default(0).notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	minimumBid: bigint("minimum_bid", { mode: "number" }).default(0).notNull(),
	region: text().default('generic').notNull(),
	metadata: jsonb().default({}).notNull(),
	visibility: cardVisibility().default('private').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	cardTier: text("card_tier").default('standard').notNull(),
	cardTheme: text("card_theme"),
}, (table) => [
	unique("players_content_key_key").on(table.contentKey),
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
	sortOrder: integer("sort_order").notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("club_templates_name_key").on(table.name),
	unique("club_templates_sort_order_key").on(table.sortOrder),
	check("club_templates_color_check", sql`color ~ '^#[0-9a-fA-F]{6}$'::text`),
]);

export const scoutingDraws = pgTable("scouting_draws", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	gameId: uuid("game_id").notNull(),
	clubId: uuid("club_id").notNull(),
	seasonNumber: integer("season_number").notNull(),
	pileKey: text("pile_key").notNull(),
	drawIndex: integer("draw_index").notNull(),
	playerId: uuid("player_id").notNull(),
	status: text().default('drawn').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	resolvedAt: timestamp("resolved_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("scouting_draws_game_season_club_draw_idx").using("btree", table.gameId.asc().nullsLast(), table.seasonNumber.asc().nullsLast(), table.clubId.asc().nullsLast(), table.drawIndex.asc().nullsLast()),
	uniqueIndex("scouting_draws_open_player_unique").using("btree", table.gameId.asc().nullsLast(), table.seasonNumber.asc().nullsLast(), table.playerId.asc().nullsLast()).where(sql`(status = 'drawn'::text)`),
	foreignKey({
			columns: [table.clubId],
			foreignColumns: [clubs.id],
			name: "scouting_draws_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.gameId],
			foreignColumns: [games.id],
			name: "scouting_draws_game_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.playerId],
			foreignColumns: [players.id],
			name: "scouting_draws_player_id_fkey"
		}).onDelete("restrict"),
	unique("scouting_draws_game_id_club_id_season_number_draw_index_key").on(table.gameId, table.clubId, table.seasonNumber, table.drawIndex),
	check("scouting_draws_draw_index_check", sql`draw_index >= 0`),
	check("scouting_draws_pile_key_check", sql`pile_key = ANY (ARRAY['europe'::text, 'africa'::text, 'asia'::text, 'north_america'::text, 'south_america'::text, 'oceania'::text])`),
	check("scouting_draws_status_check", sql`status = ANY (ARRAY['drawn'::text, 'bought'::text, 'passed'::text])`),
]);

export const gameSaves = pgTable("game_saves", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	gameId: uuid("game_id").notNull(),
	savedByClerkUserId: text("saved_by_clerk_user_id").notNull(),
	saveName: text("save_name").notNull(),
	saveVersion: integer("save_version").notNull(),
	phase: gamePhase().notNull(),
	snapshot: jsonb().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.gameId],
			foreignColumns: [games.id],
			name: "game_saves_game_id_fkey"
		}).onDelete("cascade"),
	unique("game_saves_game_id_save_version_key").on(table.gameId, table.saveVersion),
	check("game_saves_save_version_check", sql`save_version > 0`),
]);

export const continentalFixtures = pgTable("continental_fixtures", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	tournamentId: uuid("tournament_id").notNull(),
	round: integer().notNull(),
	matchIndex: integer("match_index").notNull(),
	homeParticipantId: uuid("home_participant_id").notNull(),
	awayParticipantId: uuid("away_participant_id").notNull(),
	homeContinentalCpuLineupId: uuid("home_continental_cpu_lineup_id"),
	awayContinentalCpuLineupId: uuid("away_continental_cpu_lineup_id"),
	homeLineupLocked: boolean("home_lineup_locked").default(false).notNull(),
	awayLineupLocked: boolean("away_lineup_locked").default(false).notNull(),
	homeLockedDef: integer("home_locked_def"),
	homeLockedMid: integer("home_locked_mid"),
	homeLockedAtt: integer("home_locked_att"),
	awayLockedDef: integer("away_locked_def"),
	awayLockedMid: integer("away_locked_mid"),
	awayLockedAtt: integer("away_locked_att"),
	status: text().default('scheduled').notNull(),
	matchState: text("match_state").default('scheduled').notNull(),
	currentThird: integer("current_third").default(0).notNull(),
	homeReadyForNextThird: boolean("home_ready_for_next_third").default(false).notNull(),
	awayReadyForNextThird: boolean("away_ready_for_next_third").default(false).notNull(),
	partialResult: jsonb("partial_result"),
	homeScore: integer("home_score"),
	awayScore: integer("away_score"),
	homeThirdPoints: numeric("home_third_points", { precision: 3, scale:  1 }),
	awayThirdPoints: numeric("away_third_points", { precision: 3, scale:  1 }),
	result: jsonb(),
	winnerParticipantId: uuid("winner_participant_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	completedAt: timestamp("completed_at", { withTimezone: true, mode: 'string' }),
	homeCpuFormationIndex: smallint("home_cpu_formation_index"),
	awayCpuFormationIndex: smallint("away_cpu_formation_index"),
}, (table) => [
	foreignKey({
			columns: [table.awayContinentalCpuLineupId],
			foreignColumns: [continentalCpuLineups.id],
			name: "continental_fixtures_away_continental_cpu_lineup_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.awayParticipantId],
			foreignColumns: [continentalParticipants.id],
			name: "continental_fixtures_away_participant_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.homeContinentalCpuLineupId],
			foreignColumns: [continentalCpuLineups.id],
			name: "continental_fixtures_home_continental_cpu_lineup_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.homeParticipantId],
			foreignColumns: [continentalParticipants.id],
			name: "continental_fixtures_home_participant_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.tournamentId],
			foreignColumns: [continentalTournaments.id],
			name: "continental_fixtures_tournament_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.winnerParticipantId],
			foreignColumns: [continentalParticipants.id],
			name: "continental_fixtures_winner_participant_id_fkey"
		}).onDelete("set null"),
	unique("continental_fixtures_tournament_id_round_match_index_key").on(table.tournamentId, table.round, table.matchIndex),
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
	gameId: uuid("game_id").notNull(),
	clubId: uuid("club_id").notNull(),
	dealId: text("deal_id").notNull(),
	prestigeTier: text("prestige_tier").notNull(),
	status: text().default('active').notNull(),
	signedSeason: integer("signed_season").notNull(),
	endsSeason: integer("ends_season").notNull(),
	seasonsElapsed: integer("seasons_elapsed").default(0).notNull(),
	progress: jsonb().default({}).notNull(),
	rewardPayload: jsonb("reward_payload"),
	resolvedSeason: integer("resolved_season"),
	resolvedAt: timestamp("resolved_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("club_sponsor_contracts_club_created_at_idx").using("btree", table.clubId.asc().nullsLast(), table.createdAt.asc().nullsLast()),
	index("club_sponsor_contracts_club_status_idx").using("btree", table.clubId.asc().nullsLast(), table.status.asc().nullsLast()),
	uniqueIndex("club_sponsor_contracts_one_active_idx").using("btree", table.clubId.asc().nullsLast()).where(sql`(status = 'active'::text)`),
	foreignKey({
			columns: [table.clubId],
			foreignColumns: [clubs.id],
			name: "club_sponsor_contracts_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.dealId],
			foreignColumns: [sponsorDeals.id],
			name: "club_sponsor_contracts_deal_id_fkey"
		}),
	foreignKey({
			columns: [table.gameId],
			foreignColumns: [games.id],
			name: "club_sponsor_contracts_game_id_fkey"
		}).onDelete("cascade"),
	unique("club_sponsor_contracts_club_id_prestige_tier_key").on(table.clubId, table.prestigeTier),
	check("club_sponsor_contracts_prestige_tier_check", sql`prestige_tier = ANY (ARRAY['newly_promoted'::text, 'established'::text, 'mid_table'::text, 'title_contender'::text])`),
	check("club_sponsor_contracts_status_check", sql`status = ANY (ARRAY['active'::text, 'completed'::text, 'failed'::text, 'awaiting_reward_pick'::text])`),
]);

export const prestigeAwards = pgTable("prestige_awards", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	gameId: uuid("game_id").notNull(),
	clubId: uuid("club_id").notNull(),
	seasonNumber: integer("season_number").notNull(),
	category: text().notNull(),
	ref: text().notNull(),
	points: integer().notNull(),
	metadata: jsonb().default({}).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("prestige_awards_club_created_idx").using("btree", table.clubId.asc().nullsLast(), table.createdAt.desc().nullsFirst()),
	index("prestige_awards_game_club_idx").using("btree", table.gameId.asc().nullsLast(), table.clubId.asc().nullsLast(), table.seasonNumber.desc().nullsFirst()),
	foreignKey({
			columns: [table.clubId],
			foreignColumns: [clubs.id],
			name: "prestige_awards_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.gameId],
			foreignColumns: [games.id],
			name: "prestige_awards_game_id_fkey"
		}).onDelete("cascade"),
	unique("prestige_awards_club_id_category_ref_key").on(table.clubId, table.category, table.ref),
	check("prestige_awards_points_check", sql`points <> 0`),
]);

export const clubs = pgTable("clubs", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	gameId: uuid("game_id").notNull(),
	clerkUserId: text("clerk_user_id").notNull(),
	clubTemplateId: text("club_template_id"),
	clubName: text("club_name").notNull(),
	clubSlogan: text("club_slogan"),
	clubColor: text("club_color"),
	managerName: text("manager_name").notNull(),
	imageUrl: text("image_url"),
	isReady: boolean("is_ready").default(false).notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	money: bigint({ mode: "number" }).default(120000000).notNull(),
	points: integer().default(0).notNull(),
	seasonRank: integer("season_rank").default(1).notNull(),
	status: text().default('newly_promoted').notNull(),
	attractivenessStars: integer("attractiveness_stars").default(3).notNull(),
	stadiumLevel: integer("stadium_level").default(1).notNull(),
	scoutingLevel: integer("scouting_level").default(1).notNull(),
	trainingLevel: integer("training_level").default(1).notNull(),
	offseasonScoutingCapacity: integer("offseason_scouting_capacity"),
	offseasonTrainingCapacity: integer("offseason_training_capacity"),
	supercupCards: integer("supercup_cards").default(0).notNull(),
	captainBoostRank: integer("captain_boost_rank"),
	captainClubPlayerId: uuid("captain_club_player_id"),
	squadStars: integer("squad_stars").default(0).notNull(),
	squadSize: integer("squad_size").default(0).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	statusOverride: text("status_override"),
	statusOverrideUntilSeason: integer("status_override_until_season"),
	stadiumLevelCap: integer("stadium_level_cap"),
	stadiumLevelCapUntilSeason: integer("stadium_level_cap_until_season"),
	medicalCenterLevel: integer("medical_center_level").default(0).notNull(),
	analyticsHubLevel: integer("analytics_hub_level").default(0).notNull(),
	youthAcademyLevel: integer("youth_academy_level").default(0).notNull(),
	constructionYardBuilt: boolean("construction_yard_built").default(false).notNull(),
	medicalHealsUsedSeason: integer("medical_heals_used_season").default(0).notNull(),
	nlzArchetypeRespecsUsedSeason: integer("nlz_archetype_respecs_used_season").default(0).notNull(),
	prestigePoints: integer("prestige_points").default(0).notNull(),
	continentalWins: integer("continental_wins").default(0).notNull(),
	philosophyId: text("philosophy_id"),
	philosophyFulfilled: boolean("philosophy_fulfilled").default(false).notNull(),
	prestigeState: jsonb("prestige_state").default({}).notNull(),
}, (table): PgTableExtraConfigValue[] => [
	index("clubs_game_created_at_idx").using("btree", table.gameId.asc().nullsLast(), table.createdAt.asc().nullsLast()),
	uniqueIndex("clubs_game_template_unique").using("btree", table.gameId.asc().nullsLast(), table.clubTemplateId.asc().nullsLast()).where(sql`(club_template_id IS NOT NULL)`),
	foreignKey({
			columns: [table.captainClubPlayerId],
			foreignColumns: [clubPlayers.id],
			name: "clubs_captain_club_player_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.clubTemplateId],
			foreignColumns: [clubTemplates.id],
			name: "clubs_club_template_id_fkey"
		}),
	foreignKey({
			columns: [table.gameId],
			foreignColumns: [games.id],
			name: "clubs_game_id_fkey"
		}).onDelete("cascade"),
	unique("clubs_game_id_clerk_user_id_key").on(table.gameId, table.clerkUserId),
	check("clubs_analytics_hub_level_check", sql`(analytics_hub_level >= 0) AND (analytics_hub_level <= 3)`),
	check("clubs_attractiveness_stars_check", sql`(attractiveness_stars >= 1) AND (attractiveness_stars <= 6)`),
	check("clubs_club_color_check", sql`(club_color IS NULL) OR (club_color ~ '^#[0-9a-fA-F]{6}$'::text)`),
	check("clubs_continental_wins_check", sql`continental_wins >= 0`),
	check("clubs_medical_center_level_check", sql`(medical_center_level >= 0) AND (medical_center_level <= 3)`),
	check("clubs_medical_heals_used_season_check", sql`medical_heals_used_season >= 0`),
	check("clubs_nlz_archetype_respecs_used_season_check", sql`nlz_archetype_respecs_used_season >= 0`),
	check("clubs_prestige_points_check", sql`prestige_points >= 0`),
	check("clubs_scouting_level_check", sql`(scouting_level >= 1) AND (scouting_level <= 4)`),
	check("clubs_stadium_level_check", sql`(stadium_level >= 1) AND (stadium_level <= 4)`),
	check("clubs_training_level_check", sql`(training_level >= 1) AND (training_level <= 4)`),
	check("clubs_youth_academy_level_check", sql`(youth_academy_level >= 0) AND (youth_academy_level <= 3)`),
]);

export const gameEvents = pgTable("game_events", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	gameId: uuid("game_id").notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	seq: bigint({ mode: "number" }).notNull(),
	type: text().notNull(),
	actorClerkUserId: text("actor_clerk_user_id"),
	payload: jsonb().default({}).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("game_events_game_created_at_idx").using("btree", table.gameId.asc().nullsLast(), table.createdAt.desc().nullsFirst()),
	index("game_events_game_seq_desc_idx").using("btree", table.gameId.asc().nullsLast(), table.seq.desc().nullsFirst()),
	index("game_events_game_seq_idx").using("btree", table.gameId.asc().nullsLast(), table.seq.asc().nullsLast()),
	foreignKey({
			columns: [table.gameId],
			foreignColumns: [games.id],
			name: "game_events_game_id_fkey"
		}).onDelete("cascade"),
	unique("game_events_game_id_seq_key").on(table.gameId, table.seq),
]);

export const games = pgTable("games", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	roomCode: text("room_code").notNull(),
	phase: gamePhase().default('lobby').notNull(),
	settings: jsonb().default({"season_number":1,"squad_max_size":23,"starting_money":120000000,"max_draft_stars":3,"squad_draft_size":16,"archetypes_enabled":true,"sponsoring_enabled":true}).notNull(),
	hostClerkUserId: text("host_clerk_user_id").notNull(),
	currentTurnClubId: uuid("current_turn_club_id"),
	saveName: text("save_name").default('Superclub Spielstand').notNull(),
	saveStatus: text("save_status").default('active').notNull(),
	saveVersion: integer("save_version").default(1).notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	liveSeq: bigint("live_seq", { mode: "number" }).default(0).notNull(),
	lastSavedAt: timestamp("last_saved_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	lastSavedByClerkUserId: text("last_saved_by_clerk_user_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.currentTurnClubId],
			foreignColumns: [clubs.id],
			name: "games_current_turn_club_id_fkey"
		}).onDelete("set null"),
	unique("games_room_code_key").on(table.roomCode),
	check("games_save_status_check", sql`save_status = ANY (ARRAY['active'::text, 'paused'::text, 'completed'::text])`),
	check("games_save_version_check", sql`save_version > 0`),
]);

export const cpuTeams = pgTable("cpu_teams", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	contentKey: text("content_key").notNull(),
	displayName: text("display_name").notNull(),
	color: text().default('#52525b').notNull(),
	active: boolean().default(true).notNull(),
	strengthTier: text("strength_tier").default('schwach').notNull(),
	metadata: jsonb().default({}).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("cpu_teams_content_key_key").on(table.contentKey),
	check("cpu_teams_strength_tier_check", sql`strength_tier = ANY (ARRAY['stark'::text, 'mittel'::text, 'schwach'::text])`),
]);

export const continentalCpuTeams = pgTable("continental_cpu_teams", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	contentKey: text("content_key").notNull(),
	displayName: text("display_name").notNull(),
	color: text().default('#52525b').notNull(),
	active: boolean().default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("continental_cpu_teams_content_key_key").on(table.contentKey),
]);

export const continentalCpuLineups = pgTable("continental_cpu_lineups", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	continentalCpuTeamId: uuid("continental_cpu_team_id").notNull(),
	displayName: text("display_name").notNull(),
	defStars: numeric("def_stars", { precision: 4, scale:  1 }).notNull(),
	midStars: numeric("mid_stars", { precision: 4, scale:  1 }).notNull(),
	attStars: numeric("att_stars", { precision: 4, scale:  1 }).notNull(),
	sortOrder: integer("sort_order").default(0).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.continentalCpuTeamId],
			foreignColumns: [continentalCpuTeams.id],
			name: "continental_cpu_lineups_continental_cpu_team_id_fkey"
		}).onDelete("cascade"),
	unique("continental_cpu_lineups_continental_cpu_team_id_sort_order_key").on(table.continentalCpuTeamId, table.sortOrder),
	check("continental_cpu_lineups_att_stars_check", sql`att_stars >= (0)::numeric`),
	check("continental_cpu_lineups_def_stars_check", sql`def_stars >= (0)::numeric`),
	check("continental_cpu_lineups_mid_stars_check", sql`mid_stars >= (0)::numeric`),
]);

export const sponsorDeals = pgTable("sponsor_deals", {
	id: text().primaryKey().notNull(),
	prestigeTier: text("prestige_tier").notNull(),
	displayName: text("display_name").notNull(),
	taskDescription: text("task_description").notNull(),
	flavorText: text("flavor_text").default("").notNull(),
	objectiveType: text("objective_type").notNull(),
	objectiveConfig: jsonb("objective_config").default({}).notNull(),
	durationSeasons: integer("duration_seasons").notNull(),
	rewardType: text("reward_type").notNull(),
	rewardConfig: jsonb("reward_config").default({}).notNull(),
	sortOrder: integer("sort_order").default(0).notNull(),
}, (table) => [
	check("sponsor_deals_duration_seasons_check", sql`(duration_seasons >= 1) AND (duration_seasons <= 3)`),
	check("sponsor_deals_prestige_tier_check", sql`prestige_tier = ANY (ARRAY['newly_promoted'::text, 'established'::text, 'mid_table'::text, 'title_contender'::text])`),
]);

export const clubGameChangers = pgTable("club_game_changers", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	clubId: uuid("club_id").notNull(),
	gameChangerCardId: uuid("game_changer_card_id").notNull(),
	seasonNumber: integer("season_number").default(1).notNull(),
	usedAt: timestamp("used_at", { withTimezone: true, mode: 'string' }),
	fixtureId: uuid("fixture_id"),
	appliedThird: integer("applied_third"),
	appliedWindow: text("applied_window"),
	status: text().default('resolved').notNull(),
	choicePayload: jsonb("choice_payload"),
	resolvedPayload: jsonb("resolved_payload"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("club_game_changers_club_created_at_idx").using("btree", table.clubId.asc().nullsLast(), table.createdAt.asc().nullsLast()),
	index("club_game_changers_club_season_created_at_idx").using("btree", table.clubId.asc().nullsLast(), table.seasonNumber.asc().nullsLast(), table.createdAt.asc().nullsLast()),
	foreignKey({
			columns: [table.clubId],
			foreignColumns: [clubs.id],
			name: "club_game_changers_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.fixtureId],
			foreignColumns: [fixtures.id],
			name: "club_game_changers_fixture_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.gameChangerCardId],
			foreignColumns: [gameChangerCards.id],
			name: "club_game_changers_game_changer_card_id_fkey"
		}).onDelete("restrict"),
	check("club_game_changers_status_check", sql`status = ANY (ARRAY['pending'::text, 'resolved'::text, 'consumed'::text, 'expired'::text])`),
]);

export const clubPendingEffects = pgTable("club_pending_effects", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	clubId: uuid("club_id").notNull(),
	seasonNumber: integer("season_number").default(1).notNull(),
	effectType: text("effect_type").notNull(),
	payload: jsonb().default({}).notNull(),
	scope: text().notNull(),
	consumedAt: timestamp("consumed_at", { withTimezone: true, mode: 'string' }),
	fixtureId: uuid("fixture_id"),
	sourceClubGameChangerId: uuid("source_club_game_changer_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("club_pending_effects_club_scope_idx").using("btree", table.clubId.asc().nullsLast(), table.scope.asc().nullsLast()).where(sql`(consumed_at IS NULL)`),
	index("club_pending_effects_club_season_open_idx").using("btree", table.clubId.asc().nullsLast(), table.seasonNumber.asc().nullsLast(), table.createdAt.asc().nullsLast()).where(sql`(consumed_at IS NULL)`),
	foreignKey({
			columns: [table.clubId],
			foreignColumns: [clubs.id],
			name: "club_pending_effects_club_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.fixtureId],
			foreignColumns: [fixtures.id],
			name: "club_pending_effects_fixture_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.sourceClubGameChangerId],
			foreignColumns: [clubGameChangers.id],
			name: "club_pending_effects_source_club_game_changer_id_fkey"
		}).onDelete("set null"),
	check("club_pending_effects_scope_check", sql`scope = ANY (ARRAY['next_match'::text, 'next_transfer'::text, 'next_offseason'::text, 'current_offseason'::text, 'this_season'::text])`),
]);

export const seasonStandings = pgTable("season_standings", {
	gameId: uuid("game_id").notNull(),
	seasonNumber: integer("season_number").notNull(),
	participantId: uuid("participant_id").notNull(),
	played: integer().default(0).notNull(),
	wins: integer().default(0).notNull(),
	draws: integer().default(0).notNull(),
	losses: integer().default(0).notNull(),
	matchPoints: integer("match_points").default(0).notNull(),
	managerMatchPoints: integer("manager_match_points").default(0).notNull(),
	thirdPointsFor: numeric("third_points_for", { precision: 5, scale:  1 }).default('0').notNull(),
	thirdPointsAgainst: numeric("third_points_against", { precision: 5, scale:  1 }).default('0').notNull(),
	fixturePointsFor: integer("fixture_points_for").default(0).notNull(),
	fixturePointsAgainst: integer("fixture_points_against").default(0).notNull(),
	rank: integer().default(1).notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("season_standings_game_season_rank_idx").using("btree", table.gameId.asc().nullsLast(), table.seasonNumber.asc().nullsLast(), table.rank.asc().nullsLast()),
	foreignKey({
			columns: [table.gameId],
			foreignColumns: [games.id],
			name: "season_standings_game_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.participantId],
			foreignColumns: [seasonParticipants.id],
			name: "season_standings_participant_id_fkey"
		}).onDelete("cascade"),
	primaryKey({ columns: [table.gameId, table.seasonNumber, table.participantId], name: "season_standings_pkey"}),
]);
