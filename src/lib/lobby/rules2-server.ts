import { and, asc, count, eq, gte, inArray, isNotNull, isNull, lt, ne } from "drizzle-orm";
import type { Database, Queryable } from "@/db/client";
import { adjustClubMoney, appendGameEvent, withGameTx } from "@/db/game-tx";
import { jsonbContains, pick } from "@/db/query-helpers";
import {
  auctions,
  clubPlayers,
  clubs,
  clubSeasonGoals,
  contractBids,
  contractListings,
  fixtures,
  matchNews,
  playerChoiceOffers,
  players,
  prestigeAwards,
  scoutingDraws,
  seasonChronicles,
  seasonParticipants,
  seasonStandings,
  transactions,
} from "@/db/schema";
import { MAX_SQUAD_SIZE } from "@/lib/game/rules";
import type { ClubStatus } from "@/lib/game/types";
import { resolveEffectiveClubStatus } from "./club-status";
import { DRAFT_PLAYER_COLUMNS } from "./draft";
import { getNlzTalentCountPerOffseason } from "./endgame-facilities";
import { loadGameClubContext, touchGameSave } from "./game-context";
import { computeCatalogPlayerMarketValues, computePlayerMarketValues, resolvePlayerMarketMax } from "./player-market";
import { getClubPlayerDisplayNameFromRow } from "./player-names";
import { isMarketPoolPlayer } from "./player-pool";
import { getActivePendingEffects } from "./pending-effects-server";
import { isPrestigeEnabled, PRESTIGE_CATEGORY } from "./prestige";
import { recordPrestigeAward } from "./prestige-server";
import { loadReservedPlayerIds } from "./reserved-players";
import { isSuperclub2 } from "./ruleset";
import { isOffseasonTransfersBlocked } from "./scouting";
import { getActiveSponsorContract, getAvailableSponsorDeals, isSponsoringEnabled } from "./sponsoring";
import { loadClubSponsorContracts, onSponsorNewSigning } from "./sponsoring-server";
import { syncClubSquadCache } from "./squad-cache";
import { loadClubStaffEffects } from "./staff-effects";
import { getTargetLeagueSize } from "./season";
import {
  BOARD_GOAL_REWARDS,
  buildNlzCandidates,
  buildSeasonChronicle,
  checkBidSubmission,
  CHOICE_COUNT,
  CONTRACT_MIN_STARS,
  DERBY_WIN_PRESTIGE,
  getBoardGoalOptions,
  getContractEnd,
  getContractState,
  getReleaseShare,
  getRenewalCost,
  getRivals,
  getScoutingOrderFee,
  getSeasonSponsorOptions,
  isContractPending,
  isGoalMet,
  matchesScoutingOrder,
  pickWinningBid,
  SCOUTING_ORDER_POSITIONS,
  SCOUTING_ORDER_POTENTIALS,
  type BoardGoalId,
  type ManagerDuel,
  type SeasonChronicle,
  type YouthSeed,
} from "./superclub2";
import { cancelOpenSwapTransferOffersForClubPlayer } from "./transfers-server";
import type { ClubHistorySnapshot, DraftPlayerRow, LobbyClub, LobbyGame, Rules2Snapshot } from "./types";

/**
 * Everything "Superclub 2.0" adds on the server: board goals, season sponsors,
 * contracts with sealed bids, talent and scouting choices, derbys and the
 * season paper. Classic games never reach these functions.
 *
 * Live events of this module carry no details: every client reloads its own
 * snapshot, so bids and choices never reach another manager's browser.
 */

type Settings = LobbyGame["settings"];
export type Rules2Result = { ok: true } | { ok: false; error: string };

const fail = (error: string): Rules2Result => ({ ok: false, error });
const seasonOf = (settings: Settings | null | undefined) => Number(settings?.seasonNumber ?? 1);

type ActionContext = Awaited<ReturnType<typeof loadGameClubContext>> & { tx: Queryable; seasonNumber: number };

/** Runs one manager decision of the off-season, locked on the game. */
async function runOffseasonAction(
  db: Database,
  params: { gameId: string; userId: string },
  fn: (context: ActionContext) => Promise<Rules2Result>,
): Promise<Rules2Result> {
  return withGameTx(db, params.gameId, async (tx) => {
    const context = await loadGameClubContext(tx, params.gameId, params.userId);
    if (!isSuperclub2(context.game.settings)) return fail("Diese Funktion gibt es nur in Superclub 2.0.");
    if (context.game.phase !== "off_season") return fail("Das geht nur in der Saisonpause.");
    const result = await fn({ ...context, tx, seasonNumber: seasonOf(context.game.settings) });
    if (result.ok) {
      await touchGameSave(tx, params.gameId, params.userId);
      await appendGameEvent(tx, { gameId: params.gameId, type: "SAVE_UPDATED", actorClerkUserId: params.userId, payload: {} });
    }
    return result;
  });
}

// ---------------------------------------------------------------------------
// Shared loaders
// ---------------------------------------------------------------------------

async function loadLastLeagueRanks(db: Queryable, gameId: string, seasonNumber: number) {
  const rows = await db
    .select({ club_id: seasonParticipants.club_id, rank: seasonStandings.rank })
    .from(seasonStandings)
    .innerJoin(seasonParticipants, eq(seasonParticipants.id, seasonStandings.participant_id))
    .where(and(eq(seasonStandings.game_id, gameId), eq(seasonStandings.season_number, seasonNumber)));
  return { ranks: new Map(rows.flatMap((row) => (row.club_id ? [[row.club_id, row.rank] as const] : []))), size: rows.length };
}

const PENDING_COLUMNS = {
  id: clubPlayers.id,
  club_id: clubPlayers.club_id,
  player_id: clubPlayers.player_id,
  current_stars: clubPlayers.current_stars,
  custom_name: clubPlayers.custom_name,
  skill_max_bonus: clubPlayers.skill_max_bonus,
  contract_ends_season: clubPlayers.contract_ends_season,
  display_name: players.display_name,
  position: players.position,
  base_stars: players.base_stars,
  potential_stars: players.potential_stars,
  skill_max: players.skill_max,
};

async function loadContractPlayers(db: Queryable, clubIds: string[]) {
  if (clubIds.length === 0) return [];
  return db
    .select(PENDING_COLUMNS)
    .from(clubPlayers)
    .innerJoin(players, eq(players.id, clubPlayers.player_id))
    .where(and(inArray(clubPlayers.club_id, clubIds), gte(clubPlayers.current_stars, CONTRACT_MIN_STARS)))
    .orderBy(asc(clubPlayers.contract_ends_season), asc(clubPlayers.id));
}
type ContractPlayer = Awaited<ReturnType<typeof loadContractPlayers>>[number];
const isPending = (row: ContractPlayer, seasonNumber: number) => isContractPending(row.current_stars, row.contract_ends_season, seasonNumber);

function getListingMinimumBid(row: ContractPlayer) {
  const bounds = { baseStars: row.base_stars, currentStars: row.current_stars, potentialStars: row.potential_stars, skillMax: Number(row.skill_max) + Number(row.skill_max_bonus ?? 0) };
  return computePlayerMarketValues({ stars: row.current_stars, potentialCeiling: resolvePlayerMarketMax(bounds) }).minimumBid;
}

// ---------------------------------------------------------------------------
// Phase changes
// ---------------------------------------------------------------------------

/** Season start: every star without a contract signs for three seasons. */
export async function signOpenStarContracts(db: Queryable, gameId: string, seasonNumber: number) {
  const gameClubIds = db.select({ id: clubs.id }).from(clubs).where(eq(clubs.game_id, gameId));
  await db
    .update(clubPlayers)
    .set({ contract_ends_season: getContractEnd(seasonNumber) })
    .where(and(inArray(clubPlayers.club_id, gameClubIds), gte(clubPlayers.current_stars, CONTRACT_MIN_STARS), isNull(clubPlayers.contract_ends_season)));
}

/** Off-season start: players below four stars renew on their own, academies present their talents. */
export async function startRules2Offseason(db: Queryable, gameId: string, seasonNumber: number, random: () => number = Math.random) {
  const gameClubs = await db.select({ id: clubs.id, youth_academy_level: clubs.youth_academy_level }).from(clubs).where(eq(clubs.game_id, gameId));
  if (gameClubs.length === 0) return;
  await db
    .update(clubPlayers)
    .set({ contract_ends_season: null })
    .where(
      and(
        inArray(clubPlayers.club_id, gameClubs.map((club) => club.id)),
        lt(clubPlayers.current_stars, CONTRACT_MIN_STARS),
        isNotNull(clubPlayers.contract_ends_season),
      ),
    );
  const offers = gameClubs.flatMap((club) =>
    Array.from({ length: getNlzTalentCountPerOffseason(club.youth_academy_level ?? 0) }, (_, index) => ({
      game_id: gameId,
      club_id: club.id,
      season_number: seasonNumber,
      kind: "nlz",
      offer_index: index,
      candidates: buildNlzCandidates(club.youth_academy_level ?? 1, random),
    })),
  );
  if (offers.length > 0) await db.insert(playerChoiceOffers).values(offers).onConflictDoNothing();
}

/** What keeps the game in the off-season. Mirrors the "now" tasks of the managers. */
export async function getRules2OffseasonBlockers(db: Queryable, gameId: string, seasonNumber: number): Promise<string[]> {
  const gameClubs = await db.select({ id: clubs.id }).from(clubs).where(eq(clubs.game_id, gameId));
  const clubIds = gameClubs.map((club) => club.id);
  const [goals, contractRows, listings, offers] = await Promise.all([
    db
      .select({ value: count() })
      .from(clubSeasonGoals)
      .where(and(eq(clubSeasonGoals.game_id, gameId), eq(clubSeasonGoals.season_number, seasonNumber), eq(clubSeasonGoals.kind, "board"))),
    loadContractPlayers(db, clubIds),
    db
      .select({ value: count() })
      .from(contractListings)
      .where(and(eq(contractListings.game_id, gameId), eq(contractListings.status, "open"))),
    db
      .select({ value: count() })
      .from(playerChoiceOffers)
      .where(and(eq(playerChoiceOffers.game_id, gameId), eq(playerChoiceOffers.status, "open"))),
  ]);
  return [
    ...(Number(goals[0]?.value ?? 0) < clubIds.length ? ["board_goal"] : []),
    ...(contractRows.some((row) => isPending(row, seasonNumber)) ? ["contracts"] : []),
    ...(Number(listings[0]?.value ?? 0) > 0 ? ["bids"] : []),
    ...(Number(offers[0]?.value ?? 0) > 0 ? ["offers"] : []),
  ];
}

/** Season end: board goals, season sponsors, derbys and the paper. Runs before the prestige totals are synced. */
export async function processRules2SeasonEnd(db: Queryable, gameId: string, seasonNumber: number, settings: Settings) {
  const { ranks } = await loadLastLeagueRanks(db, gameId, seasonNumber);
  const goals = await db
    .select()
    .from(clubSeasonGoals)
    .where(and(eq(clubSeasonGoals.game_id, gameId), eq(clubSeasonGoals.season_number, seasonNumber), eq(clubSeasonGoals.status, "open")));

  for (const goal of goals) {
    const met = isGoalMet(goal.target_rank, ranks.get(goal.club_id) ?? null);
    await db
      .update(clubSeasonGoals)
      .set({ status: met ? "met" : "failed", resolved_at: new Date().toISOString() })
      .where(eq(clubSeasonGoals.id, goal.id));

    if (goal.kind === "board" && isPrestigeEnabled(settings)) {
      const rule = BOARD_GOAL_REWARDS[goal.option_id as BoardGoalId];
      const points = met ? rule.reward : rule.penalty;
      if (points !== 0) {
        await recordPrestigeAward({
          db,
          gameId,
          clubId: goal.club_id,
          seasonNumber,
          category: PRESTIGE_CATEGORY.board_goal,
          ref: String(seasonNumber),
          points,
          metadata: { option_id: goal.option_id, target_rank: goal.target_rank, met },
        });
      }
    }
    if (goal.kind === "sponsor" && met) {
      const option = getSeasonSponsorOptions(getTargetLeagueSize(settings)).find((entry) => entry.id === goal.option_id);
      if (option && option.bonus > 0) {
        await adjustClubMoney(db, {
          gameId,
          clubId: goal.club_id,
          delta: option.bonus,
          reason: "season_sponsor",
          metadata: { season_number: seasonNumber, sponsor: option.name, part: "bonus" },
        });
      }
    }
  }

  const duels = await loadManagerDuels(db, gameId);
  if (isPrestigeEnabled(settings)) {
    const clubIds = (await db.select({ id: clubs.id }).from(clubs).where(eq(clubs.game_id, gameId))).map((club) => club.id);
    const rivals = getRivals(clubIds, duels, seasonNumber);
    for (const duel of duels.filter((entry) => entry.season === seasonNumber && entry.homeScore !== entry.awayScore)) {
      const homeWon = duel.homeScore > duel.awayScore;
      const winner = homeWon ? duel.homeClubId : duel.awayClubId;
      const loser = homeWon ? duel.awayClubId : duel.homeClubId;
      if (rivals.get(winner) !== loser) continue;
      await recordPrestigeAward({
        db,
        gameId,
        clubId: winner,
        seasonNumber,
        category: PRESTIGE_CATEGORY.derby_win,
        ref: duel.fixtureId,
        points: DERBY_WIN_PRESTIGE,
        metadata: { opponent_club_id: loser },
      });
    }
  }

  await writeSeasonChronicle(db, gameId, seasonNumber);
}

async function loadManagerDuels(db: Queryable, gameId: string): Promise<Array<ManagerDuel & { fixtureId: string }>> {
  const [participantRows, fixtureRows] = await Promise.all([
    db
      .select({ id: seasonParticipants.id, club_id: seasonParticipants.club_id })
      .from(seasonParticipants)
      .where(and(eq(seasonParticipants.game_id, gameId), eq(seasonParticipants.kind, "human"))),
    db
      .select(pick(fixtures, ["id", "season_number", "home_participant_id", "away_participant_id", "home_score", "away_score"]))
      .from(fixtures)
      .where(and(eq(fixtures.game_id, gameId), eq(fixtures.status, "completed"))),
  ]);
  const clubOf = new Map(participantRows.map((row) => [row.id, row.club_id]));
  return fixtureRows.flatMap((fixture) => {
    const homeClubId = clubOf.get(fixture.home_participant_id);
    const awayClubId = clubOf.get(fixture.away_participant_id);
    if (!homeClubId || !awayClubId) return [];
    return [
      {
        fixtureId: fixture.id,
        season: fixture.season_number,
        homeClubId,
        awayClubId,
        homeScore: Number(fixture.home_score ?? 0),
        awayScore: Number(fixture.away_score ?? 0),
      },
    ];
  });
}

const TRANSFER_REASONS = ["manager_transfer", "scouting_purchase", "deadline_purchase", "contract_signing"];

async function writeSeasonChronicle(db: Queryable, gameId: string, seasonNumber: number) {
  const inSeason = jsonbContains(transactions.metadata, { season_number: seasonNumber });
  const [gameClubs, standings, fixtureRows, transferRows, trainingRows] = await Promise.all([
    db.select({ id: clubs.id, club_name: clubs.club_name, points: clubs.points }).from(clubs).where(eq(clubs.game_id, gameId)),
    db
      .select({
        id: seasonParticipants.id,
        name: seasonParticipants.display_name,
        kind: seasonParticipants.kind,
        club_id: seasonParticipants.club_id,
        rank: seasonStandings.rank,
        points: seasonStandings.match_points,
        manager_points: seasonStandings.manager_match_points,
      })
      .from(seasonStandings)
      .innerJoin(seasonParticipants, eq(seasonParticipants.id, seasonStandings.participant_id))
      .where(and(eq(seasonStandings.game_id, gameId), eq(seasonStandings.season_number, seasonNumber))),
    db
      .select(pick(fixtures, ["home_participant_id", "away_participant_id", "home_third_points", "away_third_points"]))
      .from(fixtures)
      .where(and(eq(fixtures.game_id, gameId), eq(fixtures.season_number, seasonNumber), eq(fixtures.status, "completed"))),
    db
      .select({ club_id: transactions.club_id, amount: transactions.amount, metadata: transactions.metadata })
      .from(transactions)
      .where(and(eq(transactions.game_id, gameId), inArray(transactions.reason, TRANSFER_REASONS), lt(transactions.amount, 0), inSeason)),
    db
      .select({ metadata: transactions.metadata })
      .from(transactions)
      .where(and(eq(transactions.game_id, gameId), eq(transactions.reason, "training"), inSeason)),
  ]);

  const clubName = new Map(gameClubs.map((club) => [club.id, club.club_name]));
  const squad = await db
    .select({ id: clubPlayers.id, club_id: clubPlayers.club_id, stars: clubPlayers.current_stars, custom_name: clubPlayers.custom_name, display_name: players.display_name, position: players.position })
    .from(clubPlayers)
    .innerJoin(players, eq(players.id, clubPlayers.player_id))
    .where(inArray(clubPlayers.club_id, gameClubs.map((club) => club.id)));

  const gained = new Map<string, number>();
  for (const row of trainingRows) {
    const metadata = row.metadata as { club_player_id?: string; before_stars?: number; after_stars?: number };
    if (!metadata.club_player_id) continue;
    const stars = Number(metadata.after_stars ?? 0) - Number(metadata.before_stars ?? 0);
    gained.set(metadata.club_player_id, (gained.get(metadata.club_player_id) ?? 0) + stars);
  }

  const transferPlayerId = (metadata: unknown) => {
    const data = metadata as { player_id?: string; target_player_id?: string };
    return data.target_player_id ?? data.player_id ?? null;
  };
  const soldIds = [...new Set(transferRows.map((row) => transferPlayerId(row.metadata)).filter((id): id is string => Boolean(id)))];
  const soldNames = soldIds.length ? await db.select({ id: players.id, name: players.display_name }).from(players).where(inArray(players.id, soldIds)) : [];
  const nameOf = new Map(soldNames.map((row) => [row.id, row.name]));

  const byParticipant = new Map(standings.map((row) => [row.id, row]));
  const managers = standings.filter((row) => row.kind === "human").sort((a, b) => Number(b.manager_points) - Number(a.manager_points) || a.rank - b.rank);
  const bestManager = (
    await db
      .select({ club_id: clubs.id, club_name: clubs.club_name })
      .from(clubs)
      .where(and(eq(clubs.game_id, gameId), eq(clubs.season_rank, 1)))
  )[0];

  const content = buildSeasonChronicle({
    seasonNumber,
    table: standings.map((row) => ({ rank: row.rank, name: row.name, points: Number(row.points ?? 0), human: row.kind === "human" })),
    bestManager: bestManager?.club_name ?? managers[0]?.name ?? null,
    players: squad.map((row) => ({
      name: getClubPlayerDisplayNameFromRow({ custom_name: row.custom_name, player: { display_name: row.display_name } }),
      clubName: clubName.get(row.club_id) ?? "",
      position: row.position,
      stars: Number(row.stars),
      starsGained: gained.get(row.id) ?? 0,
    })),
    transfers: transferRows.flatMap((row) => {
      const playerId = transferPlayerId(row.metadata);
      const playerName = playerId ? nameOf.get(playerId) : undefined;
      if (!playerName || !row.club_id) return [];
      const seller = (row.metadata as { to_club_id?: string; from_club_id?: string; role?: string }) ?? {};
      const fromId = seller.role === "buyer" ? seller.to_club_id : seller.from_club_id;
      return [{ playerName, fromName: fromId ? (clubName.get(fromId) ?? null) : null, toName: clubName.get(row.club_id) ?? "", price: Math.abs(Number(row.amount)) }];
    }),
    matches: fixtureRows.flatMap((fixture) => {
      const home = byParticipant.get(fixture.home_participant_id);
      const away = byParticipant.get(fixture.away_participant_id);
      if (!home || !away) return [];
      return [
        {
          homeName: home.name,
          awayName: away.name,
          homeHuman: home.kind === "human",
          awayHuman: away.kind === "human",
          homeThirds: Number(fixture.home_third_points ?? 0),
          awayThirds: Number(fixture.away_third_points ?? 0),
        },
      ];
    }),
  });
  await db.insert(seasonChronicles).values({ game_id: gameId, season_number: seasonNumber, content }).onConflictDoNothing();
}

// ---------------------------------------------------------------------------
// Board goal and season sponsor
// ---------------------------------------------------------------------------

async function loadBoardOptions(db: Queryable, game: Pick<LobbyGame, "id" | "settings">, clubId: string) {
  const seasonNumber = seasonOf(game.settings);
  const last = await loadLastLeagueRanks(db, game.id, seasonNumber - 1);
  const leagueSize = last.size || getTargetLeagueSize(game.settings);
  const lastRank = last.ranks.get(clubId) ?? null;
  return { leagueSize, lastRank, options: getBoardGoalOptions(lastRank, leagueSize) };
}

/** Picks the goal for the coming season; it can be changed until the off-season ends. */
export function chooseBoardGoal(db: Database, params: { gameId: string; userId: string; optionId: string }) {
  return runOffseasonAction(db, params, async ({ tx, game, ownClub, seasonNumber }) => {
    const { options } = await loadBoardOptions(tx, game, ownClub.id);
    const option = options.find((entry) => entry.id === params.optionId);
    if (!option) return fail("Dieses Ziel gibt es nicht.");
    const values = { option_id: option.id, target_rank: option.targetRank };
    await tx
      .insert(clubSeasonGoals)
      .values({ game_id: game.id, club_id: ownClub.id, season_number: seasonNumber, kind: "board", ...values })
      .onConflictDoUpdate({ target: [clubSeasonGoals.club_id, clubSeasonGoals.season_number, clubSeasonGoals.kind], set: values });
    return { ok: true };
  });
}

/** Season sponsors only talk to clubs without a prestige contract, running or on offer. */
async function canSignSeasonSponsor(db: Queryable, settings: Settings, club: LobbyClub) {
  if (!isSponsoringEnabled(settings)) return false;
  const contracts = await loadClubSponsorContracts(db, club.id);
  const status = resolveEffectiveClubStatus(club as Parameters<typeof resolveEffectiveClubStatus>[0], seasonOf(settings)) as ClubStatus;
  return !getActiveSponsorContract(contracts) && getAvailableSponsorDeals(contracts, status).length === 0;
}

export function signSeasonSponsor(db: Database, params: { gameId: string; userId: string; optionId: string }) {
  return runOffseasonAction(db, params, async ({ tx, game, ownClub, seasonNumber }) => {
    const option = getSeasonSponsorOptions(getTargetLeagueSize(game.settings)).find((entry) => entry.id === params.optionId);
    if (!option || !(await canSignSeasonSponsor(tx, game.settings, ownClub))) return fail("Dieses Sponsorenangebot liegt gerade nicht vor.");
    const inserted = await tx
      .insert(clubSeasonGoals)
      .values({ game_id: game.id, club_id: ownClub.id, season_number: seasonNumber, kind: "sponsor", option_id: option.id, target_rank: option.targetRank })
      .onConflictDoNothing()
      .returning({ id: clubSeasonGoals.id });
    if (inserted.length === 0) return fail("Du hast für diese Saison schon einen Sponsor.");
    if (option.upfront > 0) {
      await adjustClubMoney(tx, {
        gameId: game.id,
        clubId: ownClub.id,
        delta: option.upfront,
        reason: "season_sponsor",
        metadata: { season_number: seasonNumber, sponsor: option.name, part: "upfront" },
      });
    }
    return { ok: true };
  });
}

// ---------------------------------------------------------------------------
// Contracts and sealed bids
// ---------------------------------------------------------------------------

async function loadOwnPendingPlayer(context: ActionContext, clubPlayerId: string) {
  const rows = await loadContractPlayers(context.tx, [context.ownClub.id]);
  return rows.find((row) => row.id === clubPlayerId && isPending(row, context.seasonNumber)) ?? null;
}

/** How many contracts the club has renewed in this break. */
async function countRenewals(db: Queryable, clubId: string, seasonNumber: number) {
  const rows = await db
    .select({ value: count() })
    .from(transactions)
    .where(
      and(eq(transactions.club_id, clubId), eq(transactions.reason, "contract_renewal"), jsonbContains(transactions.metadata, { season_number: seasonNumber })),
    );
  return Number(rows[0]?.value ?? 0);
}

export function renewContract(db: Database, params: { gameId: string; userId: string; clubPlayerId: string }) {
  return runOffseasonAction(db, params, async (context) => {
    const { tx, game, ownClub, seasonNumber } = context;
    const player = await loadOwnPendingPlayer(context, params.clubPlayerId);
    if (!player) return fail("Bei diesem Spieler ist keine Entscheidung offen.");
    const cost = getRenewalCost(player.current_stars, await countRenewals(tx, ownClub.id, seasonNumber));
    if (Number(ownClub.money) < cost) return fail("Dafür reicht dein Geld nicht.");
    await adjustClubMoney(tx, {
      gameId: game.id,
      clubId: ownClub.id,
      delta: -cost,
      reason: "contract_renewal",
      metadata: { season_number: seasonNumber, player_id: player.player_id, club_player_id: player.id },
    });
    await tx.update(clubPlayers).set({ contract_ends_season: getContractEnd(seasonNumber) }).where(eq(clubPlayers.id, player.id));
    await resolveBidsIfComplete(tx, game, seasonNumber);
    return { ok: true };
  });
}

/** Lets a star go: it leaves the squad and all other managers can bid for it. */
export function releaseContractPlayer(db: Database, params: { gameId: string; userId: string; clubPlayerId: string }) {
  return runOffseasonAction(db, params, async (context) => {
    const { tx, game, ownClub, seasonNumber } = context;
    const player = await loadOwnPendingPlayer(context, params.clubPlayerId);
    if (!player) return fail("Bei diesem Spieler ist keine Entscheidung offen.");
    await tx.insert(contractListings).values({
      game_id: game.id,
      season_number: seasonNumber,
      player_id: player.player_id,
      from_club_id: ownClub.id,
      player_state: { current_stars: player.current_stars, custom_name: player.custom_name, skill_max_bonus: Number(player.skill_max_bonus ?? 0) },
      minimum_bid: getListingMinimumBid(player),
    });
    await cancelOpenSwapTransferOffersForClubPlayer(tx, player.id, "cancelled");
    await tx.delete(clubPlayers).where(eq(clubPlayers.id, player.id));
    await syncClubSquadCache(tx, ownClub.id);
    await resolveBidsIfComplete(tx, game, seasonNumber);
    return { ok: true };
  });
}

async function loadOpenListings(db: Queryable, gameId: string, seasonNumber: number) {
  return db
    .select()
    .from(contractListings)
    .where(and(eq(contractListings.game_id, gameId), eq(contractListings.season_number, seasonNumber), eq(contractListings.status, "open")))
    .orderBy(asc(contractListings.created_at), asc(contractListings.id));
}

export function submitContractBids(db: Database, params: { gameId: string; userId: string; bids: Record<string, number> }) {
  return runOffseasonAction(db, params, async ({ tx, game, clubs: gameClubs, ownClub, seasonNumber }) => {
    const contractRows = await loadContractPlayers(tx, gameClubs.map((club) => club.id));
    if (contractRows.some((row) => isPending(row, seasonNumber))) return fail("Erst müssen alle Manager über ihre Verträge entscheiden.");
    const listings = (await loadOpenListings(tx, game.id, seasonNumber)).filter((listing) => listing.from_club_id !== ownClub.id);
    if (listings.length === 0) return fail("Gerade gibt es keinen Spieler, auf den du bieten kannst.");

    const listingIds = listings.map((listing) => listing.id);
    const [submitted] = await tx
      .select({ id: contractBids.id })
      .from(contractBids)
      .where(and(eq(contractBids.club_id, ownClub.id), inArray(contractBids.listing_id, listingIds)))
      .limit(1);
    if (submitted) return fail("Du hast deine Gebote schon abgegeben.");

    const check = checkBidSubmission({
      listings: listings.map((listing) => ({ id: listing.id, minimumBid: listing.minimum_bid })),
      bids: params.bids,
      money: Number(ownClub.money),
    });
    if (!check.ok) return fail(check.reason);

    await tx.insert(contractBids).values(listingIds.map((id) => ({ listing_id: id, club_id: ownClub.id, amount: params.bids[id] })));
    await resolveBidsIfComplete(tx, game, seasonNumber);
    return { ok: true };
  });
}

/** Reveals all bids at once as soon as nobody can change anything any more. */
async function resolveBidsIfComplete(tx: Queryable, game: LobbyGame, seasonNumber: number) {
  const listings = await loadOpenListings(tx, game.id, seasonNumber);
  if (listings.length === 0) return;
  const gameClubs = await tx.select(pick(clubs, ["id", "club_name", "money"])).from(clubs).where(eq(clubs.game_id, game.id));
  const contractRows = await loadContractPlayers(tx, gameClubs.map((club) => club.id));
  if (contractRows.some((row) => isPending(row, seasonNumber))) return;

  const bids = await tx.select().from(contractBids).where(inArray(contractBids.listing_id, listings.map((listing) => listing.id)));
  const complete = listings.every((listing) =>
    gameClubs.every((club) => club.id === listing.from_club_id || bids.some((bid) => bid.listing_id === listing.id && bid.club_id === club.id)),
  );
  if (!complete) return;

  const squadRows = await tx
    .select({ club_id: clubPlayers.club_id, stars: clubPlayers.current_stars })
    .from(clubPlayers)
    .where(inArray(clubPlayers.club_id, gameClubs.map((club) => club.id)));
  const state = new Map<string, { money: number; squadSize: number; strength: number }>(
    gameClubs.map((club) => {
      const squad = squadRows.filter((row) => row.club_id === club.id);
      return [club.id, { money: Number(club.money), squadSize: squad.length, strength: squad.reduce((sum, row) => sum + Number(row.stars), 0) }] as const;
    }),
  );
  const nameOf = new Map(gameClubs.map((club) => [club.id, club.club_name]));
  const playerRows = await tx.select({ id: players.id, name: players.display_name }).from(players).where(inArray(players.id, listings.map((listing) => listing.player_id)));
  const playerName = new Map(playerRows.map((row) => [row.id, row.name]));

  // The most valuable player first: a club that cannot pay twice gets the better one.
  const ordered = [...listings].sort((a, b) => b.minimum_bid - a.minimum_bid || a.id.localeCompare(b.id));
  for (const listing of ordered) {
    const winner = pickWinningBid({
      bids: bids.filter((bid) => bid.listing_id === listing.id).map((bid) => ({ clubId: bid.club_id, amount: Number(bid.amount) })),
      minimumBid: listing.minimum_bid,
      maxSquadSize: MAX_SQUAD_SIZE,
      stateOf: (clubId) => state.get(clubId) ?? { money: 0, squadSize: MAX_SQUAD_SIZE, strength: 0 },
    });
    const playerState = listing.player_state as { current_stars: number; custom_name?: string | null; skill_max_bonus?: number };
    const name = playerState.custom_name?.trim() || playerName.get(listing.player_id) || "Spieler";
    const resolvedAt = new Date().toISOString();

    if (!winner) {
      await tx.update(contractListings).set({ status: "unsold", resolved_at: resolvedAt }).where(eq(contractListings.id, listing.id));
      await tx.insert(matchNews).values({
        game_id: game.id,
        club_id: listing.from_club_id,
        category: "bad_news",
        headline: `${name} verlässt die Liga`,
        detail: "Für den auslaufenden Vertrag gab es kein Gebot.",
      });
      continue;
    }

    const share = getReleaseShare(winner.amount);
    await adjustClubMoney(tx, {
      gameId: game.id,
      clubId: winner.clubId,
      delta: -winner.amount,
      reason: "contract_signing",
      metadata: { season_number: seasonNumber, player_id: listing.player_id, from_club_id: listing.from_club_id },
    });
    if (listing.from_club_id) {
      await adjustClubMoney(tx, {
        gameId: game.id,
        clubId: listing.from_club_id,
        delta: share,
        reason: "contract_compensation",
        metadata: { season_number: seasonNumber, player_id: listing.player_id, to_club_id: winner.clubId },
      });
    }
    await tx.insert(clubPlayers).values({
      club_id: winner.clubId,
      player_id: listing.player_id,
      current_stars: playerState.current_stars,
      custom_name: playerState.custom_name ?? null,
      skill_max_bonus: playerState.skill_max_bonus ?? 0,
      current_zone: "bench",
      stars_at_acquisition: Math.trunc(playerState.current_stars),
      purchase_price: winner.amount,
      contract_ends_season: getContractEnd(seasonNumber),
    });
    await tx
      .update(contractListings)
      .set({ status: "sold", winning_club_id: winner.clubId, price: winner.amount, resolved_at: resolvedAt })
      .where(eq(contractListings.id, listing.id));
    await tx.insert(matchNews).values({
      game_id: game.id,
      club_id: winner.clubId,
      category: "good_news",
      headline: `${name} wechselt zu ${nameOf.get(winner.clubId)}`,
      detail: `Vertragspoker gewonnen mit ${Math.round(winner.amount / 1_000_000)} Mio. €.`,
    });

    const buyer = state.get(winner.clubId)!;
    buyer.money -= winner.amount;
    buyer.squadSize += 1;
    buyer.strength += Number(playerState.current_stars);
    const seller = listing.from_club_id ? state.get(listing.from_club_id) : undefined;
    if (seller) seller.money += share;
  }
  await syncClubSquadCache(tx, gameClubs.map((club) => club.id));
}

// ---------------------------------------------------------------------------
// Academy talents and scouting orders
// ---------------------------------------------------------------------------

async function loadOwnOpenOffer(context: ActionContext, offerId: string) {
  const [offer] = await context.tx
    .select()
    .from(playerChoiceOffers)
    .where(and(eq(playerChoiceOffers.id, offerId), eq(playerChoiceOffers.club_id, context.ownClub.id), eq(playerChoiceOffers.status, "open")));
  return offer ?? null;
}

/** Signs one of the three offered players, or none (`index` null). */
export function resolvePlayerChoice(db: Database, params: { gameId: string; userId: string; offerId: string; index: number | null }) {
  return runOffseasonAction(db, params, async (context) => {
    const { tx, game, ownClub, seasonNumber } = context;
    const offer = await loadOwnOpenOffer(context, params.offerId);
    if (!offer) return fail("Diese Auswahl ist nicht mehr offen.");
    const close = (status: "chosen" | "declined") =>
      tx
        .update(playerChoiceOffers)
        .set({ status, chosen_index: params.index, resolved_at: new Date().toISOString() })
        .where(eq(playerChoiceOffers.id, offer.id));

    if (params.index === null) {
      await close("declined");
      return { ok: true };
    }

    if (offer.kind === "nlz") {
      const seed = (offer.candidates as YouthSeed[])[params.index];
      if (!seed) return fail("Dieses Talent steht nicht zur Auswahl.");
      const [player] = await tx.insert(players).values(seed as typeof players.$inferInsert).returning({ id: players.id });
      await tx.insert(clubPlayers).values({
        club_id: ownClub.id,
        current_stars: seed.base_stars,
        current_zone: "bench",
        player_id: player.id,
        stars_at_acquisition: seed.base_stars,
      });
    } else {
      const candidate = (offer.candidates as DraftPlayerRow[])[params.index];
      if (!candidate) return fail("Dieser Spieler steht nicht zur Auswahl.");
      const [squad, effects, staffEffects] = await Promise.all([
        tx.select({ value: count() }).from(clubPlayers).where(eq(clubPlayers.club_id, ownClub.id)),
        getActivePendingEffects(tx, ownClub.id),
        loadClubStaffEffects(tx, ownClub.id),
      ]);
      if (isOffseasonTransfersBlocked(effects, game.phase)) return fail("Transfers sind für dich in dieser Saisonpause gesperrt.");
      if (Number(squad[0]?.value ?? 0) >= MAX_SQUAD_SIZE) return fail("Dein Kader ist voll.");
      const price = computeCatalogPlayerMarketValues(candidate).scoutingPrice;
      if (Number(ownClub.money) < price) return fail("Dafür reicht dein Geld nicht.");
      const bonus = staffEffects.filter((effect) => effect.type === "new_signing_star_bonus").reduce((sum, effect) => sum + Number(effect.stars ?? 0), 0);
      const stars = Math.min(Number(candidate.skill_max ?? candidate.base_stars), Number(candidate.base_stars) + bonus);
      await tx.insert(clubPlayers).values({
        club_id: ownClub.id,
        current_stars: stars,
        current_zone: "bench",
        player_id: candidate.id,
        purchase_price: price,
        stars_at_acquisition: stars,
      });
      await adjustClubMoney(tx, {
        gameId: game.id,
        clubId: ownClub.id,
        delta: -price,
        reason: "scouting_purchase",
        metadata: { offer_id: offer.id, player_id: candidate.id, season_number: seasonNumber },
      });
      if (isSponsoringEnabled(game.settings)) await onSponsorNewSigning(tx, ownClub.id, seasonNumber, price);
    }
    await close("chosen");
    await syncClubSquadCache(tx, ownClub.id);
    return { ok: true };
  });
}

/** Pays the scouts to look for a position and a minimum potential; they return with three players. */
export function placeScoutingOrder(
  db: Database,
  params: { gameId: string; userId: string; position: string; minPotential: number; random?: () => number },
) {
  return runOffseasonAction(db, params, async ({ tx, game, ownClub, seasonNumber }) => {
    const { position, minPotential, random = Math.random } = params;
    if (!(SCOUTING_ORDER_POSITIONS as readonly string[]).includes(position) || !(SCOUTING_ORDER_POTENTIALS as readonly number[]).includes(minPotential)) {
      return fail("Bitte wähle Position und Mindestpotenzial.");
    }
    const earlier = await tx
      .select({ status: playerChoiceOffers.status })
      .from(playerChoiceOffers)
      .where(and(eq(playerChoiceOffers.club_id, ownClub.id), eq(playerChoiceOffers.season_number, seasonNumber), eq(playerChoiceOffers.kind, "scouting_order")));
    if (earlier.some((order) => order.status === "open")) return fail("Entscheide zuerst über deinen laufenden Scouting-Auftrag.");
    const fee = getScoutingOrderFee(earlier.length);
    if (fee === null) return fail("Deine Scouts haben in dieser Saisonpause keine Zeit mehr.");
    if (Number(ownClub.money) < fee) return fail("Dafür reicht dein Geld nicht.");
    if (isOffseasonTransfersBlocked(await getActivePendingEffects(tx, ownClub.id), game.phase)) {
      return fail("Transfers sind für dich in dieser Saisonpause gesperrt.");
    }

    const gameClubIds = tx.select({ id: clubs.id }).from(clubs).where(eq(clubs.game_id, game.id));
    const [owned, drawn, auctioned, reserved, catalogue] = await Promise.all([
      tx.select({ player_id: clubPlayers.player_id }).from(clubPlayers).where(inArray(clubPlayers.club_id, gameClubIds)),
      tx.select({ player_id: scoutingDraws.player_id }).from(scoutingDraws).where(and(eq(scoutingDraws.game_id, game.id), eq(scoutingDraws.status, "drawn"))),
      tx.select({ player_id: auctions.player_id }).from(auctions).where(and(eq(auctions.game_id, game.id), eq(auctions.season_number, seasonNumber))),
      loadReservedPlayerIds(tx, game.id),
      tx.select(pick(players, DRAFT_PLAYER_COLUMNS)).from(players).where(and(inArray(players.visibility, ["public", "room"]), ne(players.region, "academy"))).orderBy(asc(players.id)),
    ]);
    const taken = new Set([...owned, ...drawn, ...auctioned].map((row) => row.player_id));
    const pool = (catalogue as unknown as DraftPlayerRow[]).filter(
      (player) => isMarketPoolPlayer(player) && !taken.has(player.id) && !reserved.has(player.id) && matchesScoutingOrder(player, { position, minPotential }),
    );
    if (pool.length === 0) return fail("Zu diesen Vorgaben finden deine Scouts gerade niemanden. Es wurde nichts bezahlt.");

    const candidates: DraftPlayerRow[] = [];
    while (candidates.length < CHOICE_COUNT && pool.length > 0) {
      candidates.push(...pool.splice(Math.floor(random() * pool.length), 1));
    }
    await adjustClubMoney(tx, {
      gameId: game.id,
      clubId: ownClub.id,
      delta: -fee,
      reason: "scouting_order",
      metadata: { season_number: seasonNumber, position, min_potential: minPotential },
    });
    await tx.insert(playerChoiceOffers).values({
      game_id: game.id,
      club_id: ownClub.id,
      season_number: seasonNumber,
      kind: "scouting_order",
      offer_index: earlier.length,
      candidates,
      criteria: { position, min_potential: minPotential },
      cost: fee,
    });
    return { ok: true };
  });
}

// ---------------------------------------------------------------------------
// Snapshot
// ---------------------------------------------------------------------------

/** What one manager may see. Other clubs' bids appear only once their listing is resolved. */
export async function loadRules2Snapshot(db: Queryable, game: LobbyGame, ownClub: LobbyClub, gameClubs: LobbyClub[]): Promise<Rules2Snapshot | null> {
  if (!isSuperclub2(game.settings)) return null;
  const seasonNumber = seasonOf(game.settings);
  const clubIds = gameClubs.map((club) => club.id);
  const nameOf = new Map(gameClubs.map((club) => [club.id, club.club_name]));
  const offseason = game.phase === "off_season";

  const [board, goals, contractRows, listingRows, ownOffers, orderRows, sponsorOpen, duels, renewals] = await Promise.all([
    loadBoardOptions(db, game, ownClub.id),
    db.select().from(clubSeasonGoals).where(and(eq(clubSeasonGoals.club_id, ownClub.id), eq(clubSeasonGoals.season_number, seasonNumber))),
    loadContractPlayers(db, clubIds),
    db
      .select()
      .from(contractListings)
      .where(and(eq(contractListings.game_id, game.id), eq(contractListings.season_number, seasonNumber)))
      .orderBy(asc(contractListings.created_at), asc(contractListings.id)),
    offseason
      ? db
          .select()
          .from(playerChoiceOffers)
          .where(and(eq(playerChoiceOffers.club_id, ownClub.id), eq(playerChoiceOffers.status, "open")))
          .orderBy(asc(playerChoiceOffers.created_at), asc(playerChoiceOffers.offer_index))
      : Promise.resolve([]),
    offseason
      ? db
          .select({ id: playerChoiceOffers.id })
          .from(playerChoiceOffers)
          .where(and(eq(playerChoiceOffers.club_id, ownClub.id), eq(playerChoiceOffers.season_number, seasonNumber), eq(playerChoiceOffers.kind, "scouting_order")))
      : Promise.resolve([]),
    offseason ? canSignSeasonSponsor(db, game.settings, ownClub) : Promise.resolve(false),
    loadManagerDuels(db, game.id),
    offseason ? countRenewals(db, ownClub.id, seasonNumber) : Promise.resolve(0),
  ]);

  const listingIds = listingRows.map((listing) => listing.id);
  const [bidRows, listedPlayers] = listingIds.length
    ? await Promise.all([
        db.select().from(contractBids).where(inArray(contractBids.listing_id, listingIds)),
        db.select(pick(players, DRAFT_PLAYER_COLUMNS)).from(players).where(inArray(players.id, listingRows.map((listing) => listing.player_id))),
      ])
    : [[], []];

  const deciding = new Set(contractRows.filter((row) => isPending(row, seasonNumber)).map((row) => row.club_id));
  const openListings = listingRows.filter((listing) => listing.status === "open");
  const hasSubmitted = (clubId: string) =>
    openListings.every((listing) => listing.from_club_id === clubId || bidRows.some((bid) => bid.listing_id === listing.id && bid.club_id === clubId));
  const boardGoal = goals.find((goal) => goal.kind === "board");
  const sponsorGoal = goals.find((goal) => goal.kind === "sponsor");
  const sponsorOptions = getSeasonSponsorOptions(getTargetLeagueSize(game.settings));

  const rivalId = getRivals(clubIds, duels, seasonNumber).get(ownClub.id) ?? null;
  const rivalDuels = duels.filter(
    (duel) => rivalId && ((duel.homeClubId === ownClub.id && duel.awayClubId === rivalId) || (duel.homeClubId === rivalId && duel.awayClubId === ownClub.id)),
  );
  const outcome = (duel: ManagerDuel) => Math.sign(duel.homeScore - duel.awayScore) * (duel.homeClubId === ownClub.id ? 1 : -1);

  return {
    board: {
      last_rank: board.lastRank,
      league_size: board.leagueSize,
      options: board.options,
      chosen: boardGoal ? { option_id: boardGoal.option_id, target_rank: boardGoal.target_rank, status: boardGoal.status as "open" | "met" | "failed" } : null,
    },
    season_sponsor: {
      available: sponsorOpen && !sponsorGoal,
      options: sponsorOptions,
      chosen: sponsorGoal ? { option_id: sponsorGoal.option_id, target_rank: sponsorGoal.target_rank, status: sponsorGoal.status as "open" | "met" | "failed" } : null,
    },
    contracts: contractRows
      .filter((row) => row.club_id === ownClub.id)
      .map((row) => ({
        club_player_id: row.id,
        name: getClubPlayerDisplayNameFromRow({ custom_name: row.custom_name, player: { display_name: row.display_name } }),
        position: row.position,
        stars: Number(row.current_stars),
        ends_season: row.contract_ends_season,
        state: getContractState({ stars: row.current_stars, endsSeason: row.contract_ends_season, seasonNumber }),
        renewal_cost: getRenewalCost(row.current_stars, isPending(row, seasonNumber) ? renewals : 0),
        release_minimum: getReleaseShare(getListingMinimumBid(row)),
      })),
    poker: {
      bidding_open: offseason && deciding.size === 0 && openListings.length > 0,
      deciding_clubs: [...deciding].map((id) => nameOf.get(id) ?? "Manager"),
      own_submitted: openListings.length > 0 && hasSubmitted(ownClub.id),
      waiting_for: deciding.size === 0 && openListings.length > 0 ? clubIds.filter((id) => !hasSubmitted(id)).map((id) => nameOf.get(id) ?? "Manager") : [],
      listings: listingRows.map((listing) => {
        const state = listing.player_state as { current_stars: number; custom_name?: string | null; skill_max_bonus?: number };
        const player = listedPlayers.find((row) => row.id === listing.player_id);
        const revealed = listing.status !== "open";
        const ownBid = bidRows.find((bid) => bid.listing_id === listing.id && bid.club_id === ownClub.id);
        return {
          id: listing.id,
          name: state.custom_name?.trim() || player?.display_name || "Spieler",
          position: player?.position ?? null,
          stars: Number(state.current_stars),
          max_stars: Math.max(Number(state.current_stars), Number(player?.skill_max ?? 0) + Number(state.skill_max_bonus ?? 0)),
          from_club_name: listing.from_club_id ? (nameOf.get(listing.from_club_id) ?? null) : null,
          own_player: listing.from_club_id === ownClub.id,
          minimum_bid: listing.minimum_bid,
          status: listing.status as "open" | "sold" | "unsold",
          winning_club_name: listing.winning_club_id ? (nameOf.get(listing.winning_club_id) ?? null) : null,
          price: listing.price,
          own_bid: ownBid ? Number(ownBid.amount) : null,
          bids: revealed
            ? bidRows
                .filter((bid) => bid.listing_id === listing.id)
                .map((bid) => ({ club_name: nameOf.get(bid.club_id) ?? "Manager", amount: Number(bid.amount) }))
                .sort((a, b) => b.amount - a.amount)
            : [],
        };
      }),
    },
    offers: ownOffers.map((offer) => ({
      id: offer.id,
      kind: offer.kind as "nlz" | "scouting_order",
      cost: Number(offer.cost),
      criteria: offer.criteria as { position?: string; min_potential?: number },
      candidates: (offer.candidates as Array<YouthSeed | DraftPlayerRow>).map((candidate) => ({
        name: String(candidate.display_name),
        position: String(candidate.position),
        stars: Number(candidate.base_stars),
        max_stars: Number(candidate.skill_max),
        links: Number(Boolean(candidate.chemistry_left)) + Number(Boolean(candidate.chemistry_right)),
        price: offer.kind === "nlz" ? 0 : computeCatalogPlayerMarketValues(candidate).scoutingPrice,
      })),
    })),
    scouting_order: { used: orderRows.length, next_fee: getScoutingOrderFee(orderRows.length) },
    rival: rivalId
      ? {
          club_id: rivalId,
          club_name: nameOf.get(rivalId) ?? "Rivale",
          wins: rivalDuels.filter((duel) => outcome(duel) > 0).length,
          draws: rivalDuels.filter((duel) => outcome(duel) === 0).length,
          losses: rivalDuels.filter((duel) => outcome(duel) < 0).length,
        }
      : null,
  };
}

const TROPHY_CATEGORIES = [PRESTIGE_CATEGORY.league_champion, PRESTIGE_CATEGORY.continental_win, PRESTIGE_CATEGORY.manager_rank_1];

/** Trophies of all clubs (every ruleset) and the season papers (2.0 only), newest first. */
export async function loadClubHistory(db: Queryable, gameId: string): Promise<ClubHistorySnapshot> {
  const [papers, trophies] = await Promise.all([
    db.select({ season_number: seasonChronicles.season_number, content: seasonChronicles.content }).from(seasonChronicles).where(eq(seasonChronicles.game_id, gameId)),
    db
      .select({ club_id: prestigeAwards.club_id, category: prestigeAwards.category, season_number: prestigeAwards.season_number })
      .from(prestigeAwards)
      .where(and(eq(prestigeAwards.game_id, gameId), inArray(prestigeAwards.category, TROPHY_CATEGORIES))),
  ]);
  return {
    papers: papers.sort((a, b) => b.season_number - a.season_number).map((row) => row.content as SeasonChronicle),
    trophies: trophies.sort((a, b) => a.season_number - b.season_number),
  };
}
