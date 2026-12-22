import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Database, Queryable } from "@/db/client";
import { appendGameEvent, withGameTx } from "@/db/game-tx";
import { jsonbContains } from "@/db/query-helpers";
import {
  clubPendingEffects,
  clubPlayers,
  clubs,
  fixtures,
  gameMembers,
  games,
  players,
  seasonParticipants,
  seasonStandings,
  transactions,
} from "@/db/schema";
import {
  calculateManagerStageScore,
  calculateManagerStandingScore,
  getManagerScoreBand,
  getScoutingCapacity,
  getTrainingCapacity,
} from "@/lib/game/rules";
import { cleanupGameHistory } from "./cleanup-history";
import { ensureContinentalTournament, hasContinentalQualifiers, isContinentalTournamentComplete } from "./continental-server";
import { areDeadlineAuctionsComplete } from "./deadline-server";
import { getNlzTalentCountPerOffseason } from "./endgame-facilities";
import { checkAnnounceFinalSeason } from "./game-length";
import { autoSimulateCpuOnlyFixtures, ensureSeasonSchedule } from "./match-server";
import { shouldPromoteOffseasonEffectsOnPhaseAdvance } from "./offseason-pending-effects";
import { expireCurrentOffseasonEffects, transitionPendingEffectsToOffseason } from "./pending-effects-server";
import { getNextLobbyPhase, getSettingsForNextPhase, isFinalSeason, shouldAdvanceSeason } from "./phases";
import { incrementPlayerTenureForGame } from "./player-tenure";
import { isPrestigeEnabled } from "./prestige";
import {
  maybeTriggerFinalSeason,
  processContinentalPrestigeAtCupEnd,
  processLastPlaceManagerAtSeasonEnd,
  processPrestigeAtSeasonEnd,
  snapshotSeasonStartSquadStars,
} from "./prestige-server";
import { isSuperclub2 } from "./ruleset";
import { getRules2OffseasonBlockers, processRules2SeasonEnd, signOpenStarContracts, startRules2Offseason } from "./rules2-server";
import { getSeasonMode } from "./season";
import { calculateSeasonFinance } from "./season-finance";
import { isSponsoringEnabled } from "./sponsoring";
import { onSponsorOffseasonBudgetCheck, processSponsorContractsAtSeasonEnd } from "./sponsoring-server";
import { syncClubSquadCache } from "./squad-cache";
import { loadClubStaffEffects } from "./staff-effects";
import { expireOpenTransferOffers } from "./transfers-server";
import type { LobbyGame, LobbyPhase } from "./types";
import { buildYouthPlayerSeed } from "./youth-generator";

/**
 * Phase changes and everything that happens at season end: final standings,
 * prestige, sponsors, finances, the European cup draw and the next season's
 * schedule. The whole phase change runs in one locked transaction: it either
 * happens completely or not at all, and a second click cannot advance twice.
 */

type Settings = LobbyGame["settings"];
type ClubStatusKey = "established" | "mid_table" | "newly_promoted" | "title_contender";

async function loadGame(db: Queryable, gameId: string) {
  const [game] = await db
    .select({ id: games.id, phase: games.phase, host_clerk_user_id: games.host_clerk_user_id, settings: games.settings })
    .from(games)
    .where(eq(games.id, gameId));
  return game ? { ...game, phase: game.phase as LobbyPhase, settings: game.settings as Settings } : undefined;
}

export async function areSeasonFixturesComplete(db: Queryable, gameId: string, seasonNumber: number) {
  const rows = await db
    .select({ status: fixtures.status })
    .from(fixtures)
    .where(and(eq(fixtures.game_id, gameId), eq(fixtures.season_number, seasonNumber)));
  return rows.length > 0 && rows.every((row) => row.status === "completed");
}

/** Human managers ranked by season score (manager duels), then squad stars, then name. */
export async function getManagerScoreRows(db: Queryable, gameId: string, seasonNumber: number) {
  const [[gameRow], standings, squadRows] = await Promise.all([
    db.select({ settings: games.settings }).from(games).where(eq(games.id, gameId)),
    db
      .select({
        match_points: seasonStandings.match_points,
        manager_match_points: seasonStandings.manager_match_points,
        kind: seasonParticipants.kind,
        club_id: seasonParticipants.club_id,
        display_name: seasonParticipants.display_name,
      })
      .from(seasonStandings)
      .innerJoin(seasonParticipants, eq(seasonParticipants.id, seasonStandings.participant_id))
      .where(and(eq(seasonStandings.game_id, gameId), eq(seasonStandings.season_number, seasonNumber))),
    db
      .select({ club_id: clubPlayers.club_id, current_stars: clubPlayers.current_stars })
      .from(clubPlayers)
      .innerJoin(clubs, eq(clubs.id, clubPlayers.club_id))
      .where(eq(clubs.game_id, gameId)),
  ]);

  const starsByClub = new Map<string, number>();
  for (const row of squadRows) {
    starsByClub.set(row.club_id, (starsByClub.get(row.club_id) ?? 0) + Number(row.current_stars ?? 0));
  }

  return standings
    .filter((standing) => standing.kind === "human" && standing.club_id)
    .map((standing) => {
      const clubId = standing.club_id as string;
      const squadStars = starsByClub.get(clubId) ?? 0;
      const matchPoints = Number(standing.manager_match_points ?? standing.match_points ?? 0);
      // Two legs bring twice the points; the club status is measured on one round.
      const legs = getSeasonMode(gameRow?.settings as Settings) === "double_round_robin" ? 2 : 1;
      const stageScore = calculateManagerStageScore(squadStars, matchPoints / legs);
      const band = getManagerScoreBand(stageScore);
      return {
        attractiveness_stars: band.attractivenessStars,
        club_id: clubId,
        club_name: standing.display_name,
        match_points: matchPoints,
        season_score: calculateManagerStandingScore(matchPoints),
        squad_stars: squadStars,
        stage_score: stageScore,
        status: band.status,
      };
    })
    .sort((a, b) => b.season_score - a.season_score || b.squad_stars - a.squad_stars || a.club_name.localeCompare(b.club_name))
    .map((row, index) => ({ ...row, rank: index + 1 }));
}

/** Freezes status and attractiveness for the off-season (poaching, display). */
async function finalizeSeasonEnd(db: Queryable, gameId: string, seasonNumber: number) {
  for (const row of await getManagerScoreRows(db, gameId, seasonNumber)) {
    await db
      .update(clubs)
      .set({ attractiveness_stars: row.attractiveness_stars, points: row.stage_score, season_rank: row.rank, status: row.status })
      .where(and(eq(clubs.id, row.club_id), eq(clubs.game_id, gameId)));
  }
}

/** Stadium income, placement reward, staff bonus minus wages; booked once per club and season. */
async function bookSeasonFinance(db: Queryable, gameId: string, seasonNumber: number, sponsoringEnabled: boolean) {
  const rows = await getManagerScoreRows(db, gameId, seasonNumber);

  for (const row of rows) {
    const [existing] = await db
      .select({ id: transactions.id })
      .from(transactions)
      .where(
        and(
          eq(transactions.game_id, gameId),
          eq(transactions.club_id, row.club_id),
          eq(transactions.reason, "season_finance"),
          jsonbContains(transactions.metadata, { season_number: seasonNumber }),
        ),
      )
      .limit(1);
    if (existing) continue;

    const [[club], staffEffects, sponsorIncomeEffects] = await Promise.all([
      db
        .select({
          stadium_level: clubs.stadium_level,
          status_override: clubs.status_override,
          status_override_until_season: clubs.status_override_until_season,
          stadium_level_cap: clubs.stadium_level_cap,
          stadium_level_cap_until_season: clubs.stadium_level_cap_until_season,
        })
        .from(clubs)
        .where(and(eq(clubs.id, row.club_id), eq(clubs.game_id, gameId))),
      loadClubStaffEffects(db, row.club_id),
      sponsoringEnabled
        ? db
            .select({ payload: clubPendingEffects.payload })
            .from(clubPendingEffects)
            .where(
              and(
                eq(clubPendingEffects.club_id, row.club_id),
                eq(clubPendingEffects.season_number, seasonNumber),
                eq(clubPendingEffects.effect_type, "sponsor_stadium_income_multiplier"),
                isNull(clubPendingEffects.consumed_at),
              ),
            )
        : Promise.resolve([]),
    ]);
    if (!club) {
      throw new Error("Club not found while booking season finance");
    }

    const sum = (type: string, key: string) =>
      staffEffects.filter((effect) => effect.type === type).reduce((total, effect) => total + Number(effect[key] ?? 0), 0);
    const staffAttrBonus = sum("attractiveness_bonus", "stars");

    // Game changers: status override (Fanmarsch / Pressekonferenz) and stadium cap (Sicherheitsluecke).
    const statusOverrideActive =
      club.status_override && (club.status_override_until_season == null || club.status_override_until_season >= seasonNumber);
    const stadiumCapActive =
      club.stadium_level_cap != null && (club.stadium_level_cap_until_season == null || club.stadium_level_cap_until_season >= seasonNumber);
    const baseStatus = ((statusOverrideActive ? club.status_override : row.status) ?? row.status) as ClubStatusKey;
    const stadiumLevel = stadiumCapActive
      ? Math.min(Number(club.stadium_level ?? 1), Number(club.stadium_level_cap ?? 1))
      : Number(club.stadium_level ?? 1);

    const incomeFactor = sponsorIncomeEffects.reduce((max, effect) => Math.max(max, Number((effect.payload as { factor?: number } | null)?.factor ?? 1)), 1);
    const { net, placementReward, stadiumIncome, staffIncomeBonus, wages } = calculateSeasonFinance({
      managerCount: rows.length,
      rank: row.rank,
      sponsorIncomeFactor: incomeFactor,
      squadStars: row.squad_stars,
      staffEffects,
      stadiumLevel,
      status: baseStatus,
    });
    const attractivenessStars = Math.min(6, row.attractiveness_stars + staffAttrBonus);

    // Final off-season snapshot; the captain boost for next season follows the placement.
    await db
      .update(clubs)
      .set({
        attractiveness_stars: attractivenessStars,
        money: sql`${clubs.money} + ${net}`,
        points: row.season_score,
        season_rank: row.rank,
        status: row.status,
        captain_boost_rank: row.rank,
      })
      .where(and(eq(clubs.id, row.club_id), eq(clubs.game_id, gameId)));
    await db.insert(transactions).values({
      amount: Math.max(0, net),
      club_id: row.club_id,
      game_id: gameId,
      reason: "season_finance",
      metadata: {
        attractiveness_stars: attractivenessStars,
        net,
        placement_reward: placementReward,
        season_match_points: row.match_points,
        season_number: seasonNumber,
        season_rank: row.rank,
        season_score: row.season_score,
        squad_stars: row.squad_stars,
        stage_score: row.stage_score,
        staff_income_bonus: staffIncomeBonus,
        stadium_income: stadiumIncome,
        status: row.status,
        wages,
      },
    });
  }

  const clubIds = rows.map((row) => row.club_id);
  if (clubIds.length > 0) {
    await db.update(clubPlayers).set({ injured: false }).where(inArray(clubPlayers.club_id, clubIds));
  }
}

async function insertNlzTalentForClub(db: Queryable, clubId: string) {
  const seed = buildYouthPlayerSeed();
  const [player] = await db
    .insert(players)
    .values(seed as typeof players.$inferInsert)
    .returning({ id: players.id });
  await db.insert(clubPlayers).values({
    club_id: clubId,
    current_stars: seed.base_stars,
    current_zone: "bench",
    player_id: player.id,
    stars_at_acquisition: seed.base_stars,
  });
  await syncClubSquadCache(db, clubId);
}

/** Off-season start: scouting/training capacities, season counters reset, youth talents. */
async function snapshotOffseasonCapacities(db: Queryable, gameId: string, settings: Settings) {
  const gameClubs = await db
    .select({ id: clubs.id, scouting_level: clubs.scouting_level, training_level: clubs.training_level, youth_academy_level: clubs.youth_academy_level })
    .from(clubs)
    .where(eq(clubs.game_id, gameId));

  for (const club of gameClubs) {
    const effects = await loadClubStaffEffects(db, club.id);
    const sum = (type: string, key: string) =>
      effects.filter((effect) => effect.type === type).reduce((total, effect) => total + Number(effect[key] ?? 0), 0);
    await db
      .update(clubs)
      .set({
        offseason_scouting_capacity: getScoutingCapacity(club.scouting_level ?? 1).players + sum("scouting_extra_cards", "cards"),
        offseason_training_capacity: getTrainingCapacity(club.training_level ?? 1).players + sum("training_player_bonus", "players"),
        medical_heals_used_season: 0,
        nlz_archetype_respecs_used_season: 0,
      })
      .where(eq(clubs.id, club.id));

    // Superclub 2.0 offers talents to choose from instead (see startRules2Offseason).
    if (isSuperclub2(settings)) continue;
    for (let index = 0; index < getNlzTalentCountPerOffseason(club.youth_academy_level ?? 0); index += 1) {
      await insertNlzTalentForClub(db, club.id);
    }
  }
}

// ---------------------------------------------------------------------------
// Player actions
// ---------------------------------------------------------------------------

export async function setPhaseDone(db: Database, params: { gameId: string; userId: string; done: boolean }): Promise<boolean> {
  const { gameId, userId, done } = params;

  return withGameTx(db, gameId, async (tx) => {
    const updated = await tx
      .update(gameMembers)
      .set({ phase_done: done, phase_done_at: done ? new Date().toISOString() : null })
      .where(and(eq(gameMembers.game_id, gameId), eq(gameMembers.clerk_user_id, userId)))
      .returning({ id: gameMembers.id });
    if (updated.length === 0) return false;
    await appendGameEvent(tx, { gameId, type: "MEMBER_READY_CHANGED", actorClerkUserId: userId, payload: { clerkUserId: userId, phaseDone: done } });
    return true;
  });
}

export type AdvancePhaseResult =
  | { ok: true; previousPhase: LobbyPhase; nextPhase: LobbyPhase }
  | { ok: false; view?: "deadline" | "matchday" | "continental" | "office" };

/** Host: moves the game to the next phase once every manager is done. */
export async function advancePhase(db: Database, params: { gameId: string; userId: string }): Promise<AdvancePhaseResult> {
  const { gameId, userId } = params;

  const result = await withGameTx(db, gameId, async (tx): Promise<AdvancePhaseResult> => {
    const game = await loadGame(tx, gameId);
    if (!game || game.host_clerk_user_id !== userId) return { ok: false };

    const members = await tx.select({ phase_done: gameMembers.phase_done }).from(gameMembers).where(eq(gameMembers.game_id, gameId));
    if (members.length === 0 || members.some((member) => !member.phase_done)) return { ok: false };

    const seasonNumber = Number(game.settings?.seasonNumber ?? 1);
    if (game.phase === "deadline_day" && !(await areDeadlineAuctionsComplete(tx, gameId, seasonNumber))) {
      return { ok: false, view: "deadline" };
    }
    if ((game.phase === "season" || game.phase === "match") && !(await areSeasonFixturesComplete(tx, gameId, seasonNumber))) {
      return { ok: false, view: "matchday" };
    }

    const superclub2 = isSuperclub2(game.settings);
    if (superclub2 && game.phase === "off_season" && (await getRules2OffseasonBlockers(tx, gameId, seasonNumber)).length > 0) {
      return { ok: false, view: "office" };
    }

    let nextPhase = getNextLobbyPhase(game.phase, game.settings);
    if (game.phase === "season_end" && nextPhase === "champions_league" && !(await hasContinentalQualifiers(tx, gameId, seasonNumber, game.settings))) {
      nextPhase = isFinalSeason(game.settings) ? "completed" : "off_season";
    }
    if (game.phase === "champions_league" && (nextPhase === "off_season" || nextPhase === "completed")) {
      if (!(await isContinentalTournamentComplete(tx, gameId, seasonNumber))) {
        return { ok: false, view: "continental" };
      }
    }
    let nextSettings = getSettingsForNextPhase(game.settings, game.phase, nextPhase);
    const entersSeason = nextPhase === "season" || nextPhase === "prematch";

    if (entersSeason) {
      if (superclub2) {
        await signOpenStarContracts(tx, gameId, Number(nextSettings.seasonNumber ?? 1));
      }
      await ensureSeasonSchedule(tx, gameId, nextSettings);
    }

    if ((game.phase === "season" || game.phase === "match") && nextPhase === "season_end") {
      if (isSponsoringEnabled(game.settings)) {
        await processSponsorContractsAtSeasonEnd(tx, gameId, seasonNumber);
      }
      await finalizeSeasonEnd(tx, gameId, seasonNumber);
      await processLastPlaceManagerAtSeasonEnd(tx, gameId, seasonNumber, { everySeason: superclub2 });
      if (superclub2) {
        await processRules2SeasonEnd(tx, gameId, seasonNumber, game.settings);
      }
      if (isPrestigeEnabled(game.settings)) {
        await processPrestigeAtSeasonEnd(tx, gameId, seasonNumber, game.settings);
      }
    }

    if (
      game.phase === "season_end" &&
      (nextPhase === "off_season" || nextPhase === "champions_league" || nextPhase === "offseason_finance" || nextPhase === "completed")
    ) {
      await bookSeasonFinance(tx, gameId, seasonNumber, isSponsoringEnabled(game.settings));
      if (isPrestigeEnabled(game.settings)) {
        nextSettings = await maybeTriggerFinalSeason(tx, gameId, nextSettings, seasonNumber);
      }
    }

    if (game.phase === "champions_league" && (nextPhase === "off_season" || nextPhase === "completed") && isPrestigeEnabled(game.settings)) {
      await processContinentalPrestigeAtCupEnd(tx, gameId, seasonNumber, game.settings);
      nextSettings = await maybeTriggerFinalSeason(tx, gameId, nextSettings, seasonNumber);
    }

    if (entersSeason && isPrestigeEnabled(nextSettings)) {
      await snapshotSeasonStartSquadStars(tx, gameId, Number(nextSettings.seasonNumber ?? 1));
    }
    if (shouldAdvanceSeason(game.phase, nextPhase)) {
      await incrementPlayerTenureForGame(tx, gameId);
    }
    if (nextPhase === "champions_league") {
      await ensureContinentalTournament(tx, gameId, seasonNumber, game.settings);
    }
    if (entersSeason || nextPhase === "match") {
      await expireOpenTransferOffers(tx, gameId, seasonNumber);
    }
    if (shouldPromoteOffseasonEffectsOnPhaseAdvance(game.phase, nextPhase)) {
      await transitionPendingEffectsToOffseason(tx, gameId);
      await snapshotOffseasonCapacities(tx, gameId, nextSettings);
      if (isSuperclub2(nextSettings)) {
        await startRules2Offseason(tx, gameId, Number(nextSettings.seasonNumber ?? 1));
      }
    }
    if (game.phase === "off_season" && nextPhase !== "off_season") {
      if (isSponsoringEnabled(game.settings)) {
        await onSponsorOffseasonBudgetCheck(tx, gameId, seasonNumber);
      }
      await expireCurrentOffseasonEffects(tx, gameId);
    }

    await tx
      .update(games)
      .set({
        current_turn_club_id: null,
        phase: nextPhase,
        settings: nextSettings,
        last_saved_at: new Date().toISOString(),
        last_saved_by_clerk_user_id: userId,
        save_status: nextPhase === "completed" ? "completed" : "active",
        save_version: sql`${games.save_version} + 1`,
      })
      .where(eq(games.id, gameId));
    await tx.update(gameMembers).set({ phase_done: false, phase_done_at: null }).where(eq(gameMembers.game_id, gameId));

    if (entersSeason) {
      await autoSimulateCpuOnlyFixtures(tx, { gameId, settings: nextSettings, userId, seasonNumber: Number(nextSettings?.seasonNumber ?? 1) });
    }
    await appendGameEvent(tx, {
      gameId,
      type: "PHASE_CHANGED",
      actorClerkUserId: userId,
      payload: { currentTurnClubId: null, phase: nextPhase, previousPhase: game.phase },
    });
    return { ok: true, previousPhase: game.phase, nextPhase };
  });

  if (result.ok) {
    // Prune live/UI history so long sessions stay responsive; best effort, after the commit.
    await cleanupGameHistory(db, gameId);
  }
  return result;
}

/** Host: switches the optional rule modules. */
export async function updateGameSettings(
  db: Database,
  params: { gameId: string; userId: string; continentalCupEnabled: boolean; sponsoringEnabled: boolean; archetypesEnabled: boolean },
): Promise<boolean> {
  const { gameId, userId } = params;

  return withGameTx(db, gameId, async (tx) => {
    const game = await loadGame(tx, gameId);
    if (!game || game.host_clerk_user_id !== userId) return false;

    const flags = {
      continental_cup_enabled: params.continentalCupEnabled,
      sponsoring_enabled: params.sponsoringEnabled,
      archetypes_enabled: params.archetypesEnabled,
    };
    await tx
      .update(games)
      .set({
        last_saved_at: new Date().toISOString(),
        last_saved_by_clerk_user_id: userId,
        save_status: "active",
        settings: { ...(game.settings ?? {}), ...flags },
      })
      .where(eq(games.id, gameId));
    await appendGameEvent(tx, { gameId, type: "SAVE_UPDATED", actorClerkUserId: userId, payload: { settings: flags } });
    return true;
  });
}

/** Host, before kickoff: changes how long the game will run. */
export async function updateGameLength(
  db: Database,
  params: { gameId: string; userId: string; prestigeTarget: number; seasonCap: number | undefined },
): Promise<boolean> {
  const { gameId, userId, prestigeTarget, seasonCap } = params;

  return withGameTx(db, gameId, async (tx) => {
    const game = await loadGame(tx, gameId);
    if (!game || game.host_clerk_user_id !== userId || game.phase !== "lobby") return false;

    const settings = { ...(game.settings ?? {}), prestige_target: prestigeTarget };
    delete settings.season_cap;
    if (seasonCap) settings.season_cap = seasonCap;
    await tx.update(games).set({ settings }).where(eq(games.id, gameId));
    // Without details in the payload every client loads the new settings.
    await appendGameEvent(tx, { gameId, type: "SAVE_UPDATED", actorClerkUserId: userId, payload: {} });
    return true;
  });
}

/** Host: makes the next season that has not kicked off yet the last one. Returns its number. */
export async function announceFinalSeason(db: Database, params: { gameId: string; userId: string }): Promise<number | null> {
  const { gameId, userId } = params;

  return withGameTx(db, gameId, async (tx) => {
    const game = await loadGame(tx, gameId);
    if (!game || game.host_clerk_user_id !== userId) return null;
    const check = checkAnnounceFinalSeason(game.phase, game.settings);
    if (!check.ok) return null;

    await tx
      .update(games)
      .set({
        last_saved_at: new Date().toISOString(),
        last_saved_by_clerk_user_id: userId,
        settings: { ...(game.settings ?? {}), final_season_number: check.season },
      })
      .where(eq(games.id, gameId));
    await appendGameEvent(tx, { gameId, type: "SAVE_UPDATED", actorClerkUserId: userId, payload: {} });
    return check.season;
  });
}

/** Host: deletes the game with everything in it. */
export async function deleteGame(db: Database, params: { gameId: string; userId: string }): Promise<boolean> {
  const deleted = await db
    .delete(games)
    .where(and(eq(games.id, params.gameId), eq(games.host_clerk_user_id, params.userId)))
    .returning({ id: games.id });
  return deleted.length > 0;
}
