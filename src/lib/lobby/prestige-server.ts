import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Queryable } from "@/db/client";
import { ownedSkillMax } from "@/lib/lobby/owned-skill-max";
import {
  clubPlayers,
  clubs,
  clubSponsorContracts,
  continentalParticipants,
  continentalTournaments,
  players,
  prestigeAwards,
  seasonParticipants,
  seasonStandings,
  transactions,
} from "@/db/schema";
import type { ClubStatus } from "@/lib/game/types";
import { calculateManagerStandingScore } from "@/lib/game/rules";
import {
  addSponsorPrestigeToState,
  addTrainingStarsToState,
  checkTraditionsverein,
  FACILITY_LABELS,
  getFacilitiesAtMax,
  getPhilosophyById,
  getPrestigeTarget,
  getStrongestElevenPlayerIds,
  incrementQualifiedTransferSales,
  syncTalentschmiedeState,
  isNlzPlayerAtMax,
  isPhilosophyFulfilled,
  isPrestigeEnabled,
  isQualifiedTransferProfit,
  normalizePrestigeState,
  normalizePrestigeTotalFromAwards,
  PRESTIGE_CATEGORY,
  PRESTIGE_POINTS,
  shouldTriggerFinalSeason,
  sponsorPointsForTier,
  sumTrainingStarsForSeason,
  sumPrestigeAwardPoints,
  updateConsecutiveLeagueTitles,
  updateConsecutiveLastManagerSeasons,
  updateFacilitiesAtMaxState,
  applyPrestigeDeductionFloor,
  type FacilityKey,
  type PhilosophyId,
  type PrestigeState,
} from "@/lib/lobby/prestige";
import type { ClubPlayerSnapshot, LobbyGame } from "@/lib/lobby/types";
import { isNlzOriginPlayer } from "@/lib/lobby/youth-generator";

type PrestigeClubRow = Awaited<ReturnType<typeof loadHumanPrestigeClubs>>[number];

type ManagerScoreRow = {
  club_id: string;
  rank: number;
};

async function loadHumanPrestigeClubs(db: Queryable, gameId: string) {
  return db
    .select({
      id: clubs.id,
      game_id: clubs.game_id,
      clerk_user_id: clubs.clerk_user_id,
      club_name: clubs.club_name,
      season_rank: clubs.season_rank,
      prestige_points: clubs.prestige_points,
      continental_wins: clubs.continental_wins,
      philosophy_id: clubs.philosophy_id,
      philosophy_fulfilled: clubs.philosophy_fulfilled,
      prestige_state: clubs.prestige_state,
      training_level: clubs.training_level,
      scouting_level: clubs.scouting_level,
      stadium_level: clubs.stadium_level,
      medical_center_level: clubs.medical_center_level,
      analytics_hub_level: clubs.analytics_hub_level,
      youth_academy_level: clubs.youth_academy_level,
      construction_yard_built: clubs.construction_yard_built,
      squad_stars: clubs.squad_stars,
    })
    .from(clubs)
    .where(eq(clubs.game_id, gameId));
}

async function loadExistingAwardRefs(db: Queryable, clubId: string, category: string): Promise<Set<string>> {
  const rows = await db
    .select({ ref: prestigeAwards.ref })
    .from(prestigeAwards)
    .where(and(eq(prestigeAwards.club_id, clubId), eq(prestigeAwards.category, category)));
  return new Set(rows.map((row) => row.ref));
}

/**
 * Records a prestige award once per (club, category, ref) and adjusts the club's
 * points atomically. Returns the points applied (0 if the award already existed).
 */
async function recordPrestigeAward(params: {
  db: Queryable;
  gameId: string;
  clubId: string;
  seasonNumber: number;
  category: string;
  ref: string;
  points: number;
  metadata?: Record<string, unknown>;
  existingRefs?: Set<string>;
}): Promise<number> {
  const { db, gameId, clubId, seasonNumber, category, ref, points, metadata = {} } = params;
  if (points === 0 || params.existingRefs?.has(ref)) {
    return 0;
  }

  const inserted = await db
    .insert(prestigeAwards)
    .values({ game_id: gameId, club_id: clubId, season_number: seasonNumber, category, ref, points, metadata })
    .onConflictDoNothing({ target: [prestigeAwards.club_id, prestigeAwards.category, prestigeAwards.ref] })
    .returning({ id: prestigeAwards.id });
  params.existingRefs?.add(ref);
  if (inserted.length === 0) {
    return 0;
  }

  const [club] = await db.select({ prestige_points: clubs.prestige_points }).from(clubs).where(eq(clubs.id, clubId));
  const current = Number(club?.prestige_points ?? 0);
  const next = points > 0 ? current + points : applyPrestigeDeductionFloor(current, points);
  await db.update(clubs).set({ prestige_points: next }).where(eq(clubs.id, clubId));
  return points;
}

type AwardParams = Omit<Parameters<typeof recordPrestigeAward>[0], never>;

async function awardPrestigePoints(params: AwardParams): Promise<number> {
  return params.points > 0 ? recordPrestigeAward(params) : 0;
}

async function deductPrestigePoints(params: AwardParams): Promise<number> {
  return params.points < 0 ? recordPrestigeAward(params) : 0;
}

export async function processLastPlaceManagerAtSeasonEnd(
  db: Queryable,
  gameId: string,
  seasonNumber: number,
) {
  const managerRows = await loadManagerScoreRows(db, gameId, seasonNumber);
  if (managerRows.length < 2) {
    return;
  }

  const lastRank = managerRows.length;
  for (const club of await loadHumanPrestigeClubs(db, gameId)) {
    const wasLast = managerRows.find((row) => row.club_id === club.id)?.rank === lastRank;
    let state = updateConsecutiveLastManagerSeasons(normalizePrestigeState(club.prestige_state), wasLast);

    if (wasLast) {
      const consecutive = state.consecutive_last_manager_seasons ?? 0;
      if (consecutive === 1) {
        state = { ...state, last_place_bonus_season: seasonNumber + 1 };
      } else if (consecutive >= 2) {
        state = { ...state, last_place_bonus_season: null };
      }
    }

    await updateClubPrestigeState(db, club.id, state);
  }
}

async function updateClubPrestigeState(db: Queryable, clubId: string, state: PrestigeState, extra?: { philosophy_fulfilled?: boolean }) {
  await db
    .update(clubs)
    .set({ prestige_state: state as unknown as Record<string, unknown>, ...(extra ?? {}) })
    .where(eq(clubs.id, clubId));
}

async function loadSeasonStandings(db: Queryable, gameId: string, seasonNumber: number) {
  const rows = await db
    .select({ participant_id: seasonStandings.participant_id, rank: seasonStandings.rank, club_id: seasonParticipants.club_id, kind: seasonParticipants.kind })
    .from(seasonStandings)
    .innerJoin(seasonParticipants, eq(seasonParticipants.id, seasonStandings.participant_id))
    .where(and(eq(seasonStandings.game_id, gameId), eq(seasonStandings.season_number, seasonNumber)));
  return rows.map((row) => ({ participant_id: row.participant_id, rank: row.rank, participant: { club_id: row.club_id, kind: row.kind } }));
}

async function loadManagerScoreRows(db: Queryable, gameId: string, seasonNumber: number): Promise<ManagerScoreRow[]> {
  const humans = await db
    .select({
      club_id: seasonParticipants.club_id,
      match_points: seasonStandings.match_points,
      manager_match_points: seasonStandings.manager_match_points,
    })
    .from(seasonParticipants)
    .leftJoin(
      seasonStandings,
      and(
        eq(seasonStandings.participant_id, seasonParticipants.id),
        eq(seasonStandings.game_id, gameId),
        eq(seasonStandings.season_number, seasonNumber),
      ),
    )
    .where(and(eq(seasonParticipants.game_id, gameId), eq(seasonParticipants.season_number, seasonNumber), eq(seasonParticipants.kind, "human")));
  const clubIds = humans.flatMap((row) => (row.club_id ? [row.club_id] : []));
  if (clubIds.length === 0) {
    return [];
  }

  const squadRows = await db
    .select({ club_id: clubPlayers.club_id, current_stars: clubPlayers.current_stars })
    .from(clubPlayers)
    .where(inArray(clubPlayers.club_id, clubIds));
  const squadStars = new Map<string, number>();
  for (const row of squadRows) {
    squadStars.set(row.club_id, (squadStars.get(row.club_id) ?? 0) + Number(row.current_stars ?? 0));
  }

  const rows = humans
    .filter((row) => row.club_id)
    .map((row) => ({
      club_id: row.club_id as string,
      season_score: calculateManagerStandingScore(Number(row.manager_match_points ?? row.match_points ?? 0)),
      squad_stars: squadStars.get(row.club_id as string) ?? 0,
    }));
  rows.sort((left, right) => right.season_score - left.season_score || right.squad_stars - left.squad_stars);
  return rows.map((row, index) => ({ club_id: row.club_id, rank: index + 1 }));
}

async function loadClubSquad(db: Queryable, clubId: string): Promise<ClubPlayerSnapshot[]> {
  const rows = await db
    .select({
      id: clubPlayers.id,
      club_id: clubPlayers.club_id,
      player_id: clubPlayers.player_id,
      current_stars: clubPlayers.current_stars,
      seasons_at_club: clubPlayers.seasons_at_club,
      current_zone: clubPlayers.current_zone,
      injured: clubPlayers.injured,
      lineup_slot: clubPlayers.lineup_slot,
      custom_name: clubPlayers.custom_name,
      display_name: players.display_name,
      position: players.position,
      metadata: players.metadata,
      skill_max: ownedSkillMax,
      potential_stars: players.potential_stars,
      base_stars: players.base_stars,
      region: players.region,
    })
    .from(clubPlayers)
    .innerJoin(players, eq(players.id, clubPlayers.player_id))
    .where(eq(clubPlayers.club_id, clubId));

  return rows.map((row) => ({
    id: row.id,
    club_id: row.club_id,
    player_id: row.player_id,
    current_stars: Number(row.current_stars),
    seasons_at_club: Number(row.seasons_at_club ?? 1),
    current_zone: row.current_zone,
    injured: row.injured,
    lineup_slot: row.lineup_slot,
    custom_name: row.custom_name ?? null,
    player: {
      id: row.player_id,
      display_name: row.display_name ?? "Spieler",
      position: row.position ?? "MID",
      metadata: (row.metadata as Record<string, unknown> | null) ?? null,
      skill_max: row.skill_max != null ? Number(row.skill_max) : null,
      potential_stars: Number(row.potential_stars ?? 0),
      base_stars: Number(row.base_stars ?? 0),
      region: row.region ?? null,
    },
  })) as ClubPlayerSnapshot[];
}

async function loadTrainingTransactions(db: Queryable, gameId: string, clubId: string) {
  return db
    .select({ metadata: transactions.metadata })
    .from(transactions)
    .where(and(eq(transactions.game_id, gameId), eq(transactions.club_id, clubId), eq(transactions.reason, "training")));
}

async function loadFulfilledSponsorContracts(db: Queryable, gameId: string, seasonNumber: number) {
  return db
    .select({ club_id: clubSponsorContracts.club_id, prestige_tier: clubSponsorContracts.prestige_tier })
    .from(clubSponsorContracts)
    .where(
      and(
        eq(clubSponsorContracts.game_id, gameId),
        eq(clubSponsorContracts.resolved_season, seasonNumber),
        inArray(clubSponsorContracts.status, ["completed", "awaiting_reward_pick"]),
      ),
    );
}

export async function snapshotSeasonStartSquadStars(db: Queryable, gameId: string, seasonNumber: number) {
  for (const club of await loadHumanPrestigeClubs(db, gameId)) {
    const state = normalizePrestigeState(club.prestige_state);
    await updateClubPrestigeState(db, club.id, {
      ...state,
      season_start_squad_stars: { ...(state.season_start_squad_stars ?? {}), [String(seasonNumber)]: Number(club.squad_stars ?? 0) },
    });
  }
}

export async function recordQualifiedTransferSale(
  db: Queryable,
  clubId: string,
  salePrice: number,
  purchasePrice: number | null | undefined,
  playerMetadata: Record<string, unknown> | null | undefined,
) {
  if (isNlzOriginPlayer(playerMetadata) || !isQualifiedTransferProfit(salePrice, purchasePrice)) {
    return;
  }

  const [club] = await db.select({ prestige_state: clubs.prestige_state }).from(clubs).where(eq(clubs.id, clubId));
  if (!club) {
    throw new Error("Club nicht gefunden.");
  }
  const state = incrementQualifiedTransferSales(normalizePrestigeState(club.prestige_state));
  await db.update(clubs).set({ prestige_state: state }).where(eq(clubs.id, clubId));
}

async function evaluatePhilosophyFulfillment(params: {
  db: Queryable;
  gameId: string;
  club: PrestigeClubRow;
  state: PrestigeState;
  seasonNumber: number;
  wonLeague: boolean;
  wasUnderdog: boolean;
  traditionsvereinMet: boolean;
}) {
  const { db, gameId, club, state, seasonNumber, wonLeague, wasUnderdog, traditionsvereinMet } = params;
  if (!club.philosophy_id || club.philosophy_fulfilled) {
    return;
  }

  const philosophyId = club.philosophy_id as PhilosophyId;
  const fulfilled = isPhilosophyFulfilled(philosophyId, state, {
    wonLeagueThisSeason: wonLeague,
    wasUnderdogAtSeasonStart: wasUnderdog,
    traditionsvereinMet,
  });

  if (!fulfilled) {
    return;
  }

  const philosophy = getPhilosophyById(philosophyId);
  const points = philosophy?.reward ?? 0;
  const existingRefs = await loadExistingAwardRefs(db, club.id, PRESTIGE_CATEGORY.philosophy);
  const awarded = await awardPrestigePoints({
    db,
    gameId,
    clubId: club.id,
    seasonNumber,
    category: PRESTIGE_CATEGORY.philosophy,
    ref: philosophyId,
    points,
    metadata: { philosophy_id: philosophyId },
    existingRefs,
  });

  if (awarded > 0) {
    await updateClubPrestigeState(db, club.id, state, { philosophy_fulfilled: true });
  }
}

export async function processPrestigeAtSeasonEnd(
  db: Queryable,
  gameId: string,
  seasonNumber: number,
  settings: LobbyGame["settings"],
) {
  if (!isPrestigeEnabled(settings)) {
    return;
  }

  const clubs = await loadHumanPrestigeClubs(db, gameId);
  const standings = await loadSeasonStandings(db, gameId, seasonNumber);
  const managerRows = await loadManagerScoreRows(db, gameId, seasonNumber);
  const sponsorContracts = await loadFulfilledSponsorContracts(db, gameId, seasonNumber);

  const leagueWinnerClubId = standings.find((row) => row.rank === 1 && row.participant?.kind === "human")?.participant?.club_id ?? null;
  const humanSeasonStarts = new Map<string, number>();
  for (const club of clubs) {
    const state = normalizePrestigeState(club.prestige_state);
    humanSeasonStarts.set(club.id, state.season_start_squad_stars?.[String(seasonNumber)] ?? Number(club.squad_stars ?? 0));
  }
  const minSeasonStartSquad = Math.min(...Array.from(humanSeasonStarts.values()));

  for (const club of clubs) {
    let state = normalizePrestigeState(club.prestige_state);
    const standing = standings.find((row) => row.participant?.club_id === club.id);
    const managerRow = managerRows.find((row) => row.club_id === club.id);
    const wonLeague = leagueWinnerClubId === club.id;
    const wasUnderdog = wonLeague && humanSeasonStarts.get(club.id) === minSeasonStartSquad;

    if (standing?.rank === 1) {
      const refs = await loadExistingAwardRefs(db, club.id, PRESTIGE_CATEGORY.league_champion);
      await awardPrestigePoints({
        db,
        gameId,
        clubId: club.id,
        seasonNumber,
        category: PRESTIGE_CATEGORY.league_champion,
        ref: String(seasonNumber),
        points: PRESTIGE_POINTS.league_champion,
        existingRefs: refs,
      });
    }

    if (standing?.rank === 2) {
      const refs = await loadExistingAwardRefs(db, club.id, PRESTIGE_CATEGORY.league_runner_up);
      await awardPrestigePoints({
        db,
        gameId,
        clubId: club.id,
        seasonNumber,
        category: PRESTIGE_CATEGORY.league_runner_up,
        ref: String(seasonNumber),
        points: PRESTIGE_POINTS.league_runner_up,
        existingRefs: refs,
      });
    }

    if (managerRow?.rank === 1) {
      const refs = await loadExistingAwardRefs(db, club.id, PRESTIGE_CATEGORY.manager_rank_1);
      await awardPrestigePoints({
        db,
        gameId,
        clubId: club.id,
        seasonNumber,
        category: PRESTIGE_CATEGORY.manager_rank_1,
        ref: String(seasonNumber),
        points: PRESTIGE_POINTS.manager_rank_1,
        existingRefs: refs,
      });
    }

    state = updateConsecutiveLeagueTitles(state, wonLeague);
    state = updateFacilitiesAtMaxState(state, club);

    for (const contract of sponsorContracts.filter((entry) => entry.club_id === club.id)) {
      const tier = contract.prestige_tier;
      const points = sponsorPointsForTier(tier as ClubStatus);
      const refs = await loadExistingAwardRefs(db, club.id, PRESTIGE_CATEGORY.sponsor_tier);
      const awarded = await awardPrestigePoints({
        db,
        gameId,
        clubId: club.id,
        seasonNumber,
        category: PRESTIGE_CATEGORY.sponsor_tier,
        ref: `${seasonNumber}:${tier}`,
        points,
        metadata: { prestige_tier: tier },
        existingRefs: refs,
      });
      if (awarded > 0) {
        state = addSponsorPrestigeToState(state, awarded);
      }
    }

    for (const facility of getFacilitiesAtMax(club)) {
      const refs = await loadExistingAwardRefs(db, club.id, PRESTIGE_CATEGORY.facility_max);
      await awardPrestigePoints({
        db,
        gameId,
        clubId: club.id,
        seasonNumber,
        category: PRESTIGE_CATEGORY.facility_max,
        ref: facility,
        points: PRESTIGE_POINTS.facility_max,
        metadata: { facility, label: FACILITY_LABELS[facility as FacilityKey] },
        existingRefs: refs,
      });
    }

    const squad = await loadClubSquad(db, club.id);
    state = syncTalentschmiedeState(state, squad);

    const youthRefs = await loadExistingAwardRefs(db, club.id, PRESTIGE_CATEGORY.youth_max);
    let youthAwardsThisSeason = 0;
    for (const player of squad) {
      if (!isNlzPlayerAtMax(player)) {
        continue;
      }
      if (youthAwardsThisSeason >= 2) {
        break;
      }
      const awarded = await awardPrestigePoints({
        db,
        gameId,
        clubId: club.id,
        seasonNumber,
        category: PRESTIGE_CATEGORY.youth_max,
        ref: player.id,
        points: PRESTIGE_POINTS.youth_max,
        metadata: { club_player_id: player.id },
        existingRefs: youthRefs,
      });
      if (awarded > 0) {
        youthAwardsThisSeason += 1;
      }
    }

    const trainingTransactions = await loadTrainingTransactions(db, gameId, club.id);
    const seasonTrainingStars = sumTrainingStarsForSeason(trainingTransactions, seasonNumber);
    state = addTrainingStarsToState(state, seasonTrainingStars);

    const lineupIds = getStrongestElevenPlayerIds(squad);
    const traditionsvereinMet = checkTraditionsverein(squad, lineupIds);

    await updateClubPrestigeState(db, club.id, state);
    await evaluatePhilosophyFulfillment({
      db,
      gameId,
      club,
      state,
      seasonNumber,
      wonLeague,
      wasUnderdog,
      traditionsvereinMet,
    });
  }

  await applyManagerRankLastPrestigeDeductions(db, gameId, seasonNumber, managerRows);
  await syncPrestigePointsForGameClubs(db, gameId);
}

async function applyManagerRankLastPrestigeDeductions(
  db: Queryable,
  gameId: string,
  seasonNumber: number,
  managerRows: ManagerScoreRow[],
) {
  if (managerRows.length < 2) {
    return;
  }

  const lastRank = managerRows.length;
  const lastClubId = managerRows.find((row) => row.rank === lastRank)?.club_id ?? null;
  if (!lastClubId) {
    return;
  }

  const refs = await loadExistingAwardRefs(db, lastClubId, PRESTIGE_CATEGORY.manager_rank_last);
  await deductPrestigePoints({
    db,
    gameId,
    clubId: lastClubId,
    seasonNumber,
    category: PRESTIGE_CATEGORY.manager_rank_last,
    ref: String(seasonNumber),
    points: PRESTIGE_POINTS.manager_rank_last,
    existingRefs: refs,
  });
}

async function syncPrestigePointsForGameClubs(db: Queryable, gameId: string) {
  for (const club of await loadHumanPrestigeClubs(db, gameId)) {
    const awards = await db.select({ points: prestigeAwards.points }).from(prestigeAwards).where(eq(prestigeAwards.club_id, club.id));
    const total = normalizePrestigeTotalFromAwards(sumPrestigeAwardPoints(awards));
    if (total !== Number(club.prestige_points ?? 0)) {
      await db.update(clubs).set({ prestige_points: total }).where(eq(clubs.id, club.id));
    }
  }
}

export async function processContinentalPrestigeAtCupEnd(
  db: Queryable,
  gameId: string,
  seasonNumber: number,
  settings: LobbyGame["settings"],
) {
  if (!isPrestigeEnabled(settings)) {
    return;
  }

  const [tournament] = await db
    .select({ id: continentalTournaments.id, winner_club_id: continentalTournaments.winner_club_id, status: continentalTournaments.status })
    .from(continentalTournaments)
    .where(and(eq(continentalTournaments.game_id, gameId), eq(continentalTournaments.season_number, seasonNumber)));

  if (!tournament || tournament.status !== "completed") {
    return;
  }

  const participants = await db
    .select({ club_id: continentalParticipants.club_id, eliminated_round: continentalParticipants.eliminated_round })
    .from(continentalParticipants)
    .where(eq(continentalParticipants.tournament_id, tournament.id));

  for (const participant of participants) {
    if (!participant.club_id) {
      continue;
    }

    const isWinner = tournament.winner_club_id === participant.club_id;
    const lostFinal = !isWinner && (participant.eliminated_round === 2 || participant.eliminated_round === 1);

    if (isWinner) {
      const refs = await loadExistingAwardRefs(db, participant.club_id, PRESTIGE_CATEGORY.continental_win);
      const awarded = await awardPrestigePoints({
        db,
        gameId,
        clubId: participant.club_id,
        seasonNumber,
        category: PRESTIGE_CATEGORY.continental_win,
        ref: String(seasonNumber),
        points: PRESTIGE_POINTS.continental_win,
        existingRefs: refs,
      });

      if (awarded > 0) {
        await db
          .update(clubs)
          .set({ continental_wins: sql`${clubs.continental_wins} + 1` })
          .where(eq(clubs.id, participant.club_id));
      }
      continue;
    }

    if (lostFinal) {
      const refs = await loadExistingAwardRefs(db, participant.club_id, PRESTIGE_CATEGORY.continental_finalist);
      await awardPrestigePoints({
        db,
        gameId,
        clubId: participant.club_id,
        seasonNumber,
        category: PRESTIGE_CATEGORY.continental_finalist,
        ref: String(seasonNumber),
        points: PRESTIGE_POINTS.continental_finalist,
        existingRefs: refs,
      });
    }
  }
}

export async function maybeTriggerFinalSeason(
  db: Queryable,
  gameId: string,
  settings: LobbyGame["settings"],
  endingSeasonNumber: number,
): Promise<LobbyGame["settings"]> {
  if (!isPrestigeEnabled(settings) || settings.final_season_number) {
    return settings;
  }

  const target = getPrestigeTarget(settings);
  const clubRows = await db
    .select({ prestige_points: clubs.prestige_points, continental_wins: clubs.continental_wins })
    .from(clubs)
    .where(eq(clubs.game_id, gameId));

  if (!shouldTriggerFinalSeason(clubRows, target)) {
    return settings;
  }

  return {
    ...settings,
    final_season_number: endingSeasonNumber + 1,
  };
}

export async function selectPhilosophyForClub(db: Queryable, gameId: string, clubId: string, philosophyId: PhilosophyId) {
  // Only sets it while still empty, so a double click cannot overwrite a choice.
  const updated = await db
    .update(clubs)
    .set({ philosophy_id: philosophyId })
    .where(and(eq(clubs.id, clubId), eq(clubs.game_id, gameId), isNull(clubs.philosophy_id)))
    .returning({ id: clubs.id });

  if (updated.length === 0) {
    throw new Error("Philosophie wurde bereits gewaehlt.");
  }
}
