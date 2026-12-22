import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { Database, Queryable } from "@/db/client";
import { adjustClubMoney, withGameTx } from "@/db/game-tx";
import {
  clubPendingEffects,
  clubPlayers,
  clubs,
  clubSponsorContracts,
  games,
  matchNews,
  players,
  seasonParticipants,
  seasonStandings,
  transactions,
} from "@/db/schema";
import { resolveEffectiveClubStatus } from "@/lib/lobby/club-status";
import type { LobbyGame } from "@/lib/lobby/types";
import type { ClubStatus } from "@/lib/game/types";
import { ownedSkillMax } from "@/lib/lobby/owned-skill-max";
import { applyStatusTierUp } from "@/lib/game/rules";
import { getSponsorDealById } from "@/lib/lobby/sponsor-deals";
import {
  applyMatchResultToProgress,
  applySeasonEndToProgress,
  buildSponsorContractSnapshot,
  canSignSponsorDeal,
  countPlayerGrowthYears,
  createInitialProgress,
  getActiveSponsorContract,
  isObjectiveFailed,
  isObjectiveMetAtSeasonEnd,
  isSponsoringEnabled,
  normalizeSponsorProgress,
  rewardNeedsPlayerPick,
  type SponsorContractRow,
  type SponsorProgress,
  type TrainingGrowthEvent,
} from "@/lib/lobby/sponsoring";


function toContracts(rows: unknown[]): SponsorContractRow[] {
  return (rows as SponsorContractRow[]).map((row) => ({ ...row, progress: normalizeSponsorProgress(row.progress) }));
}

export async function loadClubSponsorContracts(db: Queryable, clubId: string): Promise<SponsorContractRow[]> {
  const rows = await db
    .select()
    .from(clubSponsorContracts)
    .where(eq(clubSponsorContracts.club_id, clubId))
    .orderBy(asc(clubSponsorContracts.created_at));
  return toContracts(rows);
}

export async function loadGameSponsorContracts(db: Queryable, gameId: string): Promise<SponsorContractRow[]> {
  const rows = await db
    .select()
    .from(clubSponsorContracts)
    .where(eq(clubSponsorContracts.game_id, gameId))
    .orderBy(asc(clubSponsorContracts.created_at), asc(clubSponsorContracts.id));
  return toContracts(rows);
}

async function updateContractProgress(
  db: Queryable,
  contractId: string,
  progress: SponsorProgress,
  patch: Partial<Pick<SponsorContractRow, "seasons_elapsed">> = {},
) {
  await db.update(clubSponsorContracts).set({ progress, ...patch }).where(eq(clubSponsorContracts.id, contractId));
}

async function resolveContract(
  db: Queryable,
  contract: SponsorContractRow,
  status: "completed" | "failed" | "awaiting_reward_pick",
  seasonNumber: number,
) {
  await db
    .update(clubSponsorContracts)
    .set({ status, resolved_season: seasonNumber, resolved_at: new Date().toISOString() })
    .where(eq(clubSponsorContracts.id, contract.id));
}

async function loadClubFields(db: Queryable, clubId: string) {
  const [club] = await db
    .select({ money: clubs.money, stadium_level: clubs.stadium_level, status: clubs.status })
    .from(clubs)
    .where(eq(clubs.id, clubId));
  return club;
}

export async function notifySponsorFixtureComplete(
  db: Queryable,
  params: {
    seasonNumber: number;
    homeClubId: string | null;
    awayClubId: string | null;
    homeKind: "cpu" | "human";
    awayKind: "cpu" | "human";
    homeMatchPoints: number;
    awayMatchPoints: number;
    homeThirdPoints: number;
    awayThirdPoints: number;
  },
) {
  const homeWin = params.homeMatchPoints > params.awayMatchPoints;
  const awayWin = params.awayMatchPoints > params.homeMatchPoints;
  const draw = params.homeMatchPoints === params.awayMatchPoints;

  if (params.homeClubId && params.homeKind === "human") {
    await onSponsorMatchComplete(db, {
      clubId: params.homeClubId,
      seasonNumber: params.seasonNumber,
      isWin: homeWin,
      isLoss: awayWin,
      isDraw: draw,
      thirdsWon: Math.floor(params.homeThirdPoints),
      isHumanOpponent: params.awayKind === "human",
    });
  }
  if (params.awayClubId && params.awayKind === "human") {
    await onSponsorMatchComplete(db, {
      clubId: params.awayClubId,
      seasonNumber: params.seasonNumber,
      isWin: awayWin,
      isLoss: homeWin,
      isDraw: draw,
      thirdsWon: Math.floor(params.awayThirdPoints),
      isHumanOpponent: params.homeKind === "human",
    });
  }
}

export async function onSponsorMatchComplete(
  db: Queryable,
  params: {
    clubId: string;
    seasonNumber: number;
    isWin: boolean;
    isLoss: boolean;
    isDraw: boolean;
    thirdsWon: number;
    isHumanOpponent: boolean;
  },
) {
  const contracts = await loadClubSponsorContracts(db, params.clubId);
  const active = getActiveSponsorContract(contracts);
  if (!active || active.status !== "active") return;

  const snapshot = buildSponsorContractSnapshot(active);
  const progress = applyMatchResultToProgress(snapshot.progress, {
    isWin: params.isWin,
    isLoss: params.isLoss,
    isDraw: params.isDraw,
    thirdsWon: params.thirdsWon,
    isHumanOpponent: params.isHumanOpponent,
  });

  if (isObjectiveFailed({ ...snapshot, progress })) {
    await resolveContract(db, active, "failed", params.seasonNumber);
    return;
  }

  await updateContractProgress(db, active.id, progress);
}

export async function onSponsorNewSigning(
  db: Queryable,
  clubId: string,
  seasonNumber: number,
  marketValue: number,
) {
  const contracts = await loadClubSponsorContracts(db, clubId);
  const active = getActiveSponsorContract(contracts);
  if (!active || active.status !== "active") return;

  const snapshot = buildSponsorContractSnapshot(active);
  const progress = { ...snapshot.progress, new_signings: (snapshot.progress.new_signings ?? 0) + 1 };

  if (snapshot.deal.objective_type === "max_signing_market_value") {
    const maxValue = Number(snapshot.deal.objective_config.max_value ?? 40_000_000);
    if (marketValue > maxValue) progress.signing_over_limit = true;
  }

  if (isObjectiveFailed({ ...snapshot, progress })) {
    await resolveContract(db, active, "failed", seasonNumber);
    return;
  }
  await updateContractProgress(db, active.id, progress);
}

export async function onSponsorPlayerSold(db: Queryable, clubId: string, seasonNumber: number) {
  const contracts = await loadClubSponsorContracts(db, clubId);
  const active = getActiveSponsorContract(contracts);
  if (!active || active.status !== "active") return;
  const snapshot = buildSponsorContractSnapshot(active);
  if (snapshot.deal.objective_type !== "no_player_sold") return;
  await resolveContract(db, active, "failed", seasonNumber);
}

export async function onSponsorStadiumUpgrade(db: Queryable, clubId: string, seasonNumber: number) {
  const contracts = await loadClubSponsorContracts(db, clubId);
  const active = getActiveSponsorContract(contracts);
  if (!active || active.status !== "active") return;
  const snapshot = buildSponsorContractSnapshot(active);
  if (snapshot.deal.objective_type !== "no_stadium_upgrade") return;
  await resolveContract(db, active, "failed", seasonNumber);
}

export async function onSponsorTrainingUsed(db: Queryable, clubId: string, seasonNumber: number) {
  const contracts = await loadClubSponsorContracts(db, clubId);
  const active = getActiveSponsorContract(contracts);
  if (!active || active.status !== "active") return;
  const snapshot = buildSponsorContractSnapshot(active);
  if (snapshot.deal.objective_type !== "training_facility_locked") return;
  await resolveContract(db, active, "failed", seasonNumber);
}

export async function onSponsorOffseasonBudgetCheck(
  db: Queryable,
  gameId: string,
  seasonNumber: number,
) {
  const contracts = await loadGameSponsorContracts(db, gameId);
  for (const contract of contracts) {
    if (contract.status !== "active") continue;
    const snapshot = buildSponsorContractSnapshot(contract);
    if (snapshot.deal.objective_type !== "min_budget_after_offseason") continue;

    const club = await loadClubFields(db, contract.club_id);
    const budget = Number(club?.money ?? 0);
    const min = Number(snapshot.deal.objective_config.min ?? 0);
    const ok = budget >= min;
    const progress = { ...snapshot.progress, offseason_budget: budget, offseason_budget_ok: ok };

    if (!ok) {
      await resolveContract(db, contract, "failed", seasonNumber);
    } else {
      await updateContractProgress(db, contract.id, progress);
    }
  }
}

export async function processSponsorContractsAtSeasonEnd(
  db: Queryable,
  gameId: string,
  seasonNumber: number,
) {
  const contracts = await loadGameSponsorContracts(db, gameId);
  const standings = await db
    .select({
      wins: seasonStandings.wins,
      losses: seasonStandings.losses,
      rank: seasonStandings.rank,
      club_id: seasonParticipants.club_id,
    })
    .from(seasonStandings)
    .leftJoin(seasonParticipants, eq(seasonParticipants.id, seasonStandings.participant_id))
    .where(and(eq(seasonStandings.game_id, gameId), eq(seasonStandings.season_number, seasonNumber)));

  const totalParticipants = standings.length;

  for (const contract of contracts) {
    if (contract.status !== "active") continue;
    const snapshot = buildSponsorContractSnapshot(await withPlayerGrowthProgress(db, contract));
    const standing = standings.find((s) => s.club_id === contract.club_id);
    const club = await loadClubFields(db, contract.club_id);

    const progress = applySeasonEndToProgress(snapshot.progress, {
      wins: standing?.wins ?? snapshot.progress.wins ?? 0,
      losses: standing?.losses ?? snapshot.progress.losses ?? 0,
      rank: standing?.rank ?? totalParticipants,
      totalParticipants,
      endBudget: Number(club?.money ?? 0),
      stadiumLevel: Number(club?.stadium_level ?? 1),
    });

    const updatedSnapshot = { ...snapshot, progress };
    if (isObjectiveFailed(updatedSnapshot)) {
      await resolveContract(db, contract, "failed", seasonNumber);
      continue;
    }

    const seasonsElapsed = contract.seasons_elapsed + 1;
    const isFinalSeason = seasonsElapsed >= snapshot.deal.duration_seasons;

    if (isFinalSeason) {
      if (isObjectiveMetAtSeasonEnd(updatedSnapshot)) {
        const needsPick = rewardNeedsPlayerPick(snapshot.deal.reward_type);
        await updateContractProgress(db, contract.id, progress, { seasons_elapsed: seasonsElapsed });
        if (needsPick) {
          await resolveContract(db, contract, "awaiting_reward_pick", seasonNumber);
        } else {
          await applySponsorReward(db, contract, seasonNumber);
          await resolveContract(db, contract, "completed", seasonNumber);
        }
      } else {
        await resolveContract(db, contract, "failed", seasonNumber);
      }
    } else {
      await updateContractProgress(db, contract.id, {
        ...createInitialProgress(),
        consecutive_win_balance_seasons: progress.consecutive_win_balance_seasons,
        consecutive_first_place_seasons: progress.consecutive_first_place_seasons,
        seasons_without_win_count: progress.seasons_without_win_count,
        seasons_without_win_failed: progress.seasons_without_win_failed,
        player_growth_streak: progress.player_growth_streak,
        player_sold: progress.player_sold,
        stadium_upgraded: progress.stadium_upgraded,
        signing_over_limit: progress.signing_over_limit,
        human_loss: progress.human_loss,
        training_used: progress.training_used,
        offseason_budget_ok: progress.offseason_budget_ok,
      }, { seasons_elapsed: seasonsElapsed });
    }
  }
}

/**
 * Player growth counts per year, not per training: one player with enough new
 * stars is enough, weaker trainings of the same summer do no harm. The training
 * log is the source, so trainings before signing in the same summer count too.
 */
export async function withPlayerGrowthProgress(db: Queryable, contract: SponsorContractRow): Promise<SponsorContractRow> {
  const deal = getSponsorDealById(contract.deal_id);
  if (deal?.objective_type !== "consecutive_player_growth") return contract;
  const rows = await db
    .select({ metadata: transactions.metadata })
    .from(transactions)
    .where(and(eq(transactions.club_id, contract.club_id), eq(transactions.reason, "training")));
  const years = countPlayerGrowthYears(
    rows.map((row) => row.metadata as TrainingGrowthEvent),
    { fromSeason: contract.signed_season, toSeason: contract.ends_season, minStars: Number(deal.objective_config.min_stars ?? 2) },
  );
  return { ...contract, progress: { ...contract.progress, player_growth_streak: years } };
}

/** Call after the training was logged. */
export async function onSponsorPlayerGrowth(db: Queryable, clubId: string) {
  const active = getActiveSponsorContract(await loadClubSponsorContracts(db, clubId));
  if (active?.status !== "active") return;
  const updated = await withPlayerGrowthProgress(db, active);
  if (updated !== active) await updateContractProgress(db, active.id, updated.progress);
}

export async function applySponsorReward(
  db: Queryable,
  contract: SponsorContractRow,
  seasonNumber: number,
  pickedPlayerIds?: string[],
) {
  const deal = getSponsorDealById(contract.deal_id);
  if (!deal) return;

  const cfg = deal.reward_config;
  const clubId = contract.club_id;
  const gameId = contract.game_id;

  const payMoney = async (amount: number, reason: string) => {
    if (amount <= 0) return;
    await adjustClubMoney(db, {
      gameId,
      clubId,
      delta: amount,
      reason,
      metadata: { season_number: seasonNumber, sponsor_deal_id: deal.id },
    });
  };

  switch (deal.reward_type) {
    case "money":
      await payMoney(Number(cfg.amount ?? 0), "sponsor_reward");
      break;
    case "money_and_scouting":
      await payMoney(Number(cfg.amount ?? 0), "sponsor_reward");
      await db.insert(clubPendingEffects).values({
        club_id: clubId,
        season_number: seasonNumber + 1,
        effect_type: "free_scouting_draw",
        payload: { count: Number(cfg.scouting_draws ?? 1) },
        scope: "current_offseason",
      });
      break;
    case "money_and_player_star":
      await payMoney(Number(cfg.amount ?? 0), "sponsor_reward");
      if (pickedPlayerIds?.[0]) {
        await boostPlayerStars(db, pickedPlayerIds[0], Number(cfg.stars ?? 1));
      }
      break;
    case "extra_training_unit":
      await db.insert(clubPendingEffects).values({
        club_id: clubId,
        season_number: seasonNumber + 1,
        effect_type: "training_capacity_delta",
        payload: { delta: Number(cfg.count ?? 1) },
        scope: "current_offseason",
      });
      break;
    case "status_boost": {
      const club = await loadClubFields(db, clubId);
      const newStatus = applyStatusTierUp((club?.status ?? "newly_promoted") as ClubStatus, Number(cfg.delta ?? 1));
      await db.update(clubs).set({
        status_override: newStatus,
        status_override_until_season: seasonNumber + Number(cfg.seasons ?? 1),
      }).where(eq(clubs.id, clubId));
      break;
    }
    case "stadium_rebuild": {
      const statusDelta = Number(cfg.status_delta ?? 1);
      const club = await loadClubFields(db, clubId);
      await db.update(clubs).set({
        stadium_level: Number(cfg.stadium_level ?? 2),
        status_override: applyStatusTierUp((club?.status ?? "newly_promoted") as ClubStatus, statusDelta),
        status_override_until_season: seasonNumber + Number(cfg.status_seasons ?? 1),
      }).where(eq(clubs.id, clubId));
      break;
    }
    case "extra_scouting_draws":
      await db.insert(clubPendingEffects).values({
        club_id: clubId,
        season_number: seasonNumber + 1,
        effect_type: "free_scouting_draw",
        payload: { count: Number(cfg.count ?? 2) },
        scope: cfg.scope === "next_offseason" ? "next_offseason" : "current_offseason",
      });
      break;
    case "free_staff":
      await db.insert(clubPendingEffects).values([
        { club_id: clubId, season_number: seasonNumber + 1, effect_type: "free_staff_offer", payload: { free_offer: true }, scope: "current_offseason" },
        { club_id: clubId, season_number: seasonNumber + 1, effect_type: "free_staff_signing", payload: { free_signing: true }, scope: "current_offseason" },
      ]);
      break;
    case "defense_bonus":
      await db.insert(clubPendingEffects).values({
        club_id: clubId,
        season_number: seasonNumber + 1,
        effect_type: "sponsor_defense_bonus",
        payload: { delta: Number(cfg.delta ?? 1), seasons: Number(cfg.seasons ?? 1) },
        scope: "this_season",
      });
      break;
    case "stadium_income_multiplier":
      await db.insert(clubPendingEffects).values({
        club_id: clubId,
        season_number: seasonNumber + 1,
        effect_type: "sponsor_stadium_income_multiplier",
        payload: { factor: Number(cfg.factor ?? 2), seasons: Number(cfg.seasons ?? 1) },
        scope: "this_season",
      });
      break;
    case "player_potential_boost":
      for (const playerId of pickedPlayerIds ?? []) {
        await boostPlayerPotential(db, playerId, Number(cfg.stars ?? 1));
      }
      break;
    case "player_max_level":
      if (pickedPlayerIds?.[0]) {
        await boostPlayerPotential(db, pickedPlayerIds[0], Number(cfg.potential_stars ?? 1));
        await maxPlayerToSkillMax(db, pickedPlayerIds[0]);
      }
      if (pickedPlayerIds?.[1]) {
        await maxPlayerToSkillMax(db, pickedPlayerIds[1]);
      }
      break;
    default:
      break;
  }
}

async function loadOwnedPlayer(db: Queryable, clubPlayerId: string) {
  const [row] = await db
    .select({
      current_stars: clubPlayers.current_stars,
      player_id: clubPlayers.player_id,
      base_stars: players.base_stars,
      potential_stars: players.potential_stars,
      skill_max: ownedSkillMax,
    })
    .from(clubPlayers)
    .innerJoin(players, eq(players.id, clubPlayers.player_id))
    .where(eq(clubPlayers.id, clubPlayerId));
  return row;
}

async function setOwnedPlayerStars(db: Queryable, clubPlayerId: string, nextStars: number) {
  await db.update(clubPlayers).set({ current_stars: nextStars }).where(eq(clubPlayers.id, clubPlayerId));
}

async function boostPlayerStars(db: Queryable, clubPlayerId: string, stars: number) {
  const row = await loadOwnedPlayer(db, clubPlayerId);
  if (!row) return;
  await setOwnedPlayerStars(db, clubPlayerId, Number(row.current_stars ?? 0) + stars);
}

async function boostPlayerPotential(db: Queryable, clubPlayerId: string, stars: number) {
  const row = await loadOwnedPlayer(db, clubPlayerId);
  if (!row) return;
  const newMax = Number(row.skill_max ?? 0) + stars;
  await db
    .update(clubPlayers)
    .set({ skill_max_bonus: sql`${clubPlayers.skill_max_bonus} + ${stars}` })
    .where(eq(clubPlayers.id, clubPlayerId));
  await setOwnedPlayerStars(db, clubPlayerId, Math.min(Number(row.current_stars ?? 0) + stars, newMax));
}

async function maxPlayerToSkillMax(db: Queryable, clubPlayerId: string) {
  const row = await loadOwnedPlayer(db, clubPlayerId);
  if (!row) return;
  const max = Number(row.skill_max ?? 0);
  await setOwnedPlayerStars(db, clubPlayerId, max);
}

export async function signSponsorContract(
  db: Queryable,
  params: {
    gameId: string;
    clubId: string;
    dealId: string;
    prestigeTier: ClubStatus;
    seasonNumber: number;
  },
) {
  const deal = getSponsorDealById(params.dealId);
  if (!deal) throw new Error("Deal not found");
  const endsSeason = params.seasonNumber + deal.duration_seasons - 1;
  await db.insert(clubSponsorContracts).values({
    game_id: params.gameId,
    club_id: params.clubId,
    deal_id: params.dealId,
    prestige_tier: params.prestigeTier,
    status: "active",
    signed_season: params.seasonNumber,
    ends_season: endsSeason,
    seasons_elapsed: 0,
    progress: createInitialProgress(),
  });
}

export async function hasActiveTrainingLock(db: Queryable, clubId: string): Promise<boolean> {
  const contracts = await loadClubSponsorContracts(db, clubId);
  const active = getActiveSponsorContract(contracts);
  if (!active || active.status !== "active") return false;
  return active.deal_id === "future_stars_foundation";
}

// ---------------------------------------------------------------------------
// Player actions (each runs locked on the game)
// ---------------------------------------------------------------------------

export type SponsorActionResult = { ok: true } | { ok: false; error?: string };

async function loadSponsorContext(tx: Queryable, gameId: string, userId: string) {
  const [[game], [ownClub]] = await Promise.all([
    tx.select({ phase: games.phase, settings: games.settings }).from(games).where(eq(games.id, gameId)),
    tx
      .select({
        id: clubs.id,
        status: clubs.status,
        status_override: clubs.status_override,
        status_override_until_season: clubs.status_override_until_season,
      })
      .from(clubs)
      .where(and(eq(clubs.game_id, gameId), eq(clubs.clerk_user_id, userId))),
  ]);
  if (!game) throw new Error("Spiel nicht gefunden.");
  if (!ownClub) throw new Error("Du bist in diesem Spielstand keinem Club zugeordnet.");
  return { game: game as { phase: LobbyGame["phase"]; settings: LobbyGame["settings"] }, ownClub };
}

async function touchSave(tx: Queryable, gameId: string, userId: string) {
  await tx
    .update(games)
    .set({ last_saved_at: new Date().toISOString(), last_saved_by_clerk_user_id: userId })
    .where(eq(games.id, gameId));
}

export async function signSponsorDeal(
  db: Database,
  params: { gameId: string; userId: string; dealId: string },
): Promise<SponsorActionResult> {
  const { gameId, userId, dealId } = params;
  return withGameTx(db, gameId, async (tx): Promise<SponsorActionResult> => {
    const { game, ownClub } = await loadSponsorContext(tx, gameId, userId);
    if (!isSponsoringEnabled(game.settings)) {
      return { ok: false, error: "Sponsoring ist in dieser Lobby ausgeschaltet" };
    }
    const seasonNumber = Number(game.settings?.seasonNumber ?? 1);
    const contracts = await loadClubSponsorContracts(tx, ownClub.id);
    const clubStatus = resolveEffectiveClubStatus(ownClub as Parameters<typeof resolveEffectiveClubStatus>[0], seasonNumber);
    const check = canSignSponsorDeal({ phase: game.phase, contracts, dealId, clubStatus });
    if (!check.ok) {
      return { ok: false, error: check.reason };
    }

    await signSponsorContract(tx, {
      gameId,
      clubId: ownClub.id,
      dealId: check.deal.id,
      prestigeTier: check.deal.prestige_tier,
      seasonNumber,
    });
    await tx.insert(matchNews).values({
      game_id: gameId,
      club_id: ownClub.id,
      category: "good_news",
      headline: `Sponsoring: ${check.deal.display_name}`,
      detail: check.deal.task_description,
    });
    await touchSave(tx, gameId, userId);
    return { ok: true };
  });
}

export async function pickSponsorRewardPlayers(
  db: Database,
  params: { gameId: string; userId: string; contractId: string; clubPlayerIds: string[] },
): Promise<SponsorActionResult> {
  const { gameId, userId, contractId, clubPlayerIds } = params;
  return withGameTx(db, gameId, async (tx): Promise<SponsorActionResult> => {
    const { game, ownClub } = await loadSponsorContext(tx, gameId, userId);
    if (!isSponsoringEnabled(game.settings)) {
      return { ok: false, error: "Sponsoring ist in dieser Lobby ausgeschaltet" };
    }

    const [contractRow] = await tx
      .select()
      .from(clubSponsorContracts)
      .where(
        and(
          eq(clubSponsorContracts.id, contractId),
          eq(clubSponsorContracts.club_id, ownClub.id),
          eq(clubSponsorContracts.status, "awaiting_reward_pick"),
        ),
      );
    if (!contractRow) {
      return { ok: false };
    }
    const [contract] = toContracts([contractRow]);

    // Only the club's own players can receive the reward.
    const playerIds = [...new Set(clubPlayerIds)];
    if (playerIds.length > 0) {
      const owned = await tx
        .select({ id: clubPlayers.id })
        .from(clubPlayers)
        .where(and(inArray(clubPlayers.id, playerIds), eq(clubPlayers.club_id, ownClub.id)));
      if (owned.length !== playerIds.length) {
        return { ok: false, error: "Nur eigene Spieler können belohnt werden" };
      }
    }

    const snapshot = buildSponsorContractSnapshot(contract);
    const pickCount = Number(snapshot.deal.reward_config.pick_count ?? 1);
    if (playerIds.length < pickCount && snapshot.deal.reward_type !== "player_max_level") {
      return { ok: false, error: "Spielerauswahl unvollständig" };
    }

    await applySponsorReward(tx, contract, Number(game.settings?.seasonNumber ?? 1), playerIds);
    await tx
      .update(clubSponsorContracts)
      .set({ status: "completed", reward_payload: { club_player_ids: playerIds } })
      .where(eq(clubSponsorContracts.id, contractId));
    await touchSave(tx, gameId, userId);
    return { ok: true };
  });
}
