import { and, asc, eq, ne } from "drizzle-orm";
import type { Database, Queryable } from "@/db/client";
import { adjustClubMoney, withGameTx } from "@/db/game-tx";
import {
  clubPlayers,
  clubs,
  continentalCpuTeams,
  continentalFixtures,
  continentalParticipants,
  continentalTournaments,
  games,
  matchNews,
  players,
  seasonParticipants,
  seasonStandings,
} from "@/db/schema";
import {
  assignContinentalCpuSlots,
  buildNextRoundFixtures,
  buildSeededRound32Fixtures,
  classifyQualifiedHumans,
  CONTINENTAL_LINEUPS_BY_TIER,
  CONTINENTAL_PRIZE_WINNER,
  buildManagerCupDraw,
  getContinentalFormat,
  getEliminationPrizeHeadline,
  getHumanLeagueRank,
  getManagerCupCpuPowers,
  getManagerCupCpuStrength,
  getManagerCupFirstOpponentStrength,
  getManagerCupReference,
  getNextContinentalRound,
  getPrizeForEliminationRound,
  isContinentalFinalRound,
  MANAGER_CUP_FIRST_ROUND,
  MANAGER_CUP_SIZE,
  shuffleParticipants,
  type ManagerCupSlot,
  isContinentalQualified,
  pickRandomLineupIndex,
  requiredContinentalCpuCount,
  type ContinentalCpuTier,
  type ContinentalRound,
} from "@/lib/lobby/continental-cup";
import { resolveEffectiveClubStatus } from "@/lib/lobby/club-status";
import { calculateLineupPower, type CaptainBoost, type StaffEffectInput } from "@/lib/lobby/lineup-power";
import { areArchetypesEnabled, normalizeApplicablePlayerArchetype } from "@/lib/lobby/archetypes";
import { buildLineupSnapshotFromPlayers, type LineupSnapshotClubPlayerRow } from "@/lib/lobby/lineup-snapshot";
import { getClubPlayerDisplayNameFromRow } from "@/lib/lobby/player-names";
import { getMatchPointsMode, resolveFixture, type FixtureSideInput } from "@/lib/lobby/season";
import {
  buildCpuShootoutTeam,
  buildHumanShootoutTeam,
  getStoredShootout,
  playShootout,
  randomShootoutPicks,
  type ShootoutPicks,
  type StoredShootout,
} from "@/lib/lobby/shootout";
import type { LobbyGame, SeasonStandingSnapshot } from "@/lib/lobby/types";
import { touchGameSave } from "./game-context";
import { loadClubStaffEffects } from "./staff-effects";

/**
 * The continental cup: draw at the start of the cup phase, cup matches and
 * rounds. Every player action runs in one locked transaction, so a match is
 * played and its prizes are paid exactly once.
 */

export type ContinentalParticipantRow = {
  id: string;
  tournament_id: string;
  kind: "human" | "cpu";
  club_id: string | null;
  continental_cpu_team_id: string | null;
  display_name: string;
  bracket_seed: number;
  eliminated_round: number | null;
  cpu_strength_tier: ContinentalCpuTier | null;
};

export type ContinentalFixtureRow = {
  id: string;
  tournament_id: string;
  round: ContinentalRound;
  match_index: number;
  home_participant_id: string;
  away_participant_id: string;
  home_continental_cpu_lineup_id: string | null;
  away_continental_cpu_lineup_id: string | null;
  home_cpu_formation_index: number | null;
  away_cpu_formation_index: number | null;
  home_lineup_locked: boolean;
  away_lineup_locked: boolean;
  home_locked_def: number | null;
  home_locked_mid: number | null;
  home_locked_att: number | null;
  away_locked_def: number | null;
  away_locked_mid: number | null;
  away_locked_att: number | null;
  status: "scheduled" | "completed";
  /** "in_progress": drawn, the shootout waits for the managers' corners. */
  match_state: string;
  partial_result: Record<string, unknown> | null;
  winner_participant_id: string | null;
};

async function loadSeasonStandingsForContinental(db: Queryable, gameId: string, seasonNumber: number): Promise<SeasonStandingSnapshot[]> {
  const rows = await db
    .select({ standing: seasonStandings, participant: seasonParticipants })
    .from(seasonStandings)
    .innerJoin(seasonParticipants, eq(seasonParticipants.id, seasonStandings.participant_id))
    .where(and(eq(seasonStandings.game_id, gameId), eq(seasonStandings.season_number, seasonNumber)))
    .orderBy(asc(seasonStandings.rank));
  return rows.map(({ standing, participant }) => ({ ...standing, participant })) as unknown as SeasonStandingSnapshot[];
}

export async function hasContinentalQualifiers(db: Queryable, gameId: string, seasonNumber: number, settings: LobbyGame["settings"]) {
  if (getContinentalFormat(settings) === "manager_16") return true;
  const clubRows = await db
    .select({ status: clubs.status, status_override: clubs.status_override, status_override_until_season: clubs.status_override_until_season })
    .from(clubs)
    .where(eq(clubs.game_id, gameId));
  return clubRows.some((club) => isContinentalQualified(resolveEffectiveClubStatus(club, seasonNumber)));
}

/** Creates this season's tournament and its first round (once). */
export async function ensureContinentalTournament(
  db: Queryable,
  gameId: string,
  seasonNumber: number,
  settings: LobbyGame["settings"],
): Promise<string | null> {
  const [existing] = await db
    .select({ id: continentalTournaments.id })
    .from(continentalTournaments)
    .where(and(eq(continentalTournaments.game_id, gameId), eq(continentalTournaments.season_number, seasonNumber)));
  if (existing) {
    return existing.id;
  }
  if (getContinentalFormat(settings) === "manager_16") {
    return createManagerCup(db, gameId, seasonNumber);
  }

  const [clubRows, standings] = await Promise.all([
    db
      .select({
        id: clubs.id,
        club_name: clubs.club_name,
        status: clubs.status,
        status_override: clubs.status_override,
        status_override_until_season: clubs.status_override_until_season,
      })
      .from(clubs)
      .where(eq(clubs.game_id, gameId))
      .orderBy(asc(clubs.created_at)),
    loadSeasonStandingsForContinental(db, gameId, seasonNumber),
  ]);
  const qualifiedClubs = clubRows
    .filter((club) => isContinentalQualified(resolveEffectiveClubStatus(club, seasonNumber)))
    .map((club) => ({ club_id: club.id, display_name: club.club_name }));
  if (qualifiedClubs.length === 0) {
    return null;
  }

  const qualifiedHumans = classifyQualifiedHumans(qualifiedClubs, standings);
  const cpuNeeded = requiredContinentalCpuCount(qualifiedHumans.length);
  if (qualifiedHumans.length + cpuNeeded !== 32) {
    throw new Error(`Continental Cup benötigt 32 Teams, aber ${qualifiedHumans.length} Qualifikanten + ${cpuNeeded} CPU ergibt nicht 32.`);
  }

  const cpuPool = await db
    .select({ id: continentalCpuTeams.id, display_name: continentalCpuTeams.display_name })
    .from(continentalCpuTeams)
    .where(eq(continentalCpuTeams.active, true));
  if (cpuPool.length < cpuNeeded) {
    throw new Error(`Zu wenige Continental-CPU-Teams im Katalog (${cpuPool.length}/${cpuNeeded}).`);
  }
  const cpuSlots = assignContinentalCpuSlots(qualifiedHumans, cpuPool);

  const [tournament] = await db
    .insert(continentalTournaments)
    .values({
      game_id: gameId,
      season_number: seasonNumber,
      status: "in_progress",
      bracket_size: 32,
      prize_amount: CONTINENTAL_PRIZE_WINNER,
      current_round: 32,
    })
    .returning({ id: continentalTournaments.id });

  const participants = await db
    .insert(continentalParticipants)
    .values([
      ...qualifiedHumans.map((human) => ({
        tournament_id: tournament.id,
        kind: "human" as const,
        club_id: human.club_id,
        continental_cpu_team_id: null,
        display_name: human.display_name,
        bracket_seed: human.human_league_rank,
        cpu_strength_tier: null,
      })),
      ...cpuSlots.map((cpu, index) => ({
        tournament_id: tournament.id,
        kind: "cpu" as const,
        club_id: null,
        continental_cpu_team_id: cpu.catalog_team_id,
        display_name: cpu.display_name,
        bracket_seed: qualifiedHumans.length + index + 1,
        cpu_strength_tier: cpu.tier,
      })),
    ])
    .returning({
      id: continentalParticipants.id,
      kind: continentalParticipants.kind,
      club_id: continentalParticipants.club_id,
      cpu_strength_tier: continentalParticipants.cpu_strength_tier,
    });

  const humanParticipantIds = new Map<string, string>();
  const cpuParticipants: Array<{ participant_id: string; tier: ContinentalCpuTier }> = [];
  for (const participant of participants) {
    if (participant.kind === "human" && participant.club_id) {
      humanParticipantIds.set(participant.club_id, participant.id);
    }
    if (participant.kind === "cpu" && participant.cpu_strength_tier) {
      cpuParticipants.push({ participant_id: participant.id, tier: participant.cpu_strength_tier as ContinentalCpuTier });
    }
  }

  const byId = new Map(participants.map((participant) => [participant.id, participant]));
  const fixtureRows = buildSeededRound32Fixtures({ humanParticipantIds, cpuParticipants, qualifiedHumans }).map((pair) => {
    const home = byId.get(pair.home_participant_id);
    const away = byId.get(pair.away_participant_id);
    return {
      tournament_id: tournament.id,
      round: pair.round,
      match_index: pair.match_index,
      home_participant_id: pair.home_participant_id,
      away_participant_id: pair.away_participant_id,
      home_continental_cpu_lineup_id: null,
      away_continental_cpu_lineup_id: null,
      home_cpu_formation_index: home?.kind === "cpu" ? pickRandomLineupIndex(3) : null,
      away_cpu_formation_index: away?.kind === "cpu" ? pickRandomLineupIndex(3) : null,
      home_lineup_locked: home?.kind === "cpu",
      away_lineup_locked: away?.kind === "cpu",
    };
  });
  await db.insert(continentalFixtures).values(fixtureRows);
  return tournament.id;
}

/**
 * The 16-team cup. CPU strength is measured against the managers' squads at the
 * draw and stored as locked zone powers, so it stays the same for the whole cup.
 */
async function createManagerCup(db: Queryable, gameId: string, seasonNumber: number): Promise<string | null> {
  const [clubRows, standings] = await Promise.all([
    db.select({ id: clubs.id, club_name: clubs.club_name }).from(clubs).where(eq(clubs.game_id, gameId)).orderBy(asc(clubs.created_at)),
    loadSeasonStandingsForContinental(db, gameId, seasonNumber),
  ]);
  if (clubRows.length === 0) return null;
  const ranked = clubRows
    .map((club) => ({ ...club, league_rank: getHumanLeagueRank(standings, club.id) ?? clubRows.length }))
    .sort((a, b) => a.league_rank - b.league_rank);

  const strengthByClub = new Map<string, number>();
  for (const club of ranked) strengthByClub.set(club.id, await loadManagerCupStrength(db, club.id));
  const reference = getManagerCupReference([...strengthByClub.values()], seasonNumber);

  const draw = buildManagerCupDraw(ranked.map((club) => club.id));
  const slots = draw.flatMap((match) => [match.home, match.away]);
  const cpuPool = shuffleParticipants(
    await db
      .select({ id: continentalCpuTeams.id, display_name: continentalCpuTeams.display_name })
      .from(continentalCpuTeams)
      .where(eq(continentalCpuTeams.active, true)),
  );
  const cpuNeeded = slots.filter((slot) => slot.kind === "cpu").length;
  if (cpuPool.length < cpuNeeded) {
    throw new Error(`Zu wenige Continental-CPU-Teams im Katalog (${cpuPool.length}/${cpuNeeded}).`);
  }

  const [tournament] = await db
    .insert(continentalTournaments)
    .values({
      game_id: gameId,
      season_number: seasonNumber,
      status: "in_progress",
      bracket_size: MANAGER_CUP_SIZE,
      prize_amount: CONTINENTAL_PRIZE_WINNER,
      current_round: MANAGER_CUP_FIRST_ROUND,
    })
    .returning({ id: continentalTournaments.id });

  // Seeds: managers by league rank, then the CPU teams. They also link the inserted rows back to the draw.
  let nextCpuSeed = ranked.length;
  const entries = slots.map((slot) => {
    if (slot.kind === "human") {
      const index = ranked.findIndex((club) => club.id === slot.club_id);
      return { slot, seed: index + 1, club_id: slot.club_id, cpu_id: null, display_name: ranked[index].club_name };
    }
    const team = cpuPool.pop()!;
    nextCpuSeed += 1;
    return { slot, seed: nextCpuSeed, club_id: null, cpu_id: team.id, display_name: team.display_name };
  });
  const inserted = await db
    .insert(continentalParticipants)
    .values(
      entries.map((entry) => ({
        tournament_id: tournament.id,
        kind: entry.slot.kind,
        club_id: entry.club_id,
        continental_cpu_team_id: entry.cpu_id,
        display_name: entry.display_name,
        bracket_seed: entry.seed,
        cpu_strength_tier: entry.slot.kind === "cpu" ? entry.slot.tier : null,
      })),
    )
    .returning({ id: continentalParticipants.id, bracket_seed: continentalParticipants.bracket_seed });
  const idBySeed = new Map(inserted.map((row) => [row.bracket_seed, row.id]));

  const strengthOf = (slot: ManagerCupSlot, opponent: ManagerCupSlot) => {
    if (slot.kind === "human") return null;
    return opponent.kind === "human"
      ? getManagerCupFirstOpponentStrength(slot.tier, reference, strengthByClub.get(opponent.club_id) ?? reference.level)
      : getManagerCupCpuStrength(slot.tier, reference);
  };
  await db.insert(continentalFixtures).values(
    draw.map((match, matchIndex) => ({
      tournament_id: tournament.id,
      round: MANAGER_CUP_FIRST_ROUND,
      match_index: matchIndex,
      home_participant_id: idBySeed.get(entries[matchIndex * 2].seed)!,
      away_participant_id: idBySeed.get(entries[matchIndex * 2 + 1].seed)!,
      ...buildCpuSideColumns("home", match.home.kind === "cpu", strengthOf(match.home, match.away)),
      ...buildCpuSideColumns("away", match.away.kind === "cpu", strengthOf(match.away, match.home)),
    })),
  );
  return tournament.id;
}

/** A manager's zone strength: the current lineup, but never less than the best eleven would bring. */
async function loadManagerCupStrength(db: Queryable, clubId: string) {
  const [{ powers }, squad] = await Promise.all([
    buildHumanSide(db, clubId),
    db.select({ stars: clubPlayers.current_stars }).from(clubPlayers).where(and(eq(clubPlayers.club_id, clubId), eq(clubPlayers.injured, false))),
  ]);
  const bestEleven = squad
    .map((player) => Number(player.stars))
    .sort((a, b) => b - a)
    .slice(0, 11)
    .reduce((sum, stars) => sum + stars, 0);
  return Math.max((powers.ATT + powers.DEF + powers.MID) / 3, bestEleven / 3);
}

/** Formation, lock and (16-team cup only) zone powers for one side of a new fixture. */
function buildCpuSideColumns(side: "home" | "away", isCpu: boolean, strength: number | null) {
  const formationIndex = isCpu ? pickRandomLineupIndex(3) : null;
  const powers = strength !== null && formationIndex !== null ? getManagerCupCpuPowers(strength, formationIndex) : null;
  return side === "home"
    ? {
        home_cpu_formation_index: formationIndex,
        home_lineup_locked: isCpu,
        home_locked_def: powers?.DEF ?? null,
        home_locked_mid: powers?.MID ?? null,
        home_locked_att: powers?.ATT ?? null,
      }
    : {
        away_cpu_formation_index: formationIndex,
        away_lineup_locked: isCpu,
        away_locked_def: powers?.DEF ?? null,
        away_locked_mid: powers?.MID ?? null,
        away_locked_att: powers?.ATT ?? null,
      };
}

export async function getContinentalParticipants(db: Queryable, tournamentId: string): Promise<Map<string, ContinentalParticipantRow>> {
  const rows = await db
    .select({
      id: continentalParticipants.id,
      tournament_id: continentalParticipants.tournament_id,
      kind: continentalParticipants.kind,
      club_id: continentalParticipants.club_id,
      continental_cpu_team_id: continentalParticipants.continental_cpu_team_id,
      display_name: continentalParticipants.display_name,
      bracket_seed: continentalParticipants.bracket_seed,
      eliminated_round: continentalParticipants.eliminated_round,
      cpu_strength_tier: continentalParticipants.cpu_strength_tier,
    })
    .from(continentalParticipants)
    .where(eq(continentalParticipants.tournament_id, tournamentId));
  return new Map(rows.map((row) => [row.id, row as ContinentalParticipantRow]));
}

const FIXTURE_COLUMNS = {
  id: continentalFixtures.id,
  tournament_id: continentalFixtures.tournament_id,
  round: continentalFixtures.round,
  match_index: continentalFixtures.match_index,
  home_participant_id: continentalFixtures.home_participant_id,
  away_participant_id: continentalFixtures.away_participant_id,
  home_continental_cpu_lineup_id: continentalFixtures.home_continental_cpu_lineup_id,
  away_continental_cpu_lineup_id: continentalFixtures.away_continental_cpu_lineup_id,
  home_cpu_formation_index: continentalFixtures.home_cpu_formation_index,
  away_cpu_formation_index: continentalFixtures.away_cpu_formation_index,
  home_lineup_locked: continentalFixtures.home_lineup_locked,
  away_lineup_locked: continentalFixtures.away_lineup_locked,
  home_locked_def: continentalFixtures.home_locked_def,
  home_locked_mid: continentalFixtures.home_locked_mid,
  home_locked_att: continentalFixtures.home_locked_att,
  away_locked_def: continentalFixtures.away_locked_def,
  away_locked_mid: continentalFixtures.away_locked_mid,
  away_locked_att: continentalFixtures.away_locked_att,
  status: continentalFixtures.status,
  match_state: continentalFixtures.match_state,
  partial_result: continentalFixtures.partial_result,
  winner_participant_id: continentalFixtures.winner_participant_id,
};

type StoredPowers = { def: number | null; mid: number | null; att: number | null };

/** The 16-team cup stores CPU powers on the fixture; the 32-team one has fixed powers per tier. */
function getCpuPowersFromParticipant(participant: ContinentalParticipantRow, formationIndex: number | null, stored: StoredPowers) {
  if (stored.def !== null && stored.mid !== null && stored.att !== null) {
    return { ATT: stored.att, DEF: stored.def, MID: stored.mid };
  }
  if (!participant.cpu_strength_tier) {
    throw new Error("Continental CPU participant without strength tier.");
  }
  const lineups = CONTINENTAL_LINEUPS_BY_TIER[participant.cpu_strength_tier];
  const lineup = lineups[formationIndex ?? 0] ?? lineups[0];
  if (!lineup) {
    throw new Error(`Missing continental lineup for tier ${participant.cpu_strength_tier}.`);
  }
  return { ATT: lineup.att, DEF: lineup.def, MID: lineup.mid };
}

/** Current lineup strength of a human club (starters without injured players, staff, captain). */
async function buildHumanSide(db: Queryable, clubId: string) {
  const [squad, staffEffects, [captainRow]] = await Promise.all([
    db
      .select({
        id: clubPlayers.id,
        custom_name: clubPlayers.custom_name,
        current_stars: clubPlayers.current_stars,
        current_zone: clubPlayers.current_zone,
        lineup_slot: clubPlayers.lineup_slot,
        attacker_archetype: players.attacker_archetype,
        chemistry_left: players.chemistry_left,
        chemistry_right: players.chemistry_right,
        defender_archetype: players.defender_archetype,
        display_name: players.display_name,
        position: players.position,
        eligible_positions: players.eligible_positions,
      })
      .from(clubPlayers)
      .innerJoin(players, eq(players.id, clubPlayers.player_id))
      .where(and(eq(clubPlayers.club_id, clubId), ne(clubPlayers.current_zone, "bench"), eq(clubPlayers.injured, false))),
    loadClubStaffEffects(db, clubId),
    db.select({ captain_club_player_id: clubs.captain_club_player_id, captain_boost_rank: clubs.captain_boost_rank }).from(clubs).where(eq(clubs.id, clubId)),
  ]);

  const captain: CaptainBoost | null = captainRow?.captain_club_player_id
    ? { clubPlayerId: captainRow.captain_club_player_id, boost: Math.max(0, Math.trunc(Number(captainRow.captain_boost_rank ?? 0))) }
    : null;
  const lineupInput = squad.map((row) => ({
    id: row.id,
    chemistry_left: row.chemistry_left,
    chemistry_right: row.chemistry_right,
    current_stars: row.current_stars,
    current_zone: row.current_zone,
    lineup_slot: row.lineup_slot,
    position: row.position,
    positions: row.eligible_positions?.length ? row.eligible_positions : row.position ? [row.position] : undefined,
  }));
  const powers = calculateLineupPower(lineupInput, staffEffects as StaffEffectInput[], captain);
  return { squad, powers: { ATT: powers.ATT.total, DEF: powers.DEF.total, MID: powers.MID.total } };
}

async function buildContinentalFixtureSide(
  db: Queryable,
  participant: ContinentalParticipantRow,
  formationIndex: number | null,
  stored: StoredPowers,
): Promise<FixtureSideInput> {
  if (participant.kind === "cpu") {
    return {
      canReceiveEvents: false,
      clubId: null,
      lineup: { ATT: [], DEF: [], GK: [], MID: [] },
      participantId: participant.id,
      powers: getCpuPowersFromParticipant(participant, formationIndex, stored),
      zone_players: [],
    };
  }
  if (!participant.club_id) {
    throw new Error("Human continental participant without club.");
  }

  const { squad, powers } = await buildHumanSide(db, participant.club_id);
  return {
    canReceiveEvents: true,
    clubId: participant.club_id,
    lineup: { ATT: [], DEF: [], GK: [], MID: [] },
    participantId: participant.id,
    powers,
    zone_players: squad
      .filter((row) => ["ATT", "DEF", "GK", "MID"].includes(String(row.current_zone)))
      .map((row) => ({
        attacker_archetype: normalizeApplicablePlayerArchetype(row.attacker_archetype, row.position, row.eligible_positions),
        current_stars: Number(row.current_stars ?? 0),
        current_zone: row.current_zone as "ATT" | "DEF" | "GK" | "MID",
        defender_archetype: normalizeApplicablePlayerArchetype(row.defender_archetype, row.position, row.eligible_positions),
        display_name: getClubPlayerDisplayNameFromRow({ custom_name: row.custom_name ?? null, player: { display_name: row.display_name } }),
        id: row.id,
        lineup_slot: row.lineup_slot,
        position: row.position ?? null,
      })),
  };
}

async function loadLineupSnapshotPlayers(db: Queryable, clubId: string | null): Promise<LineupSnapshotClubPlayerRow[]> {
  if (!clubId) return [];
  const rows = await db
    .select({
      custom_name: clubPlayers.custom_name,
      current_stars: clubPlayers.current_stars,
      current_zone: clubPlayers.current_zone,
      lineup_slot: clubPlayers.lineup_slot,
      attacker_archetype: players.attacker_archetype,
      defender_archetype: players.defender_archetype,
      display_name: players.display_name,
    })
    .from(clubPlayers)
    .innerJoin(players, eq(players.id, clubPlayers.player_id))
    .where(and(eq(clubPlayers.club_id, clubId), ne(clubPlayers.current_zone, "bench")))
    .orderBy(asc(clubPlayers.lineup_slot));
  return rows.map(({ attacker_archetype, defender_archetype, display_name, ...row }) => ({
    ...row,
    player: { attacker_archetype, defender_archetype, display_name },
  })) as LineupSnapshotClubPlayerRow[];
}

async function payContinentalEliminationPrize(
  db: Queryable,
  input: { clubId: string; eliminatedRound: number; gameId: string; seasonNumber: number },
) {
  const prizeAmount = getPrizeForEliminationRound(input.eliminatedRound);
  if (prizeAmount <= 0) return;

  await adjustClubMoney(db, {
    gameId: input.gameId,
    clubId: input.clubId,
    delta: prizeAmount,
    reason: "continental_cup_prize",
    metadata: {
      eliminated_round: input.eliminatedRound,
      milestone: input.eliminatedRound === 4 ? "semifinal" : "finalist",
      season_number: input.seasonNumber,
    },
  });
  const headline = getEliminationPrizeHeadline(input.eliminatedRound);
  if (headline) {
    await db.insert(matchNews).values({
      game_id: input.gameId,
      club_id: input.clubId,
      category: "good_news",
      headline,
      detail: `+${Math.round(prizeAmount / 1_000_000)}M Prämie`,
    });
  }
}

type TournamentRow = { id: string; game_id: string; season_number: number; status: string; current_round: number };

async function loadTournament(db: Queryable, tournamentId: string): Promise<TournamentRow | undefined> {
  const [row] = await db
    .select({
      id: continentalTournaments.id,
      game_id: continentalTournaments.game_id,
      season_number: continentalTournaments.season_number,
      status: continentalTournaments.status,
      current_round: continentalTournaments.current_round,
    })
    .from(continentalTournaments)
    .where(eq(continentalTournaments.id, tournamentId));
  return row;
}

/** Winner's prize, tournament closed; only once (the status flips in the same statement). */
async function finalizeContinentalTournament(
  db: Queryable,
  tournament: TournamentRow,
  winnerParticipantId: string,
  participants: Map<string, ContinentalParticipantRow>,
  userId: string,
) {
  const winnerClubId = participants.get(winnerParticipantId)?.club_id ?? null;
  const closed = await db
    .update(continentalTournaments)
    .set({ status: "completed", winner_club_id: winnerClubId, current_round: 2 })
    .where(and(eq(continentalTournaments.id, tournament.id), ne(continentalTournaments.status, "completed")))
    .returning({ id: continentalTournaments.id });
  if (closed.length === 0) return;

  if (winnerClubId) {
    await adjustClubMoney(db, {
      gameId: tournament.game_id,
      clubId: winnerClubId,
      delta: CONTINENTAL_PRIZE_WINNER,
      reason: "continental_cup_prize",
      metadata: { milestone: "winner", season_number: tournament.season_number },
    });
  }
  await db.insert(matchNews).values({
    game_id: tournament.game_id,
    club_id: winnerClubId,
    category: "good_news",
    headline: "Continental Cup gewonnen!",
    detail: `+${Math.round(CONTINENTAL_PRIZE_WINNER / 1_000_000)}M Prämie`,
  });
  await touchGameSave(db, tournament.game_id, userId);
}

/**
 * Plays one cup match; does nothing if it was already played. After a draw the
 * shootout follows: at once between CPU teams, otherwise when the managers have
 * chosen their corners.
 */
async function resolveContinentalFixtureServer(
  db: Queryable,
  fixture: ContinentalFixtureRow,
  participants: Map<string, ContinentalParticipantRow>,
  game: Pick<LobbyGame, "settings">,
  userId: string,
) {
  const home = participants.get(fixture.home_participant_id);
  const away = participants.get(fixture.away_participant_id);
  if (!home || !away) {
    throw new Error("Continental fixture participants missing.");
  }

  const [homeSide, awaySide] = await Promise.all([
    buildContinentalFixtureSide(db, home, fixture.home_cpu_formation_index, {
      def: fixture.home_locked_def,
      mid: fixture.home_locked_mid,
      att: fixture.home_locked_att,
    }),
    buildContinentalFixtureSide(db, away, fixture.away_cpu_formation_index, {
      def: fixture.away_locked_def,
      mid: fixture.away_locked_mid,
      att: fixture.away_locked_att,
    }),
  ]);
  const resolution = resolveFixture({
    archetypesEnabled: areArchetypesEnabled(game.settings),
    away: awaySide,
    home: homeSide,
    matchPointsMode: getMatchPointsMode(game.settings),
  });
  const [homePlayers, awayPlayers] = await Promise.all([
    loadLineupSnapshotPlayers(db, home.club_id),
    loadLineupSnapshotPlayers(db, away.club_id),
  ]);
  const lineupSnapshot = { away: buildLineupSnapshotFromPlayers(awayPlayers), home: buildLineupSnapshotFromPlayers(homePlayers) };

  const scores = {
    away_score: resolution.away_match_points,
    away_third_points: resolution.away_third_points,
    home_score: resolution.home_match_points,
    home_third_points: resolution.home_third_points,
  };
  const result: Record<string, unknown> = { ...resolution, lineup_snapshot: lineupSnapshot };
  if (scores.home_score !== scores.away_score) {
    const winner = scores.home_score > scores.away_score ? home : away;
    await completeContinentalFixture(db, { fixture, participants, result, scores, userId, winnerParticipantId: winner.id });
    return;
  }

  const toShootoutTeam = (side: FixtureSideInput, kind: "human" | "cpu") =>
    kind === "cpu" ? buildCpuShootoutTeam(side.powers) : buildHumanShootoutTeam(side.zone_players ?? []);
  const shootout: StoredShootout = {
    home: toShootoutTeam(homeSide, home.kind),
    away: toShootoutTeam(awaySide, away.kind),
    picks: {
      home: home.kind === "cpu" ? randomShootoutPicks() : null,
      away: away.kind === "cpu" ? randomShootoutPicks() : null,
    },
  };
  if (await finishShootoutIfReady(db, { fixture, participants, result, scores, shootout, userId })) return;

  await db
    .update(continentalFixtures)
    .set({ ...scores, match_state: "in_progress", partial_result: { ...result, shootout } })
    .where(and(eq(continentalFixtures.id, fixture.id), ne(continentalFixtures.status, "completed")));
  const tournament = await loadTournament(db, fixture.tournament_id);
  if (tournament) await touchGameSave(db, tournament.game_id, userId);
}

type FixtureScores = { away_score: number; away_third_points: number; home_score: number; home_third_points: number };
type FixtureCompletion = {
  fixture: ContinentalFixtureRow;
  participants: Map<string, ContinentalParticipantRow>;
  result: Record<string, unknown>;
  scores: FixtureScores;
  userId: string;
};

/** Plays the shootout once both sides have chosen their corners. */
async function finishShootoutIfReady(db: Queryable, input: FixtureCompletion & { shootout: StoredShootout }): Promise<boolean> {
  const { shootout, ...match } = input;
  const { home, away } = shootout.picks;
  if (!home || !away) return false;
  const played = playShootout({ home: shootout.home, away: shootout.away }, { home, away });
  await completeContinentalFixture(db, {
    ...match,
    result: { ...match.result, shootout: played },
    winnerParticipantId: played.winner === "home" ? match.fixture.home_participant_id : match.fixture.away_participant_id,
  });
  return true;
}

/** Stores the result, knocks out the loser and pays the prizes, exactly once. */
async function completeContinentalFixture(db: Queryable, input: FixtureCompletion & { winnerParticipantId: string }) {
  const { fixture, participants, result, scores, userId, winnerParticipantId } = input;
  const loser = participants.get(winnerParticipantId === fixture.home_participant_id ? fixture.away_participant_id : fixture.home_participant_id);
  if (!loser) {
    throw new Error("Continental fixture participants missing.");
  }

  const claimed = await db
    .update(continentalFixtures)
    .set({
      ...scores,
      completed_at: new Date().toISOString(),
      partial_result: null,
      result,
      status: "completed",
      match_state: "completed",
      winner_participant_id: winnerParticipantId,
    })
    .where(and(eq(continentalFixtures.id, fixture.id), ne(continentalFixtures.status, "completed")))
    .returning({ id: continentalFixtures.id });
  if (claimed.length === 0) return;

  await db.update(continentalParticipants).set({ eliminated_round: fixture.round }).where(eq(continentalParticipants.id, loser.id));

  const tournament = await loadTournament(db, fixture.tournament_id);
  if (!tournament) return;
  if (loser.kind === "human" && loser.club_id) {
    await payContinentalEliminationPrize(db, {
      clubId: loser.club_id,
      eliminatedRound: fixture.round,
      gameId: tournament.game_id,
      seasonNumber: tournament.season_number,
    });
  }
  if (isContinentalFinalRound(fixture.round)) {
    await finalizeContinentalTournament(db, tournament, winnerParticipantId, participants, userId);
    return;
  }
  await touchGameSave(db, tournament.game_id, userId);
}

async function autoSimulateContinentalCpuFixtures(db: Queryable, tournamentId: string, game: Pick<LobbyGame, "settings">, userId: string) {
  const participants = await getContinentalParticipants(db, tournamentId);
  const pending = (await db
    .select(FIXTURE_COLUMNS)
    .from(continentalFixtures)
    .where(and(eq(continentalFixtures.tournament_id, tournamentId), eq(continentalFixtures.status, "scheduled")))
    .orderBy(asc(continentalFixtures.round), asc(continentalFixtures.match_index))) as ContinentalFixtureRow[];

  for (const fixture of pending) {
    const home = participants.get(fixture.home_participant_id);
    const away = participants.get(fixture.away_participant_id);
    if (home?.kind === "cpu" && away?.kind === "cpu") {
      await resolveContinentalFixtureServer(db, fixture, participants, game, userId);
    }
  }
}

// ---------------------------------------------------------------------------
// Player actions (each one locked transaction)
// ---------------------------------------------------------------------------

async function loadCupGame(db: Queryable, gameId: string) {
  const [game] = await db
    .select({ id: games.id, phase: games.phase, host_clerk_user_id: games.host_clerk_user_id, settings: games.settings })
    .from(games)
    .where(eq(games.id, gameId));
  return game ? { ...game, settings: game.settings as LobbyGame["settings"] } : undefined;
}

async function loadFixture(db: Queryable, fixtureId: string) {
  const [fixture] = await db.select(FIXTURE_COLUMNS).from(continentalFixtures).where(eq(continentalFixtures.id, fixtureId));
  return fixture as ContinentalFixtureRow | undefined;
}

async function ownClubId(db: Queryable, gameId: string, userId: string) {
  const [club] = await db.select({ id: clubs.id }).from(clubs).where(and(eq(clubs.game_id, gameId), eq(clubs.clerk_user_id, userId)));
  return club?.id;
}

/** Host: draws the cup now (normally the phase change does it). */
export async function initializeContinentalCup(db: Database, params: { gameId: string; userId: string }): Promise<boolean> {
  return withGameTx(db, params.gameId, async (tx) => {
    const game = await loadCupGame(tx, params.gameId);
    if (!game || game.host_clerk_user_id !== params.userId) return false;
    return (await ensureContinentalTournament(tx, params.gameId, Number(game.settings?.seasonNumber ?? 1), game.settings)) !== null;
  });
}

function getClubSide(fixture: ContinentalFixtureRow, participants: Map<string, ContinentalParticipantRow>, clubId: string) {
  if (participants.get(fixture.home_participant_id)?.club_id === clubId) return "home" as const;
  return participants.get(fixture.away_participant_id)?.club_id === clubId ? ("away" as const) : null;
}

/** Freezes the strength of the player's own lineup for their cup match. */
export async function lockContinentalLineup(db: Database, params: { gameId: string; userId: string; fixtureId: string }): Promise<boolean> {
  const { gameId, userId, fixtureId } = params;
  return withGameTx(db, gameId, async (tx) => {
    const game = await loadCupGame(tx, gameId);
    const clubId = await ownClubId(tx, gameId, userId);
    const fixture = await loadFixture(tx, fixtureId);
    if (!game || game.phase !== "champions_league" || !clubId || !fixture || fixture.status === "completed" || fixture.match_state === "in_progress") return false;
    const tournament = await loadTournament(tx, fixture.tournament_id);
    if (tournament?.game_id !== gameId) return false;

    const side = getClubSide(fixture, await getContinentalParticipants(tx, fixture.tournament_id), clubId);
    if (!side) return false;

    const { powers } = await buildHumanSide(tx, clubId);
    await tx
      .update(continentalFixtures)
      .set(
        side === "home"
          ? { home_lineup_locked: true, home_locked_def: powers.DEF, home_locked_mid: powers.MID, home_locked_att: powers.ATT }
          : { away_lineup_locked: true, away_locked_def: powers.DEF, away_locked_mid: powers.MID, away_locked_att: powers.ATT },
      )
      .where(eq(continentalFixtures.id, fixtureId));
    await touchGameSave(tx, gameId, userId);
    return true;
  });
}

/**
 * Stores a manager's corners for the shootout; they are final and stay secret.
 * The second manager's corners (or the only one's against the CPU) decide the match.
 */
export async function submitContinentalShootout(
  db: Database,
  params: { gameId: string; userId: string; fixtureId: string; picks: ShootoutPicks },
): Promise<boolean> {
  const { gameId, userId, fixtureId, picks } = params;
  return withGameTx(db, gameId, async (tx) => {
    const game = await loadCupGame(tx, gameId);
    const clubId = await ownClubId(tx, gameId, userId);
    const fixture = await loadFixture(tx, fixtureId);
    if (!game || game.phase !== "champions_league" || !clubId || !fixture || fixture.status === "completed" || fixture.match_state !== "in_progress") return false;
    const tournament = await loadTournament(tx, fixture.tournament_id);
    const stored = getStoredShootout(fixture.partial_result);
    if (tournament?.game_id !== gameId || !stored) return false;

    const participants = await getContinentalParticipants(tx, fixture.tournament_id);
    const side = getClubSide(fixture, participants, clubId);
    if (!side || stored.picks[side]) return false;

    const shootout: StoredShootout = { ...stored, picks: { ...stored.picks, [side]: picks } };
    const result = { ...fixture.partial_result };
    delete result.shootout;
    const scores: FixtureScores = {
      away_score: Number(result.away_match_points),
      away_third_points: Number(result.away_third_points),
      home_score: Number(result.home_match_points),
      home_third_points: Number(result.home_third_points),
    };
    if (await finishShootoutIfReady(tx, { fixture, participants, result, scores, shootout, userId })) {
      await autoSimulateContinentalCpuFixtures(tx, fixture.tournament_id, game, userId);
      return true;
    }
    await tx.update(continentalFixtures).set({ partial_result: { ...result, shootout } }).where(eq(continentalFixtures.id, fixtureId));
    await touchGameSave(tx, gameId, userId);
    return true;
  });
}

/**
 * Plays a cup match: either manager of the match may do it, the host also for
 * CPU vs CPU and manager vs manager. Both human lineups must be locked.
 */
export async function resolveContinentalFixtureByUser(
  db: Database,
  params: { gameId: string; userId: string; fixtureId: string },
): Promise<boolean> {
  const { gameId, userId, fixtureId } = params;
  return withGameTx(db, gameId, async (tx) => {
    const game = await loadCupGame(tx, gameId);
    const clubId = await ownClubId(tx, gameId, userId);
    const fixture = await loadFixture(tx, fixtureId);
    if (!game || game.phase !== "champions_league" || !clubId || !fixture || fixture.status === "completed" || fixture.match_state === "in_progress") return false;
    const tournament = await loadTournament(tx, fixture.tournament_id);
    if (tournament?.game_id !== gameId) return false;

    const participants = await getContinentalParticipants(tx, fixture.tournament_id);
    const home = participants.get(fixture.home_participant_id);
    const away = participants.get(fixture.away_participant_id);
    if (!home || !away) return false;
    const homeHuman = home.kind === "human";
    const awayHuman = away.kind === "human";
    const ownSide = home.club_id === clubId || away.club_id === clubId;
    const isHost = game.host_clerk_user_id === userId;
    const canResolve = ownSide || (homeHuman === awayHuman && isHost);
    if (!canResolve) return false;
    if ((homeHuman && !fixture.home_lineup_locked) || (awayHuman && !fixture.away_lineup_locked)) return false;

    await resolveContinentalFixtureServer(tx, fixture, participants, game, userId);
    await autoSimulateContinentalCpuFixtures(tx, fixture.tournament_id, game, userId);
    return true;
  });
}

/** Host: once a round is played, draws the next one (or closes the final). */
export async function advanceContinentalRound(db: Database, params: { gameId: string; userId: string }): Promise<boolean> {
  const { gameId, userId } = params;
  return withGameTx(db, gameId, async (tx) => {
    const game = await loadCupGame(tx, gameId);
    if (!game || game.host_clerk_user_id !== userId || game.phase !== "champions_league") return false;

    const seasonNumber = Number(game.settings?.seasonNumber ?? 1);
    const [tournamentRef] = await tx
      .select({ id: continentalTournaments.id })
      .from(continentalTournaments)
      .where(and(eq(continentalTournaments.game_id, gameId), eq(continentalTournaments.season_number, seasonNumber)));
    const tournament = tournamentRef ? await loadTournament(tx, tournamentRef.id) : undefined;
    if (!tournament || tournament.status === "completed") return false;

    const currentRound = tournament.current_round as ContinentalRound;
    const roundFixtures = await tx
      .select({
        status: continentalFixtures.status,
        winner_participant_id: continentalFixtures.winner_participant_id,
        home_participant_id: continentalFixtures.home_participant_id,
        home_locked_mid: continentalFixtures.home_locked_mid,
        away_locked_mid: continentalFixtures.away_locked_mid,
      })
      .from(continentalFixtures)
      .where(and(eq(continentalFixtures.tournament_id, tournament.id), eq(continentalFixtures.round, currentRound)))
      .orderBy(asc(continentalFixtures.match_index));
    if (roundFixtures.some((fixture) => fixture.status !== "completed")) {
      await autoSimulateContinentalCpuFixtures(tx, tournament.id, game, userId);
      return false;
    }

    const winners = roundFixtures.map((fixture) => fixture.winner_participant_id as string);
    const participants = await getContinentalParticipants(tx, tournament.id);
    const nextRound = getNextContinentalRound(currentRound);
    if (!nextRound) {
      if (isContinentalFinalRound(currentRound) && winners.length === 1) {
        await finalizeContinentalTournament(tx, tournament, winners[0], participants, userId);
      }
      return true;
    }

    // A CPU team keeps its strength from round to round; only the 16-team cup stores one.
    const strengthByWinner = new Map(
      roundFixtures.map((fixture) => [
        fixture.winner_participant_id,
        fixture.winner_participant_id === fixture.home_participant_id ? fixture.home_locked_mid : fixture.away_locked_mid,
      ]),
    );
    const sideColumns = (side: "home" | "away", participantId: string) => {
      const isCpu = participants.get(participantId)?.kind === "cpu";
      return buildCpuSideColumns(side, isCpu, isCpu ? (strengthByWinner.get(participantId) ?? null) : null);
    };
    await tx.insert(continentalFixtures).values(
      buildNextRoundFixtures(currentRound, winners).map((pair) => {
        return {
          tournament_id: tournament.id,
          round: pair.round,
          match_index: pair.match_index,
          home_participant_id: pair.home_participant_id,
          away_participant_id: pair.away_participant_id,
          ...sideColumns("home", pair.home_participant_id),
          ...sideColumns("away", pair.away_participant_id),
        };
      }),
    );
    await tx.update(continentalTournaments).set({ current_round: nextRound }).where(eq(continentalTournaments.id, tournament.id));
    await autoSimulateContinentalCpuFixtures(tx, tournament.id, game, userId);
    await touchGameSave(tx, gameId, userId);
    return true;
  });
}

export async function isContinentalTournamentComplete(db: Queryable, gameId: string, seasonNumber: number) {
  const [tournament] = await db
    .select({ status: continentalTournaments.status })
    .from(continentalTournaments)
    .where(and(eq(continentalTournaments.game_id, gameId), eq(continentalTournaments.season_number, seasonNumber)));
  return !tournament || tournament.status === "completed";
}
