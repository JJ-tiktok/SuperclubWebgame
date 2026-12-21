/**
 * Balancing simulator: plays whole games with bot managers on the test
 * database (never production) and compares how their strategies do.
 *
 *   npm run sim:balance -- --games 3 --seasons 8
 *   npm run sim:balance -- --strategies passiv,investor,einkaeufer,trainer --keep
 *
 * Every manager follows one strategy for the whole game. The strategies
 * rotate across the seats from game to game, so draft order does not decide
 * the result. All moves go through the same server functions as the real
 * game; only the decisions are made by the script.
 */
import { writeFileSync } from "node:fs";
import { and, asc, desc, eq, inArray, ne } from "drizzle-orm";
import { openTestDb } from "../tests/integration/_db";
import * as schema from "../src/db/schema";
import { makeDraftPick } from "../src/lib/lobby/draft-server";
import { initializeDeadlineDay, passDeadlineBid, placeDeadlineBid, resolveDeadlineAuctionByHost } from "../src/lib/lobby/deadline-server";
import { DEADLINE_BID_STEP } from "../src/lib/lobby/deadline";
import { claimLastPlaceBonus, resolveGameChangerChoice, type GameChangerChoice } from "../src/lib/lobby/game-changer-server";
import { upgradeInvestment } from "../src/lib/lobby/investments-server";
import { chooseLobbyPhilosophy, createLobbyGame, joinLobbyGame, setLobbyClubReady, startLobbyGame } from "../src/lib/lobby/lobby-server";
import {
  advanceContinentalRound,
  initializeContinentalCup,
  lockContinentalLineup,
  resolveContinentalFixtureByUser,
} from "../src/lib/lobby/continental-server";
import {
  autoSimulateCpuOnlyFixtures,
  initializeSeasonSchedule,
  lockFixtureLineup,
  markReadyForNextThird,
  resolveFixtureByUser,
  saveLineup,
  type LineupItem,
} from "../src/lib/lobby/match-server";
import type { UpgradeAction } from "../src/lib/lobby/investments";
import { DEFAULT_LOBBY_SETTINGS } from "../src/lib/lobby/rules";
import { SCOUTING_PILES } from "../src/lib/lobby/scouting";
import { buyScoutedPlayer, drawScoutingPlayer, passScoutedPlayer } from "../src/lib/lobby/scouting-server";
import { advancePhase, setPhaseDone } from "../src/lib/lobby/season-server";
import { openStaffOffer, resolveStaffOffer } from "../src/lib/lobby/staff-server";
import { trainPlayer } from "../src/lib/lobby/training-server";
import type { PhilosophyId } from "../src/lib/lobby/prestige";

// ---------------------------------------------------------------- options

type StrategyId = "passiv" | "investor" | "einkaeufer" | "trainer" | "ausgewogen";

const STRATEGY_LABELS: Record<StrategyId, string> = {
  passiv: "Passiv (macht nichts)",
  investor: "Investor (Gebäude + Personal)",
  einkaeufer: "Einkäufer (Scouting + Auktionen)",
  trainer: "Trainer (Training)",
  ausgewogen: "Ausgewogen (von allem etwas)",
};

function readOption(name: string, fallback: string) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 && process.argv[index + 1] && !process.argv[index + 1].startsWith("--") ? process.argv[index + 1] : fallback;
}

const GAMES = Number(readOption("games", "2"));
const SEASONS = Number(readOption("seasons", "6"));
const KEEP = process.argv.includes("--keep");
const OUT = readOption("out", "");
const PHILOSOPHY = readOption("philosophy", "serienmeister") as PhilosophyId;
const STRATEGIES = readOption("strategies", "passiv,investor,einkaeufer,trainer")
  .split(",")
  .map((value) => value.trim()) as StrategyId[];

for (const strategy of STRATEGIES) {
  if (!(strategy in STRATEGY_LABELS)) throw new Error(`Unbekannte Strategie: ${strategy}`);
}
if (STRATEGIES.length < 2 || STRATEGIES.length > 4) throw new Error("2 bis 4 Strategien angeben.");

const { db, pool } = openTestDb();
const problems: string[] = [];
/** How often each strategy's moves went through, to see that the bots really act. */
const actionLog = new Map<string, { ok: number; refused: number }>();

function track(strategy: StrategyId, action: string, ok: boolean) {
  const key = `${strategy}|${action}`;
  const entry = actionLog.get(key) ?? { ok: 0, refused: 0 };
  if (ok) entry.ok++;
  else entry.refused++;
  actionLog.set(key, entry);
}

function note(message: string) {
  if (problems.length < 60) problems.push(message);
}

async function attempt<T>(label: string, fn: () => Promise<T>): Promise<T | undefined> {
  try {
    return await fn();
  } catch (error) {
    note(`${label}: ${(error as Error).message}`);
    return undefined;
  }
}

// ---------------------------------------------------------------- game state helpers

type Manager = { userId: string; strategy: StrategyId; clubId: string; clubName: string };

async function loadGame(gameId: string) {
  const [game] = await db.select().from(schema.games).where(eq(schema.games.id, gameId));
  return game;
}

function seasonOf(game: { settings: unknown }) {
  return Number((game.settings as { seasonNumber?: number }).seasonNumber ?? 1);
}

async function loadClub(clubId: string) {
  const [club] = await db.select().from(schema.clubs).where(eq(schema.clubs.id, clubId));
  return club;
}

async function loadSquad(clubId: string) {
  return db
    .select({
      id: schema.clubPlayers.id,
      stars: schema.clubPlayers.current_stars,
      injured: schema.clubPlayers.injured,
      position: schema.players.position,
      potential: schema.players.potential_stars,
      base: schema.players.base_stars,
    })
    .from(schema.clubPlayers)
    .innerJoin(schema.players, eq(schema.players.id, schema.clubPlayers.player_id))
    .where(eq(schema.clubPlayers.club_id, clubId));
}

// ---------------------------------------------------------------- setup and draft

async function createGame(gameIndex: number): Promise<{ gameId: string; managers: Manager[] }> {
  // Rotate the seats so every strategy drafts from every position over the games.
  const seats = STRATEGIES.map((_, i) => STRATEGIES[(i + gameIndex) % STRATEGIES.length]);
  const users = seats.map((strategy, i) => ({ userId: `sim-${gameIndex}-${i}-${strategy}`, displayName: strategy, imageUrl: null }));
  const game = await createLobbyGame(db, {
    user: users[0],
    settings: { ...DEFAULT_LOBBY_SETTINGS, prestige_target: 100000, season_cap: undefined },
    clubSelection: { kind: "custom", club_name: `${seats[0]} FC`, club_color: "#335577" },
  });
  for (let i = 1; i < users.length; i++) {
    await joinLobbyGame(db, { roomCode: game.room_code, user: users[i], clubSelection: { kind: "custom", club_name: `${seats[i]} FC`, club_color: "#775533" } });
  }
  for (const user of users) {
    await chooseLobbyPhilosophy(db, game.id, user.userId, PHILOSOPHY);
    await setLobbyClubReady(db, game.id, user.userId, true);
  }
  const started = await startLobbyGame(db, game.id, users[0].userId);
  if (!started.ok) throw new Error(`Spielstart fehlgeschlagen: ${JSON.stringify(started)}`);

  const clubs = await db.select().from(schema.clubs).where(eq(schema.clubs.game_id, game.id));
  const managers = users.map((user, i) => {
    const club = clubs.find((c) => c.clerk_user_id === user.userId)!;
    return { userId: user.userId, strategy: seats[i], clubId: club.id, clubName: club.club_name };
  });
  return { gameId: game.id, managers };
}

const DRAFT_NEEDS: Record<string, number> = { GK: 2, DEF: 5, MID: 5, ATT: 4 };

/** Every bot drafts the best player for the position it needs most. */
async function runDraft(gameId: string, managers: Manager[]) {
  const userByClub = new Map(managers.map((m) => [m.clubId, m.userId]));
  for (let guard = 0; guard < 400; guard++) {
    const game = await loadGame(gameId);
    if (game.phase !== "draft") return;
    const [round] = await db
      .select()
      .from(schema.draftRounds)
      .where(and(eq(schema.draftRounds.game_id, gameId), eq(schema.draftRounds.completed, false)))
      .orderBy(asc(schema.draftRounds.round_index));
    if (!round) return;
    const picks = round.picks as Array<{ playerId: string }>;
    const clubId = round.pick_order_club_ids[picks.length];
    if (!clubId) return;
    const taken = new Set(picks.map((p) => p.playerId));
    const options = await db
      .select({ id: schema.players.id, stars: schema.players.base_stars, position: schema.players.position })
      .from(schema.players)
      .where(inArray(schema.players.id, round.board_player_ids.filter((id) => !taken.has(id))));
    const squad = await loadSquad(clubId);
    const have = (position: string) => squad.filter((p) => p.position === position).length;
    const ranked = options
      .map((option) => ({ ...option, need: Math.max(0, (DRAFT_NEEDS[option.position ?? "MID"] ?? 0) - have(option.position ?? "MID")) }))
      .sort((a, b) => Number(b.need > 0) - Number(a.need > 0) || Number(b.stars) - Number(a.stars));
    const choice = ranked[0];
    if (!choice) return;
    const result = await makeDraftPick(db, { gameId, userId: userByClub.get(clubId)!, clubId, playerId: choice.id });
    if (!result.ok) {
      note(`draft: ${JSON.stringify(result)}`);
      return;
    }
  }
}

// ---------------------------------------------------------------- off-season strategies

async function resolvePendingChoices(gameId: string, manager: Manager) {
  const pending = await db
    .select()
    .from(schema.clubGameChangers)
    .where(and(eq(schema.clubGameChangers.club_id, manager.clubId), eq(schema.clubGameChangers.status, "pending")));
  for (const row of pending) {
    const payload = row.choice_payload as { type?: string; stars?: number; candidates?: Array<{ card_id: string }> } | null;
    if (!payload?.type) continue;
    const squad = (await loadSquad(manager.clubId)).sort((a, b) => Number(a.stars) - Number(b.stars));
    let choice: GameChangerChoice | null = null;
    if (payload.type === "pick_player" && squad.length) {
      choice = { type: "pick_player", clubPlayerId: squad[squad.length - 1].id };
    } else if (payload.type === "pick_zone") {
      choice = { type: "pick_zone", zone: "MID" };
    } else if (payload.type === "pick_offseason_card" && payload.candidates?.length) {
      choice = { type: "pick_offseason_card", cardId: payload.candidates[0].card_id };
    } else if (payload.type === "pick_release_players") {
      const needed = Number(payload.stars ?? 0);
      const ids: string[] = [];
      let sum = 0;
      for (const player of squad.filter((p) => p.position !== "GK")) {
        if (sum >= needed) break;
        ids.push(player.id);
        sum += Number(player.stars);
      }
      choice = { type: "pick_release_players", clubPlayerIds: ids };
    }
    if (!choice) continue;
    const ok = await attempt("gameChangerChoice", () => resolveGameChangerChoice(db, { gameId, userId: manager.userId, clubGameChangerId: row.id, choice: choice! }));
    if (ok === false) note(`Game-Changer-Wahl abgelehnt (${payload.type}) für ${manager.strategy}`);
  }
}

async function upgradeCheapest(gameId: string, manager: Manager, order: UpgradeAction[], maxUpgrades: number) {
  let done = 0;
  for (const action of order) {
    if (done >= maxUpgrades) return;
    // The server checks money, level cap and action limit itself.
    const result = await attempt("upgradeInvestment", () => upgradeInvestment(db, { gameId, userId: manager.userId, clubId: manager.clubId, action }));
    track(manager.strategy, `Ausbau ${action}`, Boolean(result?.ok));
    if (result?.ok) done++;
  }
}

async function hireStaff(gameId: string, manager: Manager) {
  const opened = await attempt("openStaffOffer", () => openStaffOffer(db, { gameId, userId: manager.userId, clubId: manager.clubId }));
  track(manager.strategy, "Personal-Angebot", Boolean(opened));
  if (!opened) return;
  const [offer] = await db
    .select()
    .from(schema.staffOffers)
    .where(and(eq(schema.staffOffers.club_id, manager.clubId), eq(schema.staffOffers.status, "open")))
    .orderBy(desc(schema.staffOffers.created_at));
  if (!offer) return;
  const hired = await attempt("resolveStaffOffer", () =>
    resolveStaffOffer(db, { gameId, userId: manager.userId, clubId: manager.clubId, offerId: offer.id, chosenCardId: offer.offered_card_ids[0] ?? null }),
  );
  track(manager.strategy, "Personal eingestellt", Boolean(hired));
}

/**
 * Trains the best players first. The server decides who can still grow and
 * how many players the capacity allows, so refused attempts cost nothing.
 */
async function trainSquad(gameId: string, manager: Manager, maxAttempts: number) {
  const squad = (await loadSquad(manager.clubId)).filter((p) => !p.injured).sort((a, b) => Number(b.stars) - Number(a.stars));
  let trained = 0;
  for (const player of squad) {
    if (trained >= maxAttempts) return;
    const result = await attempt("trainPlayer", () => trainPlayer(db, { gameId, userId: manager.userId, clubPlayerId: player.id }));
    if (!result?.ok) continue;
    trained++;
    track(manager.strategy, "Training", true);
    track(manager.strategy, "Training +Stern", result.success);
  }
}

/** Draws from the scouting piles and buys a player when he is affordable and better than the weakest one. */
async function scoutAndBuy(gameId: string, manager: Manager, spendShare: number) {
  const startMoney = Number((await loadClub(manager.clubId)).money);
  const budget = startMoney * spendShare;
  let spent = 0;
  for (let i = 0; i < 6; i++) {
    const pile = SCOUTING_PILES[(i + manager.clubId.charCodeAt(0)) % SCOUTING_PILES.length].key;
    const drawn = await attempt("drawScoutingPlayer", () => drawScoutingPlayer(db, { gameId, userId: manager.userId, clubId: manager.clubId, pileKey: pile }));
    track(manager.strategy, "Scouting-Zug", Boolean(drawn?.ok));
    if (!drawn?.ok) return;
    const [draw] = await db
      .select({ id: schema.scoutingDraws.id, playerId: schema.scoutingDraws.player_id })
      .from(schema.scoutingDraws)
      .where(and(eq(schema.scoutingDraws.club_id, manager.clubId), eq(schema.scoutingDraws.status, "drawn")))
      .orderBy(desc(schema.scoutingDraws.created_at));
    if (!draw) return;
    const [player] = await db.select({ stars: schema.players.base_stars }).from(schema.players).where(eq(schema.players.id, draw.playerId));
    const squad = await loadSquad(manager.clubId);
    const weakest = Math.min(...squad.map((p) => Number(p.stars)));
    const before = Number((await loadClub(manager.clubId)).money);
    const worthIt = Number(player?.stars ?? 0) > weakest || squad.length < 16;
    if (worthIt && spent < budget) {
      const bought = await attempt("buyScoutedPlayer", () => buyScoutedPlayer(db, { gameId, userId: manager.userId, drawId: draw.id }));
      track(manager.strategy, "Scouting-Kauf", Boolean(bought?.ok));
      if (bought?.ok) {
        spent += before - Number((await loadClub(manager.clubId)).money);
        continue;
      }
    }
    await attempt("passScoutedPlayer", () => passScoutedPlayer(db, { gameId, userId: manager.userId, drawId: draw.id }));
  }
}

async function playOffseason(gameId: string, managers: Manager[], seasonNumber: number) {
  for (const manager of managers) {
    await resolvePendingChoices(gameId, manager);
    if (manager.strategy !== "passiv") {
      const bonus = manager.strategy === "trainer" ? "training" : "money";
      const refused = await attempt("claimLastPlaceBonus", () => claimLastPlaceBonus(db, { gameId, userId: manager.userId, bonusType: bonus }));
      if (refused === null) track(manager.strategy, "Letzter-Bonus", true);
    }
    switch (manager.strategy) {
      case "passiv":
        break;
      case "investor":
        await hireStaff(gameId, manager);
        await upgradeCheapest(gameId, manager, ["stadium", "training", "scouting"], 2);
        break;
      case "einkaeufer":
        await upgradeCheapest(gameId, manager, ["scouting"], 1);
        await scoutAndBuy(gameId, manager, 0.8);
        break;
      case "trainer":
        await upgradeCheapest(gameId, manager, ["training"], 1);
        await trainSquad(gameId, manager, 20);
        break;
      case "ausgewogen":
        await upgradeCheapest(gameId, manager, seasonNumber % 2 ? ["stadium", "training"] : ["training", "scouting"], 1);
        await trainSquad(gameId, manager, 20);
        await scoutAndBuy(gameId, manager, 0.4);
        break;
    }
    await resolvePendingChoices(gameId, manager);
  }
}

/** Buyers bid up to a share of their money, everyone else passes. */
async function runDeadline(gameId: string, hostId: string, managers: Manager[]) {
  await attempt("initializeDeadlineDay", () => initializeDeadlineDay(db, { gameId, userId: hostId }));
  const byClub = new Map(managers.map((m) => [m.clubId, m]));
  for (let guard = 0; guard < 200; guard++) {
    const [auction] = await db.select().from(schema.auctions).where(and(eq(schema.auctions.game_id, gameId), eq(schema.auctions.status, "open")));
    if (!auction) return;
    // current_bid_club_id is the club whose turn it is, not the highest bidder.
    const nextClubId = auction.current_bid_club_id ?? auction.bid_order_club_ids.find((id) => !auction.passed_club_ids.includes(id));
    const manager = nextClubId ? byClub.get(nextClubId) : undefined;
    if (!manager) {
      await attempt("resolveDeadlineAuction", () => resolveDeadlineAuctionByHost(db, { gameId, userId: hostId, auctionId: auction.id }));
      continue;
    }
    const money = Number((await loadClub(manager.clubId)).money);
    const limitShare = manager.strategy === "einkaeufer" ? 0.5 : manager.strategy === "ausgewogen" ? 0.25 : 0;
    const nextAmount = Math.max(Number(auction.minimum_bid), Number(auction.current_amount) + DEADLINE_BID_STEP);
    const placed =
      limitShare > 0 && nextAmount <= money * limitShare
        ? await attempt("placeDeadlineBid", () =>
            placeDeadlineBid(db, { gameId, userId: manager.userId, auctionId: auction.id, amountMillions: Math.ceil(nextAmount / DEADLINE_BID_STEP) }),
          )
        : false;
    if (limitShare > 0) track(manager.strategy, "Auktionsgebot", Boolean(placed));
    if (!placed) {
      const passed = await attempt("passDeadlineBid", () => passDeadlineBid(db, { gameId, userId: manager.userId, auctionId: auction.id }));
      if (!passed) await attempt("resolveDeadlineAuction", () => resolveDeadlineAuctionByHost(db, { gameId, userId: hostId, auctionId: auction.id }));
    }
  }
}

// ---------------------------------------------------------------- matches

const FORMATION: LineupItem["zone"][] = ["GK", "DEF", "DEF", "DEF", "DEF", "MID", "MID", "MID", "MID", "ATT", "ATT"];

async function saveBestLineups(gameId: string, managers: Manager[]) {
  for (const manager of managers) {
    const fit = (await loadSquad(manager.clubId)).filter((p) => !p.injured).sort((a, b) => Number(b.stars) - Number(a.stars));
    const used = new Set<string>();
    const lineup: LineupItem[] = [];
    FORMATION.forEach((zone, index) => {
      const pick =
        fit.find((p) => !used.has(p.id) && p.position === zone) ?? (zone === "GK" ? undefined : fit.find((p) => !used.has(p.id) && p.position !== "GK"));
      if (pick) {
        used.add(pick.id);
        lineup.push({ club_player_id: pick.id, slot: index + 1, zone });
      }
    });
    await attempt("saveLineup", () => saveLineup(db, { gameId, userId: manager.userId, lineup }));
  }
}

async function openFixtures(gameId: string, seasonNumber: number, matchday?: number) {
  const conditions = [eq(schema.fixtures.game_id, gameId), eq(schema.fixtures.season_number, seasonNumber), ne(schema.fixtures.status, "completed")];
  if (matchday !== undefined) conditions.push(eq(schema.fixtures.matchday, matchday));
  return db.select().from(schema.fixtures).where(and(...conditions)).orderBy(asc(schema.fixtures.matchday));
}

async function playSeason(gameId: string, hostId: string, managers: Manager[]) {
  const game = await loadGame(gameId);
  const seasonNumber = seasonOf(game);
  const userByClub = new Map(managers.map((m) => [m.clubId, m.userId]));
  await attempt("initializeSeasonSchedule", () => initializeSeasonSchedule(db, { gameId, userId: hostId }));
  for (let guard = 0; guard < 60; guard++) {
    const open = await openFixtures(gameId, seasonNumber);
    if (open.length === 0) return;
    const matchday = open[0].matchday;
    await saveBestLineups(gameId, managers);
    const participants = await db.select().from(schema.seasonParticipants).where(eq(schema.seasonParticipants.game_id, gameId));
    const byId = new Map(participants.map((p) => [p.id, p]));
    for (const fixture of open.filter((f) => f.matchday === matchday)) {
      const humans = [byId.get(fixture.home_participant_id), byId.get(fixture.away_participant_id)]
        .filter((p) => p?.kind === "human" && p.club_id)
        .map((p) => userByClub.get(p!.club_id!)!);
      if (humans.length === 0) {
        await attempt("resolveCpuFixture", () => resolveFixtureByUser(db, { gameId, userId: hostId, fixtureId: fixture.id }));
        continue;
      }
      for (const userId of humans) await attempt("lockFixtureLineup", () => lockFixtureLineup(db, { gameId, userId, fixtureId: fixture.id, force: true }));
      if (humans.length === 2) {
        for (let third = 0; third < 6; third++) {
          for (const userId of humans) await attempt("markReadyForNextThird", () => markReadyForNextThird(db, { gameId, userId, fixtureId: fixture.id }));
          const [state] = await db.select({ status: schema.fixtures.status }).from(schema.fixtures).where(eq(schema.fixtures.id, fixture.id));
          if (state.status === "completed") break;
        }
      } else {
        await attempt("resolveFixtureByUser", () => resolveFixtureByUser(db, { gameId, userId: humans[0], fixtureId: fixture.id }));
      }
    }
    if ((await openFixtures(gameId, seasonNumber, matchday)).length) {
      await attempt("autoSimulateCpuOnlyFixtures", () =>
        autoSimulateCpuOnlyFixtures(db, { gameId, settings: game.settings as never, userId: hostId, seasonNumber, matchday }),
      );
      if ((await openFixtures(gameId, seasonNumber, matchday)).length) throw new Error(`Spieltag ${matchday} hängt`);
    }
  }
}

async function playContinental(gameId: string, hostId: string, managers: Manager[]) {
  await attempt("initializeContinentalCup", () => initializeContinentalCup(db, { gameId, userId: hostId }));
  const tournaments = await db.select().from(schema.continentalTournaments).where(eq(schema.continentalTournaments.game_id, gameId));
  const current = tournaments.find((t) => t.status !== "completed");
  if (!current) return;
  const userByClub = new Map(managers.map((m) => [m.clubId, m.userId]));
  for (let step = 0; step < 20; step++) {
    const [state] = await db.select().from(schema.continentalTournaments).where(eq(schema.continentalTournaments.id, current.id));
    if (state.status === "completed") return;
    const open = await db
      .select()
      .from(schema.continentalFixtures)
      .where(and(eq(schema.continentalFixtures.tournament_id, current.id), eq(schema.continentalFixtures.status, "scheduled")));
    const participants = await db.select().from(schema.continentalParticipants).where(eq(schema.continentalParticipants.tournament_id, current.id));
    const byId = new Map(participants.map((p) => [p.id, p]));
    for (const fixture of open) {
      const clubIds = [byId.get(fixture.home_participant_id)?.club_id, byId.get(fixture.away_participant_id)?.club_id].filter(
        (id): id is string => Boolean(id && userByClub.has(id)),
      );
      if (clubIds.length === 0) continue;
      for (const clubId of clubIds) await attempt("lockContinentalLineup", () => lockContinentalLineup(db, { gameId, userId: userByClub.get(clubId)!, fixtureId: fixture.id }));
      const userId = clubIds.length === 2 ? hostId : userByClub.get(clubIds[0])!;
      await attempt("resolveContinentalFixture", () => resolveContinentalFixtureByUser(db, { gameId, userId, fixtureId: fixture.id }));
    }
    await attempt("advanceContinentalRound", () => advanceContinentalRound(db, { gameId, userId: hostId }));
  }
}

// ---------------------------------------------------------------- measuring

type SeasonRecord = {
  game: number;
  season: number;
  strategy: StrategyId;
  rank: number | null;
  humanRank: number;
  matchPoints: number;
  prestige: number;
  money: number;
  squadSize: number;
  squadStars: number;
  facilities: number;
  status: string;
};

async function recordSeason(gameIndex: number, gameId: string, seasonNumber: number, managers: Manager[]): Promise<SeasonRecord[]> {
  const participants = await db
    .select()
    .from(schema.seasonParticipants)
    .where(and(eq(schema.seasonParticipants.game_id, gameId), eq(schema.seasonParticipants.season_number, seasonNumber)));
  const standings = await db
    .select()
    .from(schema.seasonStandings)
    .where(and(eq(schema.seasonStandings.game_id, gameId), eq(schema.seasonStandings.season_number, seasonNumber)));
  const rows: SeasonRecord[] = [];
  for (const manager of managers) {
    const club = await loadClub(manager.clubId);
    const squad = await loadSquad(manager.clubId);
    const participant = participants.find((p) => p.club_id === manager.clubId);
    const standing = participant ? standings.find((s) => s.participant_id === participant.id) : undefined;
    rows.push({
      game: gameIndex + 1,
      season: seasonNumber,
      strategy: manager.strategy,
      rank: standing?.rank ?? null,
      humanRank: 0,
      matchPoints: standing?.match_points ?? 0,
      prestige: Number(club.prestige_points ?? 0),
      money: Math.round(Number(club.money) / 1_000_000),
      squadSize: squad.length,
      squadStars: squad.reduce((sum, p) => sum + Number(p.stars), 0),
      facilities: Number(club.stadium_level) + Number(club.training_level) + Number(club.scouting_level),
      status: club.status ?? "",
    });
  }
  // Rank among the managers only: CPU clubs do not count for the balance.
  [...rows]
    .sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))
    .forEach((row, index) => {
      row.humanRank = index + 1;
    });
  return rows;
}

// ---------------------------------------------------------------- one game

async function playGame(gameIndex: number) {
  const started = performance.now();
  const { gameId, managers } = await createGame(gameIndex);
  const hostId = managers[0].userId;
  const records: SeasonRecord[] = [];
  console.log(`\nSpiel ${gameIndex + 1}: ${managers.map((m) => m.strategy).join(" · ")}`);
  try {
    for (let guard = 0; guard < SEASONS * 8 + 10; guard++) {
      const game = await loadGame(gameId);
      const seasonNumber = seasonOf(game);
      if (game.phase === "completed" || seasonNumber > SEASONS) break;

      if (game.phase === "draft") await runDraft(gameId, managers);
      else if (game.phase === "off_season") await playOffseason(gameId, managers, seasonNumber);
      else if (game.phase === "deadline_day") await runDeadline(gameId, hostId, managers);
      else if (game.phase === "season") await playSeason(gameId, hostId, managers);
      else if (game.phase === "champions_league") await playContinental(gameId, hostId, managers);

      if (game.phase === "season_end") {
        const rows = await recordSeason(gameIndex, gameId, seasonNumber, managers);
        records.push(...rows);
        const line = [...rows].sort((a, b) => a.humanRank - b.humanRank).map((r) => `${r.humanRank}. ${r.strategy} (${r.prestige}P)`);
        console.log(`  Saison ${seasonNumber}: ${line.join(", ")}`);
      }

      for (const manager of managers) await attempt("setPhaseDone", () => setPhaseDone(db, { gameId, userId: manager.userId, done: true }));
      const result = await advancePhase(db, { gameId, userId: hostId });
      if (!result.ok && (await loadGame(gameId)).phase === game.phase) {
        note(`Spiel ${gameIndex + 1} hängt in ${game.phase}: ${JSON.stringify(result)}`);
        break;
      }
    }
  } finally {
    if (!KEEP) await db.delete(schema.games).where(eq(schema.games.id, gameId));
  }
  console.log(`  Dauer ${Math.round((performance.now() - started) / 1000)} s${KEEP ? ` · behalten (${gameId})` : ""}`);
  return records;
}

// ---------------------------------------------------------------- report

function average(values: number[]) {
  return values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : 0;
}

function longestStreak(ranks: number[], worst: number) {
  let best = 0;
  let current = 0;
  for (const rank of ranks) {
    current = rank === worst ? current + 1 : 0;
    best = Math.max(best, current);
  }
  return best;
}

function report(records: SeasonRecord[]) {
  const worst = STRATEGIES.length;
  const lastSeasonPerGame = new Map<number, number>();
  for (const r of records) lastSeasonPerGame.set(r.game, Math.max(lastSeasonPerGame.get(r.game) ?? 0, r.season));

  const rows = STRATEGIES.map((strategy) => {
    const own = records.filter((r) => r.strategy === strategy);
    const finals = own.filter((r) => r.season === lastSeasonPerGame.get(r.game));
    const finalPrestigeRanks = finals.map((final) => {
      const rivals = records.filter((r) => r.game === final.game && r.season === final.season);
      return 1 + rivals.filter((r) => r.prestige > final.prestige).length;
    });
    const streaks = [...new Set(own.map((r) => r.game))].map((game) =>
      longestStreak(own.filter((r) => r.game === game).sort((a, b) => a.season - b.season).map((r) => r.humanRank), worst),
    );
    return {
      Strategie: STRATEGY_LABELS[strategy],
      "Spielsiege (Prestige)": finalPrestigeRanks.filter((rank) => rank === 1).length,
      "Ø Prestige am Ende": Math.round(average(finals.map((r) => r.prestige))),
      "Ø Ligaplatz (Manager)": average(own.map((r) => r.humanRank)).toFixed(2),
      Meisterschaften: own.filter((r) => r.humanRank === 1).length,
      "Letzter Platz": own.filter((r) => r.humanRank === worst).length,
      "Längste Letzter-Serie": Math.max(0, ...streaks),
      "Ø Geld am Ende (Mio)": Math.round(average(finals.map((r) => r.money))),
      "Ø Kadersterne am Ende": Math.round(average(finals.map((r) => r.squadStars))),
      "Ø Kader am Ende": Math.round(average(finals.map((r) => r.squadSize))),
    };
  });

  console.log(`\n=== Ergebnis: ${GAMES} Spiele × ${SEASONS} Saisons, Philosophie ${PHILOSOPHY} ===`);
  console.table(rows);

  // Who leads after each season, averaged over the games: shows snowballing.
  const seasons = [...new Set(records.map((r) => r.season))].sort((a, b) => a - b);
  const curve = seasons.map((season) => {
    const entry: Record<string, string | number> = { Saison: season };
    for (const strategy of STRATEGIES) {
      entry[strategy] = Math.round(average(records.filter((r) => r.season === season && r.strategy === strategy).map((r) => r.prestige)));
    }
    return entry;
  });
  console.log("Ø Prestige je Saison:");
  console.table(curve);

  const allLastPlaces = records.filter((r) => r.humanRank === worst);
  const comebacks = allLastPlaces.filter((r) => {
    const later = records.find((x) => x.game === r.game && x.strategy === r.strategy && x.season === r.season + 1);
    return later && later.humanRank <= Math.ceil(worst / 2);
  }).length;
  console.log(`Comebacks (Letzter → obere Hälfte in der Saison danach): ${comebacks} von ${allLastPlaces.length}`);

  const actions = STRATEGIES.flatMap((strategy) =>
    [...actionLog.entries()]
      .filter(([key]) => key.startsWith(`${strategy}|`))
      .map(([key, value]) => ({ Strategie: strategy, Aktion: key.split("|")[1], ok: value.ok, abgelehnt: value.refused })),
  );
  if (actions.length) {
    console.log("Aktionen der Bots:");
    console.table(actions);
  }

  if (problems.length) {
    console.log(`\nAuffälligkeiten (${problems.length}):`);
    for (const problem of [...new Set(problems)].slice(0, 25)) console.log(`  - ${problem}`);
  }
  return { rows, curve, actions, comebacks, lastPlaces: allLastPlaces.length };
}

// ---------------------------------------------------------------- main

async function main() {
  console.log(`Balancing-Simulator: ${GAMES} Spiele, ${SEASONS} Saisons, Strategien ${STRATEGIES.join(", ")}`);
  const records: SeasonRecord[] = [];
  for (let gameIndex = 0; gameIndex < GAMES; gameIndex++) {
    records.push(...(await playGame(gameIndex)));
  }
  const summary = report(records);
  if (OUT) {
    writeFileSync(OUT, JSON.stringify({ options: { GAMES, SEASONS, STRATEGIES, PHILOSOPHY }, summary, records, problems }, null, 2));
    console.log(`\nRohdaten: ${OUT}`);
  }
}

main()
  .catch((error) => {
    console.error("Abbruch:", error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
