import { auth } from "@/lib/auth/server";
import { getContinentalLineupStars, type ContinentalCpuTier } from "@/lib/lobby/continental-cup";
import { toPublicPartialResult } from "@/lib/lobby/shootout";
import { normalizeRoomCode } from "./rules";
import { DRAFT_PLAYER_COLUMNS } from "./draft";
import { loadChatMessages } from "./chat-server";
import { getStaffHealsPerMatchday, getStaffHealsRemaining, getStaffHealWindow } from "./staff-heals";
import { collectPendingGameChangerChoices, mergeCarriedSecretWeapons } from "@/lib/lobby/club-game-changers";
import { buildNextMatchZoneBoostsByClubId } from "@/lib/game/game-changer-effects";
import { buildLastPlaceBonusSnapshot, isOffseasonCardChoicePayload } from "@/lib/lobby/last-place-bonus";
import {
  buildLineupSnapshotFromPlayers,
  type LineupSnapshotClubPlayerRow,
  type LineupSnapshotSide,
} from "@/lib/lobby/lineup-snapshot";
import {
  canRevealDeadlineAuctionPlayers,
  getMedicalHealsRemaining,
} from "@/lib/lobby/endgame-facilities";
import type {
  ClubGameChangerSnapshot,
  CpuStrengthTier,
  ClubOverviewSnapshot,
  ClubPendingEffectSnapshot,
  ClubPlayerSnapshot,
  ClubSquadSnapshot,
  DeadlineAuctionSnapshot,
  DeadlineBidSnapshot,
  DeadlineSnapshot,
  ClubStaffSnapshot,
  DraftPickSnapshot,
  DraftPlayerRow,
  DraftRoundSnapshot,
  InvestmentSnapshot,
  LobbyClub,
  LobbyGame,
  LobbyMember,
  LobbyPhase,
  LobbySnapshot,
  ManagerStandingSnapshot,
  MatchNewsSnapshot,
  SavedGameSummary,
  ScoutingDrawSnapshot,
  ScoutingSnapshot,
  ContinentalFixtureSnapshot,
  ContinentalTournamentSnapshot,
  SeasonFixtureSnapshot,
  SeasonSnapshot,
  SeasonStandingSnapshot,
  OpponentTopPlayerSnapshot,
  StaffCardRow,
  StaffOfferSnapshot,
  TransferMarketSnapshot,
  TransferOfferSnapshot,
  PoachRequestSnapshot,
  HallOfFameSnapshot,
  PrestigeSnapshot,
} from "./types";
import { calculateManagerStageScore, calculateManagerStandingScore, getManagerScoreBand, getTrainingCapacity } from "@/lib/game/rules";
import { getDeadlineAuctionCount } from "@/lib/lobby/deadline";
import {
  computeOffseasonScoutingBaseCapacity,
  getEffectiveScoutingDrawCapacity,
  getNextPendingScoutingClubId,
  sumStaffScoutingBonus,
  type ScoutingPendingEffect,
} from "@/lib/lobby/scouting";
import { computeTrainingExtraPlayers, isOffseasonPendingScopeActive } from "@/lib/lobby/offseason-pending-effects";
import { getTrainingStatus, parseTrainingEvent, filterTrainingEventsForWindow } from "@/lib/lobby/training";
import { isClubStatusOverrideActive, resolveEffectiveClubStatus, resolvePoachAttractivenessStars } from "@/lib/lobby/club-status";
import {
  buildClubSponsorOverview,
  EMPTY_SPONSOR_OVERVIEW,
  isSponsoringEnabled,
  normalizeSponsorProgress,
  type SponsorContractRow,
} from "@/lib/lobby/sponsoring";
import { SPONSOR_PRESTIGE_LABELS } from "@/lib/lobby/sponsor-deals";
import { withPlayerGrowthProgress } from "@/lib/lobby/sponsoring-server";
import {
  getClubOverviewLoadProfileForView as getClubOverviewLoadProfile,
  shouldLoadClubOverviewForView as shouldLoadClubOverviewSnapshot,
  shouldLoadHallOfFameSnapshot,
  shouldLoadPrestigeSnapshot,
  shouldLoadScoutingForView as shouldLoadScoutingSnapshot,
} from "@/lib/lobby/snapshot-load-policy";
import { buildHallOfFameSnapshot } from "@/lib/lobby/hall-of-fame";
import {
  getPhilosophyById,
  getPhilosophyProgress,
  getPrestigeTarget,
  isPrestigeEnabled,
  normalizePrestigeState,
  normalizePrestigeTotalFromAwards,
  resolvePrestigeWinner,
  sumPrestigeAwardPoints,
} from "@/lib/lobby/prestige";
import { getManagerScoreRows } from "@/lib/lobby/season-server";
import { getFinalSeasonNumber } from "@/lib/lobby/game-length";
import { isFinalSeason, isSeasonPhase } from "@/lib/lobby/phases";
import { buildOwnFixtureDigest } from "@/lib/lobby/own-fixture-digest";
import { and, asc, desc, eq, inArray, isNull, lt, ne, or, type SQL } from "drizzle-orm";
import { getDb, type Queryable } from "@/db/client";
import { embedOne, jsonbContains, pick } from "@/db/query-helpers";
import * as t from "@/db/schema";
import { getTransferOfferCreatorClubId, getTransferOfferResponderClubId } from "@/lib/lobby/transfers";
import { filterPoachablePlayersForBuyer } from "@/lib/lobby/poach";
import { getClubPlayerDisplayName, getClubPlayerDisplayNameFromRow } from "@/lib/lobby/player-names";
import { normalizeSeasonsAtClub } from "@/lib/lobby/player-tenure";
import { loadClubStaffEffects } from "@/lib/lobby/staff-effects";
import { loadAccountStatement } from "@/lib/lobby/account-statement-server";
import { getRulesetLabel, isSuperclub2 } from "@/lib/lobby/ruleset";
import { loadClubHistory, loadRules2Snapshot } from "@/lib/lobby/rules2-server";
import { getSeasonMode } from "@/lib/lobby/season";
import { calculateSeasonFinance } from "@/lib/lobby/season-finance";

const CLUB_PLAYER_COLUMNS = [
  "id", "club_id", "player_id", "custom_name", "current_stars", "current_zone", "injured", "lineup_slot", "acquired_at",
  "seasons_at_club", "stars_at_acquisition", "unavailable_until_season", "purchase_price", "skill_max_bonus",
] as const;

const GAME_COLUMNS = [
  "id", "room_code", "phase", "host_clerk_user_id", "current_turn_club_id", "settings", "save_name", "save_status",
  "save_version", "last_saved_at", "last_saved_by_clerk_user_id", "created_at", "updated_at", "live_seq",
] as const;

const CLUB_COLUMNS = [
  "id", "game_id", "clerk_user_id", "club_template_id", "club_name", "club_slogan", "club_color", "manager_name", "money",
  "points", "season_rank", "status", "status_override", "status_override_until_season", "stadium_level",
  "stadium_level_cap", "stadium_level_cap_until_season", "scouting_level", "training_level",
  "offseason_scouting_capacity", "offseason_training_capacity", "supercup_cards", "captain_boost_rank", "is_ready",
  "image_url", "created_at", "captain_club_player_id", "medical_center_level", "analytics_hub_level",
  "youth_academy_level", "construction_yard_built", "medical_heals_used_season", "staff_heals_window", "staff_heals_used", "nlz_archetype_respecs_used_season",
  "squad_stars", "squad_size", "prestige_points", "continental_wins", "philosophy_id", "philosophy_fulfilled",
  "prestige_state", "attractiveness_stars",
] as const;

const MEMBER_COLUMNS = [
  "id", "game_id", "clerk_user_id", "display_name", "image_url", "is_host", "phase_done", "phase_done_at", "joined_at",
] as const;

const GAME_CHANGER_CARD_COLUMNS = [
  "id", "content_key", "display_name", "description", "category", "timing", "play_window", "draw_weight", "effects", "visibility",
] as const;

const CLUB_GAME_CHANGER_COLUMNS = [
  "id", "game_changer_card_id", "season_number", "used_at", "fixture_id", "applied_third", "applied_window", "status",
  "choice_payload", "resolved_payload", "created_at",
] as const;

const STAFF_CARD_COLUMNS = ["id", "content_key", "display_name", "price", "effects", "visibility"] as const;

/** Squad rows with the catalog player attached as `player`, oldest first. */
async function loadClubPlayerSnapshots(db: Queryable, where: SQL | undefined): Promise<ClubPlayerSnapshot[]> {
  const rows = await db
    .select(pick(t.clubPlayers, CLUB_PLAYER_COLUMNS))
    .from(t.clubPlayers)
    .where(where)
    .orderBy(asc(t.clubPlayers.acquired_at));
  const withPlayer = await embedOne(db, rows, { fk: "player_id", as: "player", table: t.players, columns: DRAFT_PLAYER_COLUMNS });
  // The talent limit can grow per club (cards, sponsors); the catalog stays shared.
  return withPlayer.map(({ skill_max_bonus, ...row }) => {
    const player = row.player as { skill_max?: number | null } | null;
    return player && skill_max_bonus
      ? { ...row, player: { ...player, skill_max: Number(player.skill_max ?? 0) + Number(skill_max_bonus) } }
      : row;
  }) as unknown as ClubPlayerSnapshot[];
}

/** Game changer rows with their card attached as `card`, oldest first. */
async function loadClubGameChangerSnapshots(db: Queryable, where: SQL | undefined, limit: number): Promise<ClubGameChangerSnapshot[]> {
  const rows = await db
    .select(pick(t.clubGameChangers, CLUB_GAME_CHANGER_COLUMNS))
    .from(t.clubGameChangers)
    .where(where)
    .orderBy(asc(t.clubGameChangers.created_at))
    .limit(limit);
  const withCard = await embedOne(db, rows, { fk: "game_changer_card_id", as: "card", table: t.gameChangerCards, columns: GAME_CHANGER_CARD_COLUMNS });
  return withCard as unknown as ClubGameChangerSnapshot[];
}

function normalizeGameRow<T extends LobbyGame>(game: T): T {
  return { ...game, live_seq: game.live_seq ?? 0 };
}

export async function getLobbySnapshotByRoomCode(roomCodeParam: string, options?: { activeView?: string }) {
  const { userId } = await auth();

  if (!userId) {
    return { snapshot: null, currentUserId: userId };
  }

  const db = getDb();
  const roomCode = normalizeRoomCode(roomCodeParam);
  const [gameRow] = await db.select(pick(t.games, GAME_COLUMNS)).from(t.games).where(eq(t.games.room_code, roomCode)).limit(1);

  if (!gameRow) {
    return { snapshot: null, currentUserId: userId };
  }

  const game = normalizeGameRow(gameRow as unknown as LobbyGame);
  const [clubRows, memberRows] = await Promise.all([
    db.select(pick(t.clubs, CLUB_COLUMNS)).from(t.clubs).where(eq(t.clubs.game_id, game.id)).orderBy(asc(t.clubs.created_at)),
    db
      .select(pick(t.gameMembers, MEMBER_COLUMNS))
      .from(t.gameMembers)
      .where(eq(t.gameMembers.game_id, game.id))
      .orderBy(asc(t.gameMembers.joined_at)),
  ]);
  const clubs = clubRows as unknown as LobbyClub[];
  const members = memberRows as unknown as LobbyMember[];

  const clubsWithStars = await addSquadStars(clubs);
  const ownClub = clubsWithStars.find((club) => club.clerk_user_id === userId);
  const activeView = normalizeSnapshotView(options?.activeView);
  const perf = createSnapshotPerfTimer(game, activeView);

  // These snapshot slices are independent of each other, so load the ones the
  // current view needs in parallel instead of sequentially. Most views activate
  // only 1-3 of these, but parallelizing removes serial round-trip latency.
  const [draft, scouting, deadline, season, continental, clubOverview, clubSquads, transferMarket, matchNews, hallOfFame, prestige, chat, ownFixture, rules2, history, statement] =
    await Promise.all([
      shouldLoadDraftSnapshot(game.phase, activeView) ? perf.time("draft", () => getDraftSnapshot(game, clubsWithStars)) : Promise.resolve(null),
      shouldLoadScoutingSnapshot(game.phase, activeView) ? perf.time("scouting", () => getScoutingSnapshot(game, clubsWithStars)) : Promise.resolve(null),
      shouldLoadDeadlineSnapshot(game.phase, activeView) ? perf.time("deadline", () => getDeadlineSnapshot(game, clubsWithStars, ownClub)) : Promise.resolve(null),
      shouldLoadSeasonSnapshot(game.phase, activeView) ? perf.time("season", () => getSeasonSnapshot(game, ownClub)) : Promise.resolve(null),
      shouldLoadContinentalSnapshot(game.phase, activeView) ? perf.time("continental", () => getContinentalSnapshot(game)) : Promise.resolve(null),
      ownClub && shouldLoadClubOverviewSnapshot(game.phase, activeView)
        ? perf.time("club_overview", () => getClubOverviewSnapshot(game, ownClub, clubsWithStars.length, activeView))
        : Promise.resolve(null),
      ownClub && (activeView === "squad" || activeView === "transfer")
        ? perf.time("club_squads", () => getClubSquadsSnapshot(game, clubsWithStars))
        : Promise.resolve(null),
      ownClub && (activeView === "squad" || activeView === "transfer")
        ? perf.time("transfer_market", () => getTransferMarketSnapshot(game, ownClub, clubsWithStars))
        : Promise.resolve(null),
      shouldLoadMatchNewsSnapshot(game.phase, activeView) ? perf.time("match_news", () => getMatchNewsSnapshot(game)) : Promise.resolve([]),
      ownClub && shouldLoadHallOfFameSnapshot(activeView)
        ? perf.time("hall_of_fame", () => getHallOfFameSnapshot(game, ownClub, clubsWithStars))
        : Promise.resolve(null),
      shouldLoadPrestigeSnapshot(activeView, game.settings)
        ? perf.time("prestige", () => getPrestigeSnapshot(game, clubsWithStars, ownClub?.id ?? null))
        : Promise.resolve(null),
      perf.time("chat", () => loadChatMessages(getDb(), game.id)),
      ownClub && SEASON_RUNNING_PHASES.has(game.phase)
        ? perf.time("own_fixture", () => getOwnFixtureDigest(game, ownClub.id))
        : Promise.resolve(null),
      ownClub && isSuperclub2(game.settings) && game.phase !== "lobby"
        ? perf.time("rules2", () => loadRules2Snapshot(getDb(), game, ownClub, clubsWithStars))
        : Promise.resolve(null),
      activeView === "chronicle" || (activeView === "dashboard" && game.phase === "season_end")
        ? perf.time("history", () => loadClubHistory(getDb(), game.id))
        : Promise.resolve(null),
      ownClub && activeView === "grounds" ? perf.time("statement", () => loadAccountStatement(getDb(), game.id, ownClub.id)) : Promise.resolve(null),
    ]);

  const snapshot: LobbySnapshot = {
    game,
    own_fixture: ownFixture,
    clubs: clubsWithStars,
    members,
    draft,
    deadline,
    season,
    continental,
    scouting,
    club_squads: clubSquads,
    club_overview: clubOverview,
    transfer_market: transferMarket,
    match_news: matchNews,
    chat,
    hall_of_fame: hallOfFame,
    prestige,
    rules2,
    history,
    statement,
  };

  perf.done();

  return { snapshot, currentUserId: userId };
}

function normalizeSnapshotView(value: string | undefined) {
  return value && value.length > 0 ? value : "dashboard";
}

function createSnapshotPerfTimer(game: LobbyGame, view: string) {
  const enabled = process.env.GAME_PERF_LOG === "1" || process.env.NEXT_PUBLIC_GAME_PERF_LOG === "1";
  const startedAt = Date.now();
  const parts: Array<{ label: string; ms: number }> = [];

  return {
    async time<T>(label: string, fn: () => Promise<T>): Promise<T> {
      if (!enabled) {
        return fn();
      }

      const partStartedAt = Date.now();
      try {
        return await fn();
      } finally {
        parts.push({ label, ms: Date.now() - partStartedAt });
      }
    },
    done() {
      if (!enabled) {
        return;
      }

      const detail = parts.map((part) => `${part.label}=${part.ms}ms`).join(" ");
      console.info(
        `[game-snapshot] game=${game.id} room=${game.room_code} phase=${game.phase} view=${view} total=${Date.now() - startedAt}ms ${detail}`,
      );
    },
  };
}

const SEASON_RUNNING_PHASES = new Set(["season", "prematch", "match"]);

/** Own next/last fixture for task hints; small enough to load in every view. */
async function getOwnFixtureDigest(game: LobbyGame, ownClubId: string) {
  const db = getDb();
  const seasonNumber = Number(game.settings?.seasonNumber ?? 1);
  const [fixtureRows, participantRows] = await Promise.all([
    db
      .select(
        pick(t.fixtures, [
          "id", "matchday", "home_participant_id", "away_participant_id", "home_lineup_locked", "away_lineup_locked",
          "status", "match_state", "current_third", "home_ready_for_next_third", "away_ready_for_next_third",
          "home_score", "away_score", "home_third_points", "away_third_points",
        ]),
      )
      .from(t.fixtures)
      .where(and(eq(t.fixtures.game_id, game.id), eq(t.fixtures.season_number, seasonNumber))),
    db
      .select(pick(t.seasonParticipants, ["id", "kind", "club_id", "display_name"]))
      .from(t.seasonParticipants)
      .where(and(eq(t.seasonParticipants.game_id, game.id), eq(t.seasonParticipants.season_number, seasonNumber))),
  ]);
  return buildOwnFixtureDigest({
    seasonNumber,
    ownClubId,
    fixtures: fixtureRows as never,
    participants: participantRows as never,
  });
}

function shouldLoadDraftSnapshot(phase: LobbyPhase, view: string) {
  return phase === "draft" || view === "draft";
}

function shouldLoadDeadlineSnapshot(phase: LobbyPhase, view: string) {
  return phase === "deadline_day" || view === "deadline";
}

function shouldLoadSeasonSnapshot(phase: LobbyPhase, view: string) {
  if (phase === "season_end") {
    return view === "dashboard" || view === "matchday" || view === "table";
  }

  if (phase === "season" || phase === "prematch" || phase === "match") {
    return view === "lineup" || view === "matchday" || view === "table";
  }

  return false;
}

function shouldLoadContinentalSnapshot(phase: LobbyPhase, view: string) {
  return phase === "champions_league" || view === "continental";
}

function shouldLoadMatchNewsSnapshot(phase: LobbyPhase, view: string) {
  if (phase === "season_end" && view === "dashboard") {
    return true;
  }

  return view === "matchday" || view === "continental";
}

async function getScoutingSnapshot(game: LobbyGame, clubs: LobbyClub[]): Promise<ScoutingSnapshot | null> {
  if (game.phase !== "off_season" && game.phase !== "offseason_scouting") {
    return null;
  }

  const db = getDb();
  const seasonNumber = Number(game.settings?.seasonNumber ?? 1);
  const clubIds = clubs.map((c) => c.id);
  const [drawRows, saleRows, staffRows, pendingEffectRowsRaw, scoutingInvestmentRows] = await Promise.all([
    db
      .select(
        pick(t.scoutingDraws, [
          "id", "game_id", "club_id", "season_number", "pile_key", "draw_index", "player_id", "status", "created_at", "resolved_at",
        ]),
      )
      .from(t.scoutingDraws)
      .where(and(eq(t.scoutingDraws.game_id, game.id), eq(t.scoutingDraws.season_number, seasonNumber)))
      .orderBy(asc(t.scoutingDraws.draw_index), asc(t.scoutingDraws.id))
      .limit(500),
    db
      .select({ club_id: t.transactions.club_id })
      .from(t.transactions)
      .where(
        and(
          eq(t.transactions.game_id, game.id),
          eq(t.transactions.reason, "player_sale"),
          jsonbContains(t.transactions.metadata, { season_number: seasonNumber }),
        ),
      ),
    clubIds.length > 0
      ? db
          .select({ club_id: t.clubStaff.club_id, staff_card_id: t.clubStaff.staff_card_id })
          .from(t.clubStaff)
          .where(inArray(t.clubStaff.club_id, clubIds))
      : [],
    clubIds.length > 0
      ? db
          .select(pick(t.clubPendingEffects, ["club_id", "effect_type", "payload", "scope", "consumed_at"]))
          .from(t.clubPendingEffects)
          .where(and(inArray(t.clubPendingEffects.club_id, clubIds), isNull(t.clubPendingEffects.consumed_at)))
      : [],
    clubIds.length > 0
      ? db
          .select({ club_id: t.investments.club_id })
          .from(t.investments)
          .where(
            and(
              inArray(t.investments.club_id, clubIds),
              eq(t.investments.season_number, seasonNumber),
              eq(t.investments.action, "scouting"),
            ),
          )
      : [],
  ]);
  const [draws, staffEffectRows] = await Promise.all([
    embedOne(db, drawRows, { fk: "player_id", as: "player", table: t.players, columns: DRAFT_PLAYER_COLUMNS }),
    embedOne(db, staffRows, { fk: "staff_card_id", as: "card", table: t.staffCards, columns: ["effects"] }),
  ]);
  const pendingEffectRows = pendingEffectRowsRaw as Array<ScoutingPendingEffect & { club_id: string }>;

  const salesByClubId: Record<string, number> = {};

  for (const row of saleRows ?? []) {
    if (row.club_id) {
      salesByClubId[row.club_id] = (salesByClubId[row.club_id] ?? 0) + 1;
    }
  }

  const scoutingBonusByClubId: Record<string, number> = {};
  for (const row of staffEffectRows ?? []) {
    const bonus = sumStaffScoutingBonus((row.card?.effects ?? []) as Array<Record<string, unknown>>);
    if (bonus > 0) {
      scoutingBonusByClubId[row.club_id] = (scoutingBonusByClubId[row.club_id] ?? 0) + bonus;
    }
  }

  const hadScoutingInvestmentByClubId = new Set((scoutingInvestmentRows ?? []).map((row) => row.club_id));

  const normalizedDraws = draws as unknown as ScoutingDrawSnapshot[];
  const statusByClubId: ScoutingSnapshot["status_by_club_id"] = {};

  const pendingByClubId = new Map<string, ScoutingPendingEffect[]>();
  for (const row of pendingEffectRows ?? []) {
    const list = pendingByClubId.get(row.club_id) ?? [];
    list.push({
      consumed_at: row.consumed_at,
      effect_type: row.effect_type,
      payload: row.payload,
      scope: row.scope,
    });
    pendingByClubId.set(row.club_id, list);
  }

  for (const club of clubs) {
    const clubDraws = normalizedDraws.filter((draw) => draw.club_id === club.id);
    const openCount = clubDraws.filter((draw) => draw.status === "drawn").length;
    const drawnCount = clubDraws.length;
    const baseCapacity = computeOffseasonScoutingBaseCapacity({
      scoutingLevel: club.scouting_level ?? 1,
      snapshotCapacity: club.offseason_scouting_capacity,
      staffBonus: scoutingBonusByClubId[club.id] ?? 0,
      drawnCount,
      hadScoutingInvestmentThisSeason: hadScoutingInvestmentByClubId.has(club.id),
    });
    const capacity = getEffectiveScoutingDrawCapacity(
      baseCapacity,
      pendingByClubId.get(club.id) ?? [],
      game.phase,
    );

    statusByClubId[club.id] = {
      bought_count: clubDraws.filter((draw) => draw.status === "bought").length,
      capacity,
      club_id: club.id,
      draw_count: clubDraws.length,
      finished: clubDraws.length >= capacity && openCount === 0,
      open_count: openCount,
      passed_count: clubDraws.filter((draw) => draw.status === "passed").length,
      sales_count: salesByClubId[club.id] ?? 0,
    };
  }

  const nextPendingClubId = getNextPendingScoutingClubId(clubs, normalizedDraws);

  return {
    all_finished: nextPendingClubId === null,
    current_club_id: null, // Scouting is parallel — no turn concept
    draws: normalizedDraws,
    next_pending_club_id: nextPendingClubId,
    sales_by_club_id: salesByClubId,
    status_by_club_id: statusByClubId,
  };
}

async function getContinentalSnapshot(game: LobbyGame): Promise<ContinentalTournamentSnapshot | null> {
  const seasonNumber = Number(game.settings?.seasonNumber ?? 1);
  const shouldLoad = game.phase === "champions_league" || game.phase === "season_end";
  if (!shouldLoad && game.phase !== "off_season") {
    return null;
  }

  const db = getDb();
  const [tournament] = await db
    .select(pick(t.continentalTournaments, ["id", "season_number", "status", "current_round", "prize_amount", "winner_club_id"]))
    .from(t.continentalTournaments)
    .where(and(eq(t.continentalTournaments.game_id, game.id), eq(t.continentalTournaments.season_number, seasonNumber)))
    .limit(1);

  if (!tournament) {
    if (game.phase === "champions_league") {
      return {
        id: "",
        season_number: seasonNumber,
        status: "setup",
        current_round: 32,
        prize_amount: 100_000_000,
        winner_club_id: null,
        participants: [],
        fixtures: [],
        setup_error: "Continental Cup fehlt. Host kann das Turnier initialisieren.",
      };
    }
    return null;
  }

  const [participants, fixtureRows] = await Promise.all([
    db
      .select(pick(t.continentalParticipants, ["id", "kind", "club_id", "display_name", "bracket_seed", "eliminated_round", "cpu_strength_tier"]))
      .from(t.continentalParticipants)
      .where(eq(t.continentalParticipants.tournament_id, tournament.id))
      .orderBy(asc(t.continentalParticipants.bracket_seed)),
    db
      .select(
        pick(t.continentalFixtures, [
          "id", "round", "match_index", "status", "match_state", "home_lineup_locked", "away_lineup_locked",
          "home_locked_def", "home_locked_mid", "home_locked_att", "away_locked_def", "away_locked_mid", "away_locked_att",
          "home_score", "away_score", "home_third_points", "away_third_points", "partial_result", "result",
          "winner_participant_id", "home_cpu_formation_index", "away_cpu_formation_index",
          "home_participant_id", "away_participant_id",
        ]),
      )
      .from(t.continentalFixtures)
      .where(eq(t.continentalFixtures.tournament_id, tournament.id))
      .orderBy(desc(t.continentalFixtures.round), asc(t.continentalFixtures.match_index)),
  ]);

  // Every fixture participant belongs to this tournament, so attach them from the list above.
  const participantsById = new Map(participants.map((participant) => [participant.id, participant]));
  const fixtures = fixtureRows.map((fixture) => ({
    ...fixture,
    home_participant: participantsById.get(fixture.home_participant_id) ?? null,
    away_participant: participantsById.get(fixture.away_participant_id) ?? null,
  })) as unknown as Array<Parameters<typeof mapContinentalFixtureSnapshot>[0]>;

  return {
    id: tournament.id,
    season_number: tournament.season_number,
    status: tournament.status,
    current_round: tournament.current_round,
    prize_amount: Number(tournament.prize_amount),
    winner_club_id: tournament.winner_club_id,
    participants: participants.map((p) => ({
      id: p.id,
      kind: p.kind as "human" | "cpu",
      club_id: p.club_id,
      display_name: p.display_name,
      bracket_seed: Number(p.bracket_seed),
      eliminated_round: p.eliminated_round != null ? Number(p.eliminated_round) : null,
      cpu_strength_tier: (p.cpu_strength_tier as ContinentalCpuTier | null) ?? null,
    })),
    fixtures: fixtures.map((fixture) => mapContinentalFixtureSnapshot(fixture)),
  };
}

function mapContinentalFixtureSnapshot(
  fixture: ContinentalFixtureSnapshot & {
    home_cpu_formation_index?: number | null;
    away_cpu_formation_index?: number | null;
    home_participant: ContinentalFixtureSnapshot["home_participant"] & { cpu_strength_tier?: ContinentalCpuTier | null };
    away_participant: ContinentalFixtureSnapshot["away_participant"] & { cpu_strength_tier?: ContinentalCpuTier | null };
  },
): ContinentalFixtureSnapshot {
  return {
    ...fixture,
    // The corners chosen for a shootout stay secret until it is played.
    partial_result: toPublicPartialResult(fixture.partial_result),
    home_participant: {
      ...fixture.home_participant,
      cpu_strength_tier: fixture.home_participant.cpu_strength_tier ?? null,
    },
    away_participant: {
      ...fixture.away_participant,
      cpu_strength_tier: fixture.away_participant.cpu_strength_tier ?? null,
    },
    home_cpu_lineup: buildContinentalCpuLineupSnapshot(
      fixture.home_participant,
      fixture.home_cpu_formation_index ?? null,
      { def: fixture.home_locked_def, mid: fixture.home_locked_mid, att: fixture.home_locked_att },
    ),
    away_cpu_lineup: buildContinentalCpuLineupSnapshot(
      fixture.away_participant,
      fixture.away_cpu_formation_index ?? null,
      { def: fixture.away_locked_def, mid: fixture.away_locked_mid, att: fixture.away_locked_att },
    ),
  };
}

function buildContinentalCpuLineupSnapshot(
  participant: ContinentalFixtureSnapshot["home_participant"] & { cpu_strength_tier?: ContinentalCpuTier | null },
  formationIndex: number | null,
  stored: { def?: number | null; mid?: number | null; att?: number | null },
) {
  if (participant.kind !== "cpu" || !participant.cpu_strength_tier) {
    return null;
  }
  const stars = getContinentalLineupStars(participant.cpu_strength_tier, formationIndex ?? 0);
  return {
    id: `${participant.id}-${formationIndex ?? 0}`,
    display_name: stars.display_name,
    def_stars: stored.def ?? stars.def,
    mid_stars: stored.mid ?? stars.mid,
    att_stars: stored.att ?? stars.att,
  };
}

type TransferOfferRow = Omit<TransferOfferSnapshot, "cash_amount" | "from_club" | "offered_club_player" | "status" | "target_club_player" | "to_club"> & {
  cash_amount: number | string;
  from_club: Pick<LobbyClub, "club_color" | "club_name" | "id"> | null;
  offered_club_player?: ClubPlayerSnapshot | null;
  status: string;
  target_club_player?: ClubPlayerSnapshot | null;
  to_club: Pick<LobbyClub, "club_color" | "club_name" | "id"> | null;
};

type PoachRequestRow = Omit<PoachRequestSnapshot, "cash_amount" | "from_club" | "status" | "target_club_player" | "to_club"> & {
  cash_amount: number | string;
  from_club: Pick<LobbyClub, "club_color" | "club_name" | "id" | "manager_name"> | null;
  status: string;
  target_club_player?: ClubPlayerSnapshot | null;
  to_club: Pick<LobbyClub, "club_color" | "club_name" | "id" | "manager_name"> | null;
};

async function getClubSquadsSnapshot(game: LobbyGame, clubs: LobbyClub[]): Promise<ClubSquadSnapshot[] | null> {
  const clubIds = clubs.map((club) => club.id);
  const data = clubIds.length ? await loadClubPlayerSnapshots(getDb(), inArray(t.clubPlayers.club_id, clubIds)) : [];

  const playersByClubId = new Map<string, ClubPlayerSnapshot[]>();
  for (const row of data) {
    const rows = playersByClubId.get(row.club_id) ?? [];
    rows.push(row);
    playersByClubId.set(row.club_id, rows);
  }

  return clubs.map((club) => {
    const squad = sortClubPlayers(playersByClubId.get(club.id) ?? []);
    const squadStars = squad.reduce((sum, player) => sum + Number(player.current_stars), 0);

    return {
      club: {
        club_color: club.club_color,
        club_name: club.club_name,
        id: club.id,
        image_url: club.image_url,
        manager_name: club.manager_name,
        squad_stars: club.squad_stars ?? squadStars,
      },
      injured_count: squad.filter((player) => player.injured).length,
      player_count: squad.length,
      squad,
      squad_stars: club.squad_stars ?? squadStars,
    };
  });
}

async function getHallOfFameSnapshot(
  game: LobbyGame,
  ownClub: LobbyClub,
  clubs: LobbyClub[],
): Promise<HallOfFameSnapshot | null> {
  const db = getDb();
  const [clubPlayers, trainingTransactions] = await Promise.all([
    clubs.length ? loadClubPlayerSnapshots(db, inArray(t.clubPlayers.club_id, clubs.map((club) => club.id))) : [],
    db
      .select(pick(t.transactions, ["id", "club_id", "created_at", "metadata"]))
      .from(t.transactions)
      .where(and(eq(t.transactions.game_id, game.id), eq(t.transactions.reason, "training")))
      .orderBy(desc(t.transactions.created_at))
      .limit(2000),
  ]);

  const playersByClubId = new Map<string, ClubPlayerSnapshot[]>();
  for (const row of clubPlayers) {
    const rows = playersByClubId.get(row.club_id) ?? [];
    rows.push(row);
    playersByClubId.set(row.club_id, rows);
  }

  const clubSquads = clubs.map((club) => ({
    club: {
      club_color: club.club_color,
      club_name: club.club_name,
      id: club.id,
    },
    squad: sortClubPlayers(playersByClubId.get(club.id) ?? []),
  }));

  return buildHallOfFameSnapshot({
    clubSquads,
    ownClubId: ownClub.id,
    trainingTransactions: trainingTransactions as Array<{ club_id: string; created_at: string; id: string; metadata: unknown }>,
  });
}

async function getPrestigeSnapshot(
  game: LobbyGame,
  clubs: LobbyClub[],
  ownClubId: string | null,
): Promise<PrestigeSnapshot | null> {
  if (!isPrestigeEnabled(game.settings)) {
    return null;
  }

  const db = getDb();
  const target = getPrestigeTarget(game.settings);
  const clubRows = clubs.map((club) => ({
    club_id: club.id,
    club_name: club.club_name,
    club_color: club.club_color,
    manager_name: club.manager_name,
    prestige_points: Number(club.prestige_points ?? 0),
    continental_wins: Number(club.continental_wins ?? 0),
    philosophy_id: club.philosophy_id ?? null,
    philosophy_fulfilled: Boolean(club.philosophy_fulfilled),
    season_rank: club.season_rank ?? null,
  }));

  const winner = game.phase === "completed" ? resolvePrestigeWinner(clubRows) : null;

  const talentschmiedeClubIds = clubRows
    .filter((club) => club.philosophy_id === "talentschmiede")
    .map((club) => club.club_id);
  const squadsByClubId = new Map<string, ClubPlayerSnapshot[]>();

  if (talentschmiedeClubIds.length > 0) {
    const squadRows = await loadClubPlayerSnapshots(db, inArray(t.clubPlayers.club_id, talentschmiedeClubIds));

    for (const row of squadRows) {
      const squad = squadsByClubId.get(row.club_id) ?? [];
      squad.push(row);
      squadsByClubId.set(row.club_id, squad);
    }
  }

  const prestigeClubs = clubRows
    .map((club) => {
      const philosophy = club.philosophy_id ? getPhilosophyById(club.philosophy_id) : null;
      const state = normalizePrestigeState(
        clubs.find((entry) => entry.id === club.club_id)?.prestige_state ?? {},
      );
      return {
        ...club,
        philosophy_label: philosophy?.label ?? null,
        philosophy_progress: club.philosophy_id
          ? getPhilosophyProgress(club.philosophy_id as never, state, {
              squad: squadsByClubId.get(club.club_id),
            })
          : null,
        awards: [] as PrestigeSnapshot["clubs"][number]["awards"],
      };
    })
    .sort((left, right) => right.prestige_points - left.prestige_points);

  const allAwards = await db
    .select(pick(t.prestigeAwards, ["id", "club_id", "season_number", "category", "ref", "points", "metadata", "created_at"]))
    .from(t.prestigeAwards)
    .where(eq(t.prestigeAwards.game_id, game.id))
    .orderBy(desc(t.prestigeAwards.created_at))
    .limit(500);

  const awardsByClub = new Map<string, PrestigeSnapshot["own_awards"]>();
  for (const award of allAwards) {
    const mapped = {
      id: award.id,
      season_number: award.season_number,
      category: award.category,
      ref: award.ref,
      points: award.points,
      metadata: (award.metadata as Record<string, unknown>) ?? {},
      created_at: award.created_at,
    };
    const existing = awardsByClub.get(award.club_id) ?? [];
    existing.push(mapped);
    awardsByClub.set(award.club_id, existing);
  }

  const clubsWithAwards = prestigeClubs
    .map((club) => {
      const awards = awardsByClub.get(club.club_id) ?? [];
      const prestigeFromAwards = normalizePrestigeTotalFromAwards(sumPrestigeAwardPoints(awards));
      return {
        ...club,
        prestige_points: prestigeFromAwards,
        awards,
      };
    })
    .sort((left, right) => right.prestige_points - left.prestige_points);

  const ownAwards = ownClubId ? awardsByClub.get(ownClubId) ?? [] : [];

  return {
    enabled: true,
    target,
    final_season_number: getFinalSeasonNumber(game.settings),
    is_final_season: isFinalSeason(game.settings),
    game_completed: game.phase === "completed",
    winner_club_id: winner?.club_id ?? null,
    winner_club_name: winner?.club_name ?? null,
    clubs: clubsWithAwards,
    own_awards: ownAwards,
  };
}

async function getTransferMarketSnapshot(
  game: LobbyGame,
  ownClub: LobbyClub,
  clubs: LobbyClub[],
): Promise<TransferMarketSnapshot | null> {
  const db = getDb();
  const seasonNumber = Number(game.settings?.seasonNumber ?? 1);
  const ownId = ownClub.id;
  const otherClubIds = clubs.filter((club) => club.id !== ownId).map((club) => club.id);
  const poachStatuses = ["open", "accepted", "declined"];

  const [otherPlayers, offerRows, acceptedRows, poachRows, poachHistoryRows] = await Promise.all([
    otherClubIds.length ? loadClubPlayerSnapshots(db, inArray(t.clubPlayers.club_id, otherClubIds)) : [],
    db
      .select(
        pick(t.transferOffers, [
          "id", "game_id", "season_number", "parent_offer_id", "created_by_club_id", "responder_club_id", "from_club_id",
          "to_club_id", "target_club_player_id", "target_player_id", "offered_club_player_id", "offered_player_id",
          "cash_amount", "status", "created_at", "resolved_at",
        ]),
      )
      .from(t.transferOffers)
      .where(
        and(
          eq(t.transferOffers.game_id, game.id),
          eq(t.transferOffers.season_number, seasonNumber),
          eq(t.transferOffers.status, "open"),
          or(
            eq(t.transferOffers.created_by_club_id, ownId),
            eq(t.transferOffers.responder_club_id, ownId),
            eq(t.transferOffers.from_club_id, ownId),
            eq(t.transferOffers.to_club_id, ownId),
          ),
        ),
      )
      .orderBy(desc(t.transferOffers.created_at)),
    db
      .select(pick(t.transferOffers, ["from_club_id", "to_club_id", "offered_club_player_id"]))
      .from(t.transferOffers)
      .where(
        and(
          eq(t.transferOffers.game_id, game.id),
          eq(t.transferOffers.season_number, seasonNumber),
          eq(t.transferOffers.status, "accepted"),
          or(eq(t.transferOffers.from_club_id, ownId), eq(t.transferOffers.to_club_id, ownId)),
        ),
      ),
    db
      .select(
        pick(t.poachRequests, [
          "id", "game_id", "season_number", "from_club_id", "to_club_id", "target_club_player_id", "target_player_id",
          "cash_amount", "status", "created_at", "resolved_at",
        ]),
      )
      .from(t.poachRequests)
      .where(
        and(
          eq(t.poachRequests.game_id, game.id),
          eq(t.poachRequests.season_number, seasonNumber),
          inArray(t.poachRequests.status, poachStatuses),
          or(eq(t.poachRequests.from_club_id, ownId), eq(t.poachRequests.to_club_id, ownId)),
        ),
      )
      .orderBy(desc(t.poachRequests.created_at)),
    db
      .select(pick(t.poachRequests, ["target_club_player_id", "season_number"]))
      .from(t.poachRequests)
      .where(
        and(
          eq(t.poachRequests.game_id, game.id),
          eq(t.poachRequests.season_number, seasonNumber - 1),
          inArray(t.poachRequests.status, poachStatuses),
        ),
      ),
  ]);

  // Clubs of offers and requests are clubs of this game, which are already loaded.
  const clubsById = new Map(clubs.map((club) => [club.id, club]));
  const clubRef = (clubId: string) => {
    const club = clubsById.get(clubId);
    return club ? { id: club.id, club_name: club.club_name, club_color: club.club_color, manager_name: club.manager_name } : null;
  };
  const referencedClubPlayerIds = [
    ...new Set(
      [
        ...offerRows.flatMap((row) => [row.target_club_player_id, row.offered_club_player_id]),
        ...poachRows.map((row) => row.target_club_player_id),
      ].filter((id): id is string => Boolean(id)),
    ),
  ];
  const referencedClubPlayers = new Map(
    (referencedClubPlayerIds.length
      ? await loadClubPlayerSnapshots(db, inArray(t.clubPlayers.id, referencedClubPlayerIds))
      : []
    ).map((player) => [player.id, player]),
  );
  const clubPlayerRef = (clubPlayerId: string | null) => (clubPlayerId ? (referencedClubPlayers.get(clubPlayerId) ?? null) : null);

  const otherPlayersByClubId = new Map<string, ClubPlayerSnapshot[]>();
  for (const row of otherPlayers) {
    const rows = otherPlayersByClubId.get(row.club_id) ?? [];
    rows.push(row);
    otherPlayersByClubId.set(row.club_id, rows);
  }

  const offers = offerRows
    .map((row) => {
      const fromClub = clubRef(row.from_club_id);
      const toClub = clubRef(row.to_club_id);
      return {
        ...row,
        from_club: fromClub && { id: fromClub.id, club_name: fromClub.club_name, club_color: fromClub.club_color },
        to_club: toClub && { id: toClub.id, club_name: toClub.club_name, club_color: toClub.club_color },
        target_club_player: clubPlayerRef(row.target_club_player_id),
        offered_club_player: clubPlayerRef(row.offered_club_player_id),
      } as unknown as TransferOfferRow;
    })
    .map(normalizeTransferOfferRow);
  const managerDeparturesCount = acceptedRows.reduce((count, row) => {
    if (row.to_club_id === ownId) {
      count += 1;
    }
    if (row.from_club_id === ownId && row.offered_club_player_id) {
      count += 1;
    }
    return count;
  }, 0);

  const poachedLastSeasonIds = new Set(poachHistoryRows.map((row) => row.target_club_player_id));
  const buyerAttractiveness = resolvePoachAttractivenessStars(ownClub, seasonNumber);
  const poachRequests = poachRows
    .map(
      (row) =>
        ({
          ...row,
          from_club: clubRef(row.from_club_id),
          to_club: clubRef(row.to_club_id),
          target_club_player: clubPlayerRef(row.target_club_player_id),
        }) as unknown as PoachRequestRow,
    )
    .map(normalizePoachRequestRow);
  const poachableClubs = clubs
    .filter((club) => club.id !== ownClub.id)
    .map((club) => {
      const sellerAttractiveness = resolvePoachAttractivenessStars(club, seasonNumber);
      const squad = otherPlayersByClubId.get(club.id) ?? [];
      const players = filterPoachablePlayersForBuyer({
        buyerAttractivenessStars: buyerAttractiveness,
        currentSeason: seasonNumber,
        players: squad.map((player) => ({
          club_player_id: player.id,
          current_stars: Number(player.current_stars),
          unavailable_until_season: player.unavailable_until_season,
          was_poached_last_season: poachedLastSeasonIds.has(player.id),
        })),
        sellerAttractivenessStars: sellerAttractiveness,
      })
        .map((candidate) => squad.find((player) => player.id === candidate.club_player_id))
        .filter((player): player is ClubPlayerSnapshot => Boolean(player));

      return {
        attractiveness_stars: sellerAttractiveness,
        club: {
          club_color: club.club_color,
          club_name: club.club_name,
          id: club.id,
          manager_name: club.manager_name,
        },
        players,
      };
    })
    .filter((entry) => entry.players.length > 0);

  return {
    attractiveness_stars: buyerAttractiveness,
    incoming_offers: offers.filter((offer) => getTransferOfferResponderClubId(offer) === ownClub.id),
    incoming_poach_requests: poachRequests.filter((request) => request.to_club_id === ownClub.id && request.status === "open"),
    manager_departures_count: managerDeparturesCount,
    other_clubs: clubs
      .filter((club) => club.id !== ownClub.id)
      .map((club) => ({
        club: {
          club_color: club.club_color,
          club_name: club.club_name,
          id: club.id,
          manager_name: club.manager_name,
        },
        squad: otherPlayersByClubId.get(club.id) ?? [],
      })),
    outgoing_offers: offers.filter((offer) => getTransferOfferCreatorClubId(offer) === ownClub.id),
    outgoing_poach_requests: poachRequests.filter((request) => request.from_club_id === ownClub.id && request.status === "open"),
    poachable_clubs: poachableClubs,
  };
}

function normalizeTransferOfferRow(row: TransferOfferRow): TransferOfferSnapshot {
  return {
    ...row,
    cash_amount: Number(row.cash_amount ?? 0),
    from_club: row.from_club ?? { club_color: null, club_name: "Club", id: row.from_club_id },
    offered_club_player: row.offered_club_player ?? null,
    status: normalizeTransferOfferStatus(row.status),
    target_club_player: row.target_club_player ?? null,
    to_club: row.to_club ?? { club_color: null, club_name: "Club", id: row.to_club_id },
  };
}

function normalizeTransferOfferStatus(status: string): TransferOfferSnapshot["status"] {
  if (status === "accepted" || status === "cancelled" || status === "countered" || status === "declined" || status === "expired") {
    return status;
  }

  return "open";
}

function normalizePoachRequestRow(row: PoachRequestRow): PoachRequestSnapshot {
  const status =
    row.status === "accepted" || row.status === "declined" || row.status === "cancelled" ? row.status : "open";

  return {
    ...row,
    cash_amount: Number(row.cash_amount ?? 0),
    from_club: row.from_club ?? { club_color: null, club_name: "Club", id: row.from_club_id, manager_name: "Manager" },
    status,
    target_club_player: row.target_club_player ?? null,
    to_club: row.to_club ?? { club_color: null, club_name: "Club", id: row.to_club_id, manager_name: "Manager" },
  };
}

function normalizePurchasePrice(value: unknown): number | null {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null;
  }

  return parsed;
}

function normalizeClubPlayerRow(row: ClubPlayerSnapshot): ClubPlayerSnapshot {
  return {
    ...row,
    purchase_price: normalizePurchasePrice(row.purchase_price),
    seasons_at_club: normalizeSeasonsAtClub(row.seasons_at_club),
    stars_at_acquisition: normalizeStarsAtAcquisition(row.stars_at_acquisition, row.current_stars, row.player.base_stars),
  };
}

function normalizeStarsAtAcquisition(
  value: unknown,
  currentStars: number | string,
  baseStars?: number | string | null,
): number {
  const parsed = Number(value);
  if (Number.isFinite(parsed) && parsed >= 0) {
    return Math.trunc(parsed);
  }

  const fallback = Number(baseStars ?? currentStars);
  return Number.isFinite(fallback) && fallback >= 0 ? Math.trunc(fallback) : 0;
}

function sortClubPlayers(squad: ClubPlayerSnapshot[]) {
  return [...squad].map(normalizeClubPlayerRow).sort((a, b) => {
    const posOrder: Record<string, number> = { GK: 0, DEF: 1, MID: 2, ATT: 3 };
    const posDiff = (posOrder[a.player.position] ?? 4) - (posOrder[b.player.position] ?? 4);
    if (posDiff !== 0) return posDiff;

    const starsDiff = Number(b.current_stars) - Number(a.current_stars);
    if (starsDiff !== 0) return starsDiff;

    return getClubPlayerDisplayName(a).localeCompare(getClubPlayerDisplayName(b), "de");
  });
}

async function loadClubLockedLineupSnapshot(db: Queryable, clubId: string): Promise<LineupSnapshotSide> {
  const rows = await db
    .select(pick(t.clubPlayers, ["custom_name", "current_stars", "current_zone", "lineup_slot", "player_id"]))
    .from(t.clubPlayers)
    .where(and(eq(t.clubPlayers.club_id, clubId), ne(t.clubPlayers.current_zone, "bench")))
    .orderBy(asc(t.clubPlayers.lineup_slot));
  const data = await embedOne(db, rows, {
    fk: "player_id",
    as: "player",
    table: t.players,
    columns: ["attacker_archetype", "defender_archetype", "display_name"],
  });

  return buildLineupSnapshotFromPlayers(data as unknown as LineupSnapshotClubPlayerRow[]);
}

const OPPONENT_TOP_PLAYER_LIMIT = 3;

async function loadOpponentTopPlayersByClubId(db: Queryable, clubIds: string[]): Promise<Record<string, OpponentTopPlayerSnapshot[]>> {
  if (clubIds.length === 0) {
    return {};
  }

  const rows = await db
    .select(pick(t.clubPlayers, ["club_id", "custom_name", "current_stars", "player_id"]))
    .from(t.clubPlayers)
    .where(inArray(t.clubPlayers.club_id, clubIds));
  const data = await embedOne(db, rows, { fk: "player_id", as: "player", table: t.players, columns: ["display_name", "position"] });

  const grouped = new Map<string, OpponentTopPlayerSnapshot[]>();

  for (const row of data) {
    const players = grouped.get(row.club_id) ?? [];
    players.push({
      name: getClubPlayerDisplayNameFromRow(row),
      position: row.player?.position,
      stars: Number(row.current_stars),
    });
    grouped.set(row.club_id, players);
  }

  const result: Record<string, OpponentTopPlayerSnapshot[]> = {};
  for (const clubId of clubIds) {
    const sorted = (grouped.get(clubId) ?? []).sort((left, right) => right.stars - left.stars || left.name.localeCompare(right.name, "de"));
    result[clubId] = sorted.slice(0, OPPONENT_TOP_PLAYER_LIMIT);
  }

  return result;
}

async function getSeasonSnapshot(game: LobbyGame, viewerClub?: LobbyClub): Promise<SeasonSnapshot | null> {
  if (!["season", "prematch", "match", "season_end"].includes(game.phase)) {
    return null;
  }

  const db = getDb();
  const seasonNumber = Number(game.settings?.seasonNumber ?? 1);
  const [fixtureRows, standingRows] = await Promise.all([
    db
      .select(
        pick(t.fixtures, [
          "id", "game_id", "season_number", "matchday", "home_participant_id", "away_participant_id", "status",
          "match_state", "current_third", "home_ready_for_next_third", "away_ready_for_next_third", "partial_result",
          "home_lineup_locked", "away_lineup_locked", "home_locked_def", "home_locked_mid", "home_locked_att",
          "away_locked_def", "away_locked_mid", "away_locked_att", "home_score", "away_score", "home_third_points",
          "away_third_points", "result", "completed_at", "derby_day", "retro_win_used", "retro_win_result",
          "home_cpu_lineup_id", "away_cpu_lineup_id", "home_talk", "away_talk",
        ]),
      )
      .from(t.fixtures)
      .where(and(eq(t.fixtures.game_id, game.id), eq(t.fixtures.season_number, seasonNumber)))
      .orderBy(asc(t.fixtures.matchday), asc(t.fixtures.id)),
    db
      .select(
        pick(t.seasonStandings, [
          "participant_id", "season_number", "played", "wins", "draws", "losses", "match_points", "manager_match_points",
          "third_points_for", "third_points_against", "fixture_points_for", "fixture_points_against", "rank",
        ]),
      )
      .from(t.seasonStandings)
      .where(and(eq(t.seasonStandings.game_id, game.id), eq(t.seasonStandings.season_number, seasonNumber)))
      .orderBy(asc(t.seasonStandings.rank)),
  ]);

  const participantIds = [
    ...new Set([...fixtureRows.flatMap((f) => [f.home_participant_id, f.away_participant_id]), ...standingRows.map((s) => s.participant_id)]),
  ];
  const cpuLineupIds = [
    ...new Set(fixtureRows.flatMap((f) => [f.home_cpu_lineup_id, f.away_cpu_lineup_id]).filter((id): id is string => Boolean(id))),
  ];
  const [participantRows, cpuLineupRows] = await Promise.all([
    participantIds.length
      ? db
          .select(pick(t.seasonParticipants, ["id", "game_id", "season_number", "kind", "club_id", "cpu_team_id", "display_name"]))
          .from(t.seasonParticipants)
          .where(inArray(t.seasonParticipants.id, participantIds))
      : [],
    cpuLineupIds.length
      ? db
          .select(pick(t.cpuLineups, ["id", "display_name", "def_stars", "mid_stars", "att_stars"]))
          .from(t.cpuLineups)
          .where(inArray(t.cpuLineups.id, cpuLineupIds))
      : [],
  ]);
  const participantsById = new Map(participantRows.map((row) => [row.id, row]));
  const cpuLineupsById = new Map(cpuLineupRows.map((row) => [row.id, row]));

  // Superclub 2.0 stores the CPU strength per fixture; it replaces the catalogue values.
  const cpuLineup = (id: string | null, def: number | null, mid: number | null, att: number | null) => {
    const lineup = id ? (cpuLineupsById.get(id) ?? null) : null;
    return lineup && def != null && mid != null && att != null ? { ...lineup, def_stars: def, mid_stars: mid, att_stars: att } : lineup;
  };
  // A team talk stays hidden from the opponent until the match is over.
  const visibleTalk = (fixture: (typeof fixtureRows)[number], side: "home" | "away") => {
    const participant = participantsById.get(side === "home" ? fixture.home_participant_id : fixture.away_participant_id);
    const own = viewerClub !== undefined && participant?.club_id === viewerClub.id;
    return fixture.status === "completed" || own ? (side === "home" ? fixture.home_talk : fixture.away_talk) : null;
  };
  const normalizedFixtures = fixtureRows.map((fixture) => ({
    ...fixture,
    home_talk: visibleTalk(fixture, "home"),
    away_talk: visibleTalk(fixture, "away"),
    home_participant: participantsById.get(fixture.home_participant_id) ?? null,
    away_participant: participantsById.get(fixture.away_participant_id) ?? null,
    home_cpu_lineup: cpuLineup(fixture.home_cpu_lineup_id, fixture.home_locked_def, fixture.home_locked_mid, fixture.home_locked_att),
    away_cpu_lineup: cpuLineup(fixture.away_cpu_lineup_id, fixture.away_locked_def, fixture.away_locked_mid, fixture.away_locked_att),
  })) as unknown as SeasonFixtureSnapshot[];
  const standings = standingRows.map((standing) => ({
    ...standing,
    participant: participantsById.get(standing.participant_id) ?? null,
  })) as unknown as SeasonStandingSnapshot[];

  const currentMatchday = normalizedFixtures.find((fixture) => fixture.status !== "completed")?.matchday ?? normalizedFixtures.at(-1)?.matchday ?? 1;
  const humanClubIds = [
    ...new Set(
      normalizedFixtures.flatMap((fixture) =>
        [
          fixture.home_participant?.kind === "human" ? fixture.home_participant.club_id : null,
          fixture.away_participant?.kind === "human" ? fixture.away_participant.club_id : null,
        ].filter((id): id is string => Boolean(id)),
      ),
    ),
  ];
  let nextMatchZoneBoostsByClubId: Record<string, Record<"ATT" | "DEF" | "MID", number>> = {};
  if (humanClubIds.length > 0) {
    const nextMatchEffectRows = await db
      .select(pick(t.clubPendingEffects, ["club_id", "effect_type", "payload", "scope"]))
      .from(t.clubPendingEffects)
      .where(
        and(
          inArray(t.clubPendingEffects.club_id, humanClubIds),
          eq(t.clubPendingEffects.scope, "next_match"),
          isNull(t.clubPendingEffects.consumed_at),
        ),
      );
    nextMatchZoneBoostsByClubId = buildNextMatchZoneBoostsByClubId(
      nextMatchEffectRows as Array<{ club_id: string; effect_type: string; payload: Record<string, unknown>; scope: string }>,
    );
  }
  const managerStandings = await getManagerStandings(game, standings);
  const tierByCpuTeamId = await loadCpuTierByTeamId(db, standings, normalizedFixtures);
  const enrichedStandings = enrichParticipantsWithCpuTier(standings, tierByCpuTeamId);
  const enrichedFixtures = enrichFixtureParticipantsWithCpuTier(normalizedFixtures, tierByCpuTeamId);

  const opponent_locked_lineups: SeasonSnapshot["opponent_locked_lineups"] = [];
  const analyticsLevel = viewerClub?.analytics_hub_level ?? 0;
  if (viewerClub && analyticsLevel >= 2) {
    const currentFixtures = enrichedFixtures.filter(
      (fixture) => fixture.matchday === currentMatchday && fixture.status !== "completed",
    );
    for (const fixture of currentFixtures) {
      const isHome = fixture.home_participant.club_id === viewerClub.id;
      const isAway = fixture.away_participant.club_id === viewerClub.id;
      if (!isHome && !isAway) {
        continue;
      }
      const opponentClubId = isHome ? fixture.away_participant.club_id : fixture.home_participant.club_id;
      const opponentLocked = isHome ? fixture.away_lineup_locked : fixture.home_lineup_locked;
      if (!opponentClubId || !opponentLocked) {
        continue;
      }
      opponent_locked_lineups.push({
        fixture_id: fixture.id,
        opponent_club_id: opponentClubId,
        lineup: await loadClubLockedLineupSnapshot(db, opponentClubId),
      });
    }
  }

  const opponentTopPlayersByClubId = await loadOpponentTopPlayersByClubId(db, humanClubIds);

  return {
    current_matchday: currentMatchday,
    fixtures: enrichedFixtures,
    manager_standings: managerStandings,
    next_match_zone_boosts_by_club_id: nextMatchZoneBoostsByClubId,
    opponent_locked_lineups,
    opponent_top_players_by_club_id: opponentTopPlayersByClubId,
    standings: enrichedStandings,
  };
}

type CpuTierMap = Map<string, CpuStrengthTier>;

async function loadCpuTierByTeamId(
  db: Queryable,
  standings: SeasonStandingSnapshot[],
  fixtures: SeasonFixtureSnapshot[],
): Promise<CpuTierMap> {
  const cpuIds = new Set<string>();
  for (const row of standings) {
    if (row.participant.kind === "cpu" && row.participant.cpu_team_id) {
      cpuIds.add(row.participant.cpu_team_id);
    }
  }
  for (const fixture of fixtures) {
    if (fixture.home_participant?.kind === "cpu" && fixture.home_participant.cpu_team_id) {
      cpuIds.add(fixture.home_participant.cpu_team_id);
    }
    if (fixture.away_participant?.kind === "cpu" && fixture.away_participant.cpu_team_id) {
      cpuIds.add(fixture.away_participant.cpu_team_id);
    }
  }
  if (cpuIds.size === 0) {
    return new Map();
  }

  const data = await db
    .select({ id: t.cpuTeams.id, strength_tier: t.cpuTeams.strength_tier })
    .from(t.cpuTeams)
    .where(inArray(t.cpuTeams.id, [...cpuIds]));

  return new Map(data.map((row) => [row.id, row.strength_tier as CpuStrengthTier]));
}

function enrichParticipantsWithCpuTier(
  standings: SeasonStandingSnapshot[],
  tierByCpuTeamId: CpuTierMap,
): SeasonStandingSnapshot[] {
  return standings.map((row) => {
    if (row.participant.kind !== "cpu" || !row.participant.cpu_team_id) {
      return row;
    }
    return {
      ...row,
      participant: {
        ...row.participant,
        cpu_strength_tier: tierByCpuTeamId.get(row.participant.cpu_team_id) ?? null,
      },
    };
  });
}

function enrichFixtureParticipantsWithCpuTier(
  fixtures: SeasonFixtureSnapshot[],
  tierByCpuTeamId: CpuTierMap,
): SeasonFixtureSnapshot[] {
  const enrichOne = (participant: SeasonFixtureSnapshot["home_participant"]) => {
    if (!participant || participant.kind !== "cpu" || !participant.cpu_team_id) {
      return participant;
    }
    return {
      ...participant,
      cpu_strength_tier: tierByCpuTeamId.get(participant.cpu_team_id) ?? null,
    };
  };

  return fixtures.map((fixture) => ({
    ...fixture,
    home_participant: enrichOne(fixture.home_participant),
    away_participant: enrichOne(fixture.away_participant),
  }));
}

async function getMatchNewsSnapshot(game: LobbyGame): Promise<MatchNewsSnapshot[]> {
  const rows = await getDb()
    .select(
      pick(t.matchNews, ["id", "game_id", "fixture_id", "club_id", "club_game_changer_id", "category", "headline", "detail", "created_at"]),
    )
    .from(t.matchNews)
    .where(eq(t.matchNews.game_id, game.id))
    .orderBy(desc(t.matchNews.created_at))
    .limit(50);

  return rows as unknown as MatchNewsSnapshot[];
}

async function getManagerStandings(game: LobbyGame, standings: SeasonStandingSnapshot[]): Promise<ManagerStandingSnapshot[]> {
  const humanClubIds = standings
    .map((standing) => standing.participant)
    .filter((participant) => participant.kind === "human" && participant.club_id)
    .map((participant) => participant.club_id as string);

  if (humanClubIds.length === 0) {
    return [];
  }

  const db = getDb();
  const clubs = await db
    .select(pick(t.clubs, ["id", "club_name", "points", "season_rank", "status", "squad_stars"]))
    .from(t.clubs)
    .where(inArray(t.clubs.id, humanClubIds));

  const missingSquadStarClubIds = humanClubIds.filter((clubId) => {
    const club = clubs.find((row) => row.id === clubId);
    return club?.squad_stars == null;
  });
  const starsByClubId = new Map<string, number>();

  if (missingSquadStarClubIds.length > 0) {
    const squadRows = await db
      .select({ club_id: t.clubPlayers.club_id, current_stars: t.clubPlayers.current_stars })
      .from(t.clubPlayers)
      .where(inArray(t.clubPlayers.club_id, missingSquadStarClubIds));

    for (const row of squadRows) {
      starsByClubId.set(row.club_id, (starsByClubId.get(row.club_id) ?? 0) + Number(row.current_stars ?? 0));
    }
  }

  const clubsById = new Map(clubs.map((club) => [club.id, club]));
  const rows = standings
    .filter((standing) => standing.participant.kind === "human" && standing.participant.club_id)
    .map((standing) => {
      const clubId = standing.participant.club_id as string;
      const club = clubsById.get(clubId);
      const squadStars = Number(club?.squad_stars ?? starsByClubId.get(clubId) ?? 0);
      const managerMatchPoints = Number(standing.manager_match_points ?? standing.match_points ?? 0);
      const seasonScore = calculateManagerStandingScore(managerMatchPoints);
      const legs = getSeasonMode(game.settings) === "double_round_robin" ? 2 : 1;
      const stageScore = calculateManagerStageScore(squadStars, managerMatchPoints / legs);
      const band = getManagerScoreBand(stageScore);

      return {
        attractiveness_stars: band.attractivenessStars,
        club_id: clubId,
        club_name: club?.club_name ?? standing.participant.display_name,
        rank: Number(club?.season_rank ?? 1),
        season_match_points: managerMatchPoints,
        season_score: seasonScore,
        squad_stars: squadStars,
        stage_score: stageScore,
        status: band.status,
      };
    })
    .sort((a, b) => {
      const scoreDiff = b.season_score - a.season_score;
      if (scoreDiff !== 0) return scoreDiff;
      const squadDiff = b.squad_stars - a.squad_stars;
      if (squadDiff !== 0) return squadDiff;
      return a.club_name.localeCompare(b.club_name);
    });

  return rows.map((row, index) => ({ ...row, rank: index + 1 }));
}

type DeadlineAuctionRow = Omit<DeadlineAuctionSnapshot, "bids"> & {
  bids: DeadlineBidSnapshot[] | null;
};

function redactScheduledDeadlinePlayer<T extends DraftPlayerRow>(player: T): T {
  return {
    ...player,
    attacker_archetype: "beta",
    base_stars: 0,
    chemistry_left: false,
    chemistry_right: false,
    chemistry_symbol: "star",
    defender_archetype: "beta",
    display_name: "Verdeckt",
    eligible_positions: [],
    minimum_bid: 0,
    nationality: "?",
    position: "?",
    potential_stars: 0,
    region: "hidden",
    scouting_price: 0,
    skill_max: 0,
    visibility: "hidden",
  };
}

async function getDeadlineSnapshot(
  game: LobbyGame,
  clubs: LobbyClub[],
  viewerClub?: LobbyClub,
): Promise<DeadlineSnapshot | null> {
  if (game.phase !== "deadline_day") {
    return null;
  }

  const db = getDb();
  const seasonNumber = Number(game.settings?.seasonNumber ?? 1);
  const auctionRows = await db
    .select(
      pick(t.auctions, [
        "id", "game_id", "player_id", "status", "minimum_bid", "winning_club_id", "opened_by_club_id", "season_number",
        "auction_index", "current_bid_club_id", "current_amount", "turn_started_at", "passed_club_ids",
        "bid_order_club_ids", "created_at", "resolved_at",
      ]),
    )
    .from(t.auctions)
    .where(and(eq(t.auctions.game_id, game.id), eq(t.auctions.season_number, seasonNumber)))
    .orderBy(asc(t.auctions.auction_index));
  const auctionIds = auctionRows.map((auction) => auction.id);
  const [auctionsWithPlayer, bidRows] = await Promise.all([
    embedOne(db, auctionRows, { fk: "player_id", as: "player", table: t.players, columns: DRAFT_PLAYER_COLUMNS }),
    auctionIds.length
      ? db
          .select(pick(t.bids, ["id", "auction_id", "club_id", "amount", "locked", "created_at"]))
          .from(t.bids)
          .where(inArray(t.bids.auction_id, auctionIds))
          .orderBy(asc(t.bids.created_at))
      : [],
  ]);
  const bidsByAuctionId = new Map<string, DeadlineBidSnapshot[]>();
  for (const bid of bidRows) {
    const list = bidsByAuctionId.get(bid.auction_id) ?? [];
    list.push(bid as unknown as DeadlineBidSnapshot);
    bidsByAuctionId.set(bid.auction_id, list);
  }
  const data = auctionsWithPlayer.map((auction) => ({
    ...auction,
    bids: bidsByAuctionId.get(auction.id) ?? [],
  })) as unknown as DeadlineAuctionRow[];

  const revealScheduledPlayers = canRevealDeadlineAuctionPlayers(viewerClub?.analytics_hub_level ?? 0);
  const auctions = data.map((auction): DeadlineAuctionSnapshot => {
    const player =
      auction.status === "scheduled" && !revealScheduledPlayers
        ? redactScheduledDeadlinePlayer(auction.player)
        : auction.player;
    return {
      ...auction,
      player,
      bids: auction.bids ?? [],
      current_amount: Number(auction.current_amount ?? 0),
      minimum_bid: Number(auction.minimum_bid ?? 0),
      passed_club_ids: auction.passed_club_ids ?? [],
      bid_order_club_ids: auction.bid_order_club_ids ?? [],
    };
  });
  const activeAuction = auctions.find((auction) => auction.status === "open") ?? null;
  const completedCount = auctions.filter((auction) => auction.status === "resolved" || auction.status === "passed").length;

  return {
    active_auction: activeAuction,
    auction_count: getDeadlineAuctionCount(clubs.length),
    auctions,
    completed_count: completedCount,
  };
}

async function loadClubStaffSnapshots(db: Queryable, clubId: string): Promise<ClubStaffSnapshot[]> {
  const rows = await db
    .select(pick(t.clubStaff, ["id", "staff_card_id", "hired_at"]))
    .from(t.clubStaff)
    .where(eq(t.clubStaff.club_id, clubId))
    .orderBy(asc(t.clubStaff.hired_at));
  const withCard = await embedOne(db, rows, { fk: "staff_card_id", as: "card", table: t.staffCards, columns: STAFF_CARD_COLUMNS });
  return withCard as unknown as ClubStaffSnapshot[];
}

async function getClubOverviewSnapshot(
  game: LobbyGame,
  club: LobbyClub,
  clubCount: number,
  activeView: string,
): Promise<ClubOverviewSnapshot> {
  const db = getDb();
  const clubId = club.id;
  const seasonNumber = Number(game.settings?.seasonNumber ?? 1);
  const profile = getClubOverviewLoadProfile(game.phase, activeView);
  const [
    loadedClubPlayers,
    staffRows,
    gameChangerRows,
    carriedSecretWeaponRows,
    pendingEffectRows,
    investmentRows,
    trainingTransactions,
    saleTransactions,
    openOfferRows,
    sponsorContractRows,
    openPendingGameChangerRows,
  ] = await Promise.all([
    profile.loadSquad ? loadClubPlayerSnapshots(db, eq(t.clubPlayers.club_id, clubId)) : [],
    profile.loadStaff ? loadClubStaffSnapshots(db, clubId) : [],
    profile.loadGameChangers
      ? loadClubGameChangerSnapshots(
          db,
          and(eq(t.clubGameChangers.club_id, clubId), eq(t.clubGameChangers.season_number, seasonNumber)),
          80,
        )
      : [],
    profile.loadGameChangers && seasonNumber > 1
      ? loadClubGameChangerSnapshots(
          db,
          and(
            eq(t.clubGameChangers.club_id, clubId),
            lt(t.clubGameChangers.season_number, seasonNumber),
            isNull(t.clubGameChangers.used_at),
          ),
          40,
        )
      : [],
    profile.loadPendingEffects
      ? db
          .select(
            pick(t.clubPendingEffects, [
              "id", "club_id", "season_number", "effect_type", "payload", "scope", "consumed_at", "fixture_id",
              "source_club_game_changer_id", "created_at",
            ]),
          )
          .from(t.clubPendingEffects)
          .where(
            and(
              eq(t.clubPendingEffects.club_id, clubId),
              eq(t.clubPendingEffects.season_number, seasonNumber),
              isNull(t.clubPendingEffects.consumed_at),
            ),
          )
          .orderBy(asc(t.clubPendingEffects.created_at))
      : [],
    profile.loadInvestments
      ? db
          .select(pick(t.investments, ["id", "game_id", "club_id", "season_number", "action", "cost", "created_at"]))
          .from(t.investments)
          .where(and(eq(t.investments.club_id, clubId), eq(t.investments.season_number, seasonNumber)))
          .orderBy(desc(t.investments.created_at))
          .limit(200)
      : [],
    profile.loadTrainingTransactions
      ? db
          .select(pick(t.transactions, ["id", "created_at", "metadata"]))
          .from(t.transactions)
          .where(
            and(
              eq(t.transactions.game_id, game.id),
              eq(t.transactions.club_id, clubId),
              eq(t.transactions.reason, "training"),
              jsonbContains(t.transactions.metadata, { season_number: seasonNumber }),
            ),
          )
          .orderBy(desc(t.transactions.created_at))
          .limit(80)
      : [],
    profile.loadSalesTransactions
      ? db
          .select(pick(t.transactions, ["id", "metadata"]))
          .from(t.transactions)
          .where(
            and(
              eq(t.transactions.game_id, game.id),
              eq(t.transactions.club_id, clubId),
              eq(t.transactions.reason, "player_sale"),
              jsonbContains(t.transactions.metadata, { season_number: seasonNumber }),
            ),
          )
          .limit(3)
      : [],
    profile.loadOpenStaffOffer
      ? db
          .select(pick(t.staffOffers, ["id", "season_number", "status", "offered_card_ids", "chosen_card_id"]))
          .from(t.staffOffers)
          .where(and(eq(t.staffOffers.club_id, clubId), eq(t.staffOffers.season_number, seasonNumber), eq(t.staffOffers.status, "open")))
          .limit(1)
      : [],
    profile.loadSponsorContracts
      ? db.select().from(t.clubSponsorContracts).where(eq(t.clubSponsorContracts.club_id, clubId)).orderBy(asc(t.clubSponsorContracts.created_at))
      : [],
    // Open choices block the whole game in a modal, so they load in every view.
    loadClubGameChangerSnapshots(db, and(eq(t.clubGameChangers.club_id, clubId), eq(t.clubGameChangers.status, "pending")), 20),
  ]);
  // The choice modal lists the squad (e.g. "dismiss players worth 4 stars").
  const clubPlayers =
    loadedClubPlayers.length === 0 && openPendingGameChangerRows.length > 0
      ? await loadClubPlayerSnapshots(db, eq(t.clubPlayers.club_id, clubId))
      : loadedClubPlayers;
  const staffHealsPerMatchday = getStaffHealsPerMatchday(
    staffRows.flatMap((s) => (s.card?.effects ?? []) as Array<{ type: string; perMatchday?: unknown }>),
  );
  const staffHealsRemaining =
    staffHealsPerMatchday > 0
      ? getStaffHealsRemaining(
          staffHealsPerMatchday,
          club.staff_heals_window,
          club.staff_heals_used,
          await getStaffHealWindow(db, game.id, seasonNumber),
        )
      : 0;

  let gameChangerRowsFinal: ClubGameChangerSnapshot[] = gameChangerRows;
  if (profile.loadGameChangers && seasonNumber > 1 && carriedSecretWeaponRows.length > 0) {
    gameChangerRowsFinal = mergeCarriedSecretWeapons(gameChangerRowsFinal, carriedSecretWeaponRows);
  }
  const openPendingGameChangerRowsFinal: ClubGameChangerSnapshot[] = openPendingGameChangerRows;
  const pendingEffects = pendingEffectRows as unknown as ClubPendingEffectSnapshot[];
  const investments = investmentRows as unknown as InvestmentSnapshot[];

  let openStaffOffer: StaffOfferSnapshot | null = null;
  const openOfferRow = openOfferRows[0];
  if (openOfferRow) {
    const offeredCards = await db
      .select(pick(t.staffCards, STAFF_CARD_COLUMNS))
      .from(t.staffCards)
      .where(inArray(t.staffCards.id, openOfferRow.offered_card_ids));

    openStaffOffer = {
      id: openOfferRow.id,
      season_number: openOfferRow.season_number,
      status: openOfferRow.status as "open",
      offered_card_ids: openOfferRow.offered_card_ids,
      chosen_card_id: openOfferRow.chosen_card_id,
      offered_cards: offeredCards as unknown as StaffCardRow[],
    };
  }

  const trainingEvents = filterTrainingEventsForWindow(
    trainingTransactions
      .map(parseTrainingEvent)
      .filter((event): event is NonNullable<ReturnType<typeof parseTrainingEvent>> => Boolean(event)),
    { gamePhase: game.phase, seasonNumber },
  );
  const squadStars = profile.loadSquad
    ? clubPlayers.reduce((total, owned) => total + Number(owned.current_stars), 0)
    : Number(club.squad_stars ?? 0);

  // Resolve status_override (Pressekonferenz / Fanmarsch) for the current season
  const overrideActive = isClubStatusOverrideActive(club, seasonNumber);
  const effectiveStatus = resolveEffectiveClubStatus(club, seasonNumber);

  // Resolve stadium_level_cap (Sicherheitsluecke im Konzept) for the current season
  const capUntil = club.stadium_level_cap_until_season ?? null;
  const capActive = club.stadium_level_cap != null && (capUntil == null || capUntil >= seasonNumber);
  const stadiumLevelEffective = capActive
    ? Math.min(club.stadium_level ?? 1, club.stadium_level_cap ?? 1)
    : (club.stadium_level ?? 1);

  // While a season runs, club.season_rank is the live league rank including CPU teams.
  // The payout uses the manager rank, so the forecast has to use it as well.
  const managerRank =
    isSeasonPhase(game.phase) && profile.loadInvestments
      ? (await getManagerScoreRows(db, game.id, seasonNumber)).find((row) => row.club_id === clubId)?.rank
      : undefined;
  const placementRank = managerRank ?? club.season_rank ?? 1;
  // Only the views that show the forecast pay for the two extra queries.
  const showsFinance = activeView === "dashboard" || activeView === "grounds";
  const [staffEffects, sponsorIncomeRows] = await Promise.all([
    profile.loadStaff || !showsFinance
      ? Promise.resolve(staffRows.flatMap((s) => (s.card?.effects ?? []) as Array<{ type?: unknown; [key: string]: unknown }>))
      : loadClubStaffEffects(db, clubId),
    showsFinance && isSponsoringEnabled(game.settings)
      ? db
          .select({ payload: t.clubPendingEffects.payload })
          .from(t.clubPendingEffects)
          .where(
            and(
              eq(t.clubPendingEffects.club_id, clubId),
              eq(t.clubPendingEffects.season_number, seasonNumber),
              eq(t.clubPendingEffects.effect_type, "sponsor_stadium_income_multiplier"),
              isNull(t.clubPendingEffects.consumed_at),
            ),
          )
      : Promise.resolve([]),
  ]);
  const seasonFinance = calculateSeasonFinance({
    managerCount: clubCount,
    rank: placementRank,
    sponsorIncomeFactor: sponsorIncomeRows.reduce((max, row) => Math.max(max, Number((row.payload as { factor?: number } | null)?.factor ?? 1)), 1),
    squadStars,
    staffEffects,
    stadiumLevel: stadiumLevelEffective,
    status: effectiveStatus,
  });

  const allGameChangers = gameChangerRowsFinal;
  const pendingChoices = collectPendingGameChangerChoices(
    allGameChangers,
    openPendingGameChangerRowsFinal,
  );
  const pendingOffseasonCardChoice = pendingChoices.some((row) =>
    isOffseasonCardChoicePayload(row.choice_payload),
  );

  const sponsorContracts = await Promise.all(
    (sponsorContractRows as unknown as SponsorContractRow[]).map((row) => {
      const contract = { ...row, progress: normalizeSponsorProgress(row.progress) };
      return contract.status === "active" ? withPlayerGrowthProgress(db, contract) : contract;
    }),
  );
  const sponsorOverview = !isSponsoringEnabled(game.settings)
    ? { ...EMPTY_SPONSOR_OVERVIEW, sponsor_prestige_tier: effectiveStatus, sponsor_prestige_label: SPONSOR_PRESTIGE_LABELS[effectiveStatus] }
    : buildClubSponsorOverview(sponsorContracts, game.phase, effectiveStatus);

  return {
    season_number: seasonNumber,
    sales_count: saleTransactions.length,
    squad: clubPlayers,
    staff: staffRows,
    game_changers: allGameChangers,
    pending_game_changer_choices: pendingChoices,
    pending_effects: pendingEffects,
    investments,
    open_staff_offer: openStaffOffer,
    training: {
      events: trainingEvents,
      status: (() => {
        const baseCapacity = getTrainingCapacity(club.training_level ?? 1).players;
        const offseasonPending = pendingEffects.filter((eff) =>
          isOffseasonPendingScopeActive(eff.scope, game.phase),
        );
        const extraPlayers = computeTrainingExtraPlayers({
          baseCapacity,
          offseasonTrainingCapacity: club.offseason_training_capacity ?? null,
          staffEffects: staffRows.flatMap((s) => (s.card?.effects ?? []) as Array<Record<string, unknown>>),
          pendingEffects: offseasonPending,
          phase: game.phase,
        });
        return getTrainingStatus({
          events: trainingEvents,
          trainingLevel: club.training_level ?? 1,
          extraPlayers,
        });
      })(),
    },
    finance: {
      club_id: clubId,
      money: Number(club.money),
      squad_stars: squadStars,
      wages: seasonFinance.wages,
      wage_multiplier: seasonFinance.wageMultiplier,
      stadium_income: seasonFinance.stadiumIncome,
      staff_income_bonus: seasonFinance.staffIncomeBonus,
      placement_reward: seasonFinance.placementReward,
      placement_rank: placementRank,
      projected_income: seasonFinance.income,
      projected_net: seasonFinance.net,
      effective_status: effectiveStatus,
      status_override_active: overrideActive,
    },
    ...sponsorOverview,
    medical_heals_remaining: getMedicalHealsRemaining(
      club.medical_center_level ?? 0,
      club.medical_heals_used_season ?? 0,
    ),
    staff_heals_remaining: staffHealsRemaining,
    nlz_archetype_respec_available:
      (club.youth_academy_level ?? 0) >= 2 && (club.nlz_archetype_respecs_used_season ?? 0) < 1,
    last_place_bonus: buildLastPlaceBonusSnapshot(club.prestige_state, seasonNumber, pendingOffseasonCardChoice, isSuperclub2(game.settings)),
  };
}

export async function getSavedGamesForCurrentUser() {
  const { userId } = await auth();
  if (!userId) {
    return [];
  }

  const db = getDb();
  const memberships = await db
    .select({ game_id: t.gameMembers.game_id, is_host: t.gameMembers.is_host })
    .from(t.gameMembers)
    .where(eq(t.gameMembers.clerk_user_id, userId));

  const gameIds = [...new Set(memberships.map((membership) => membership.game_id))];

  if (gameIds.length === 0) {
    return [];
  }

  const [gameRows, clubRows] = await Promise.all([
    db.select(pick(t.games, GAME_COLUMNS)).from(t.games).where(inArray(t.games.id, gameIds)).orderBy(desc(t.games.last_saved_at)),
    db.select(pick(t.clubs, CLUB_COLUMNS)).from(t.clubs).where(inArray(t.clubs.game_id, gameIds)),
  ]);
  const games = (gameRows as unknown as LobbyGame[]).map(normalizeGameRow);
  const clubs = clubRows as unknown as LobbyClub[];

  const clubsWithStars = await addSquadStars(clubs);
  const membershipByGameId = new Map(memberships.map((membership) => [membership.game_id, membership]));
  const clubsByGameId = new Map<string, LobbyClub[]>();

  for (const club of clubsWithStars) {
    const gameClubs = clubsByGameId.get(club.game_id) ?? [];
    gameClubs.push(club);
    clubsByGameId.set(club.game_id, gameClubs);
  }

  return games.map((game): SavedGameSummary => {
    const gameClubs = clubsByGameId.get(game.id) ?? [];
    const ownClub = gameClubs.find((club) => club.clerk_user_id === userId);

    return {
      id: game.id,
      room_code: game.room_code,
      phase: game.phase,
      host_clerk_user_id: game.host_clerk_user_id,
      save_name: game.save_name || `Room ${game.room_code}`,
      ruleset_label: getRulesetLabel(game.settings),
      save_status: game.save_status ?? "active",
      save_version: game.save_version ?? 1,
      last_saved_at: game.last_saved_at ?? game.updated_at ?? game.created_at ?? "",
      created_at: game.created_at ?? "",
      updated_at: game.updated_at ?? "",
      is_host: membershipByGameId.get(game.id)?.is_host ?? game.host_clerk_user_id === userId,
      club_count: gameClubs.length,
      ready_count: gameClubs.filter((club) => club.is_ready).length,
      own_club_name: ownClub?.club_name,
      own_club_color: ownClub?.club_color,
      season_number: Number(game.settings?.seasonNumber ?? 1),
      clubs: gameClubs.map((club) => ({ id: club.id, name: club.club_name, color: club.club_color, own: club.id === ownClub?.id })),
    };
  });
}

async function addSquadStars(clubs: LobbyClub[]) {
  const missingClubs = clubs.filter((club) => club.squad_stars == null || club.squad_size == null);
  const clubIds = missingClubs.map((club) => club.id);

  if (clubIds.length === 0) {
    return clubs.map((club) => ({
      ...club,
      squad_stars: Number(club.squad_stars ?? 0),
      squad_size: Number(club.squad_size ?? 0),
    }));
  }

  const data = await getDb()
    .select({ club_id: t.clubPlayers.club_id, current_stars: t.clubPlayers.current_stars })
    .from(t.clubPlayers)
    .where(inArray(t.clubPlayers.club_id, clubIds));

  const starsByClubId = new Map<string, number>();
  const sizeByClubId = new Map<string, number>();

  for (const row of data) {
    starsByClubId.set(row.club_id, (starsByClubId.get(row.club_id) ?? 0) + Number(row.current_stars));
    sizeByClubId.set(row.club_id, (sizeByClubId.get(row.club_id) ?? 0) + 1);
  }

  return clubs.map((club) => ({
    ...club,
    squad_stars: club.squad_stars == null ? (starsByClubId.get(club.id) ?? 0) : Number(club.squad_stars),
    squad_size: club.squad_size == null ? (sizeByClubId.get(club.id) ?? 0) : Number(club.squad_size),
  }));
}

type DraftRoundRow = {
  id: string;
  game_id: string;
  round_index: number;
  board_player_ids: string[];
  pick_order_club_ids: string[];
  picks: unknown;
  completed: boolean;
  created_at: string;
};

async function getDraftSnapshot(game: LobbyGame, clubs: LobbyClub[]): Promise<DraftRoundSnapshot | null> {
  if (game.phase !== "draft") {
    return null;
  }

  const db = getDb();
  const rounds = (await db
    .select(
      pick(t.draftRounds, ["id", "game_id", "round_index", "board_player_ids", "pick_order_club_ids", "picks", "completed", "created_at"]),
    )
    .from(t.draftRounds)
    .where(eq(t.draftRounds.game_id, game.id))
    .orderBy(asc(t.draftRounds.completed), desc(t.draftRounds.round_index))
    .limit(1)) as unknown as DraftRoundRow[];

  const round = rounds[0];

  if (!round) {
    return null;
  }

  const boardPlayerIds = round.board_player_ids ?? [];
  const [players, clubPlayers] = await Promise.all([
    boardPlayerIds.length > 0
      ? db.select(pick(t.players, DRAFT_PLAYER_COLUMNS)).from(t.players).where(inArray(t.players.id, boardPlayerIds))
      : [],
    clubs.length > 0
      ? db
          .select({ club_id: t.clubPlayers.club_id })
          .from(t.clubPlayers)
          .where(inArray(t.clubPlayers.club_id, clubs.map((club) => club.id)))
      : [],
  ]);

  const playersById = new Map((players as unknown as DraftPlayerRow[]).map((player) => [player.id, player]));
  const boardPlayers = boardPlayerIds
    .map((playerId) => playersById.get(playerId))
    .filter((player): player is DraftPlayerRow => Boolean(player));
  const squadCounts: Record<string, number> = {};

  for (const clubPlayer of clubPlayers) {
    squadCounts[clubPlayer.club_id] = (squadCounts[clubPlayer.club_id] ?? 0) + 1;
  }

  const picks = normalizeDraftPicks(round.picks);
  const currentPickIndex = picks.length;

  return {
    id: round.id,
    game_id: round.game_id,
    round_index: round.round_index,
    board_player_ids: boardPlayerIds,
    pick_order_club_ids: round.pick_order_club_ids ?? [],
    picks,
    completed: round.completed,
    created_at: round.created_at,
    board_players: boardPlayers,
    current_pick_index: currentPickIndex,
    current_club_id: round.pick_order_club_ids?.[currentPickIndex] ?? null,
    squad_counts: squadCounts,
  };
}

function normalizeDraftPicks(value: unknown): DraftPickSnapshot[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((pick, index) => {
    if (!pick || typeof pick !== "object") {
      return [];
    }

    const draftPick = pick as Record<string, unknown>;
    const clubId = typeof draftPick.clubId === "string" ? draftPick.clubId : undefined;
    const playerId = typeof draftPick.playerId === "string" ? draftPick.playerId : undefined;

    if (!clubId || !playerId) {
      return [];
    }

    return [
      {
        pickIndex: Number(draftPick.pickIndex ?? index),
        clubId,
        playerId,
        pickedAt: typeof draftPick.pickedAt === "string" ? draftPick.pickedAt : undefined,
      },
    ];
  });
}
