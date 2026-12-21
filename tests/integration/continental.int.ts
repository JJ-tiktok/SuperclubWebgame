/** The continental cup against a real Neon branch. */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { and, eq, inArray } from "drizzle-orm";
import * as schema from "../../src/db/schema";
import {
  advanceContinentalRound,
  initializeContinentalCup,
  lockContinentalLineup,
  resolveContinentalFixtureByUser,
} from "../../src/lib/lobby/continental-server";
import { createLobbyGame, joinLobbyGame } from "../../src/lib/lobby/lobby-server";
import { initializeSeasonSchedule, rebuildSeasonStandings } from "../../src/lib/lobby/match-server";
import { getContinentalPrestige } from "../../src/lib/lobby/prestige";
import { processContinentalPrestigeAtCupEnd } from "../../src/lib/lobby/prestige-server";
import { DEFAULT_LOBBY_SETTINGS } from "../../src/lib/lobby/rules";
import { openTestDb } from "./_db";

const { db, pool } = openTestDb();
const host = { userId: "cup-host", displayName: "Gastgeber", imageUrl: null };
const guest = { userId: "cup-guest", displayName: "Gast", imageUrl: null };
const createdGameIds: string[] = [];

/** Two managers after a played season, both qualified, in the cup phase. */
async function cupGame(format: "classic_32" | "manager_16" = "manager_16", status = "title_contender") {
  const game = await createLobbyGame(db, {
    user: host,
    settings: { ...DEFAULT_LOBBY_SETTINGS, sponsoring_enabled: false, continental_cup_enabled: true, continental_format: format },
    clubSelection: { kind: "custom", club_name: "Host FC", club_color: "#113355" },
  });
  createdGameIds.push(game.id);
  await joinLobbyGame(db, { roomCode: game.room_code, user: guest, clubSelection: { kind: "custom", club_name: "Gast FC", club_color: "#553311" } });
  const settings = { ...game.settings, seasonNumber: 1, continental_cup_enabled: true };
  await db.update(schema.games).set({ phase: "season", settings }).where(eq(schema.games.id, game.id));
  await initializeSeasonSchedule(db, { gameId: game.id, userId: host.userId });
  await db
    .update(schema.fixtures)
    .set({ status: "completed", match_state: "completed", home_score: 3, away_score: 0, home_third_points: 2, away_third_points: 1 })
    .where(eq(schema.fixtures.game_id, game.id));
  await rebuildSeasonStandings(db, game.id, 1);
  await db.update(schema.clubs).set({ status, money: 0 }).where(eq(schema.clubs.game_id, game.id));
  await db.update(schema.games).set({ phase: "champions_league" }).where(eq(schema.games.id, game.id));
  return game.id;
}

async function tournamentOf(gameId: string) {
  const rows = await db.select().from(schema.continentalTournaments).where(eq(schema.continentalTournaments.game_id, gameId));
  assert.equal(rows.length, 1, "genau ein Turnier");
  return rows[0];
}

describe("continental cup", () => {
  after(async () => {
    if (createdGameIds.length) await db.delete(schema.games).where(inArray(schema.games.id, createdGameIds));
    await pool.end();
  });

  it("lost bei Doppelklick genau ein Turnier mit 32 Teams aus (alte Spielstände)", async () => {
    const gameId = await cupGame("classic_32");
    assert.equal(await initializeContinentalCup(db, { gameId, userId: guest.userId }), false, "nur der Host");
    const results = await Promise.all([1, 2].map(() => initializeContinentalCup(db, { gameId, userId: host.userId })));
    assert.deepEqual(results, [true, true]);

    const tournament = await tournamentOf(gameId);
    const participants = await db.select().from(schema.continentalParticipants).where(eq(schema.continentalParticipants.tournament_id, tournament.id));
    assert.equal(participants.length, 32);
    assert.equal(participants.filter((p) => p.kind === "human").length, 2);
    const fixtures = await db.select().from(schema.continentalFixtures).where(eq(schema.continentalFixtures.tournament_id, tournament.id));
    assert.equal(fixtures.length, 16);
  });

  it("lost den 16er-Cup mit allen Managern aus, auch ohne Qualifikation", async () => {
    const gameId = await cupGame("manager_16", "newly_promoted");
    const results = await Promise.all([1, 2].map(() => initializeContinentalCup(db, { gameId, userId: host.userId })));
    assert.deepEqual(results, [true, true]);

    const tournament = await tournamentOf(gameId);
    assert.equal(tournament.bracket_size, 16);
    assert.equal(tournament.current_round, 16);
    const participants = await db.select().from(schema.continentalParticipants).where(eq(schema.continentalParticipants.tournament_id, tournament.id));
    assert.equal(participants.length, 16);
    const humans = participants.filter((p) => p.kind === "human");
    assert.equal(humans.length, 2);
    const fixtures = await db.select().from(schema.continentalFixtures).where(eq(schema.continentalFixtures.tournament_id, tournament.id));
    assert.equal(fixtures.length, 8);
    const halves = humans.map((h) => Math.floor(fixtures.find((f) => f.home_participant_id === h.id || f.away_participant_id === h.id)!.match_index / 4));
    assert.notEqual(halves[0], halves[1], "zwei Manager treffen sich erst im Finale");
    for (const fixture of fixtures) {
      const home = participants.find((p) => p.id === fixture.home_participant_id)!;
      if (home.kind === "cpu") assert.ok(fixture.home_locked_mid !== null && fixture.home_locked_def !== null, "CPU-Starke gespeichert");
    }
  });

  for (const [format, matchCount] of [["classic_32", 31], ["manager_16", 15]] as const) it(`spielt das Turnier durch (${format}), jedes Spiel und jede Pramie genau einmal`, async () => {
    const gameId = await cupGame(format);
    await initializeContinentalCup(db, { gameId, userId: host.userId });
    const tournament = await tournamentOf(gameId);
    const humans = await db
      .select({ club_id: schema.clubs.id, clerk_user_id: schema.clubs.clerk_user_id })
      .from(schema.clubs)
      .where(eq(schema.clubs.game_id, gameId));
    const userByClub = new Map(humans.map((h) => [h.club_id, h.clerk_user_id as string]));

    for (let step = 0; step < 20; step += 1) {
      const [state] = await db.select().from(schema.continentalTournaments).where(eq(schema.continentalTournaments.id, tournament.id));
      if (state.status === "completed") break;

      const open = await db
        .select({
          id: schema.continentalFixtures.id,
          home: schema.continentalFixtures.home_participant_id,
          away: schema.continentalFixtures.away_participant_id,
        })
        .from(schema.continentalFixtures)
        .where(and(eq(schema.continentalFixtures.tournament_id, tournament.id), eq(schema.continentalFixtures.status, "scheduled")));
      const participants = await db.select().from(schema.continentalParticipants).where(eq(schema.continentalParticipants.tournament_id, tournament.id));
      const byId = new Map(participants.map((p) => [p.id, p]));

      for (const fixture of open) {
        const clubIds = [byId.get(fixture.home)?.club_id, byId.get(fixture.away)?.club_id].filter((id): id is string => Boolean(id));
        if (clubIds.length === 0) continue;
        for (const clubId of clubIds) {
          assert.equal(await lockContinentalLineup(db, { gameId, userId: userByClub.get(clubId)!, fixtureId: fixture.id }), true);
        }
        // One of the two managers (or the only one) plays it, clicked twice at once; it need not be the host.
        const userId = clubIds.length === 2 ? guest.userId : userByClub.get(clubIds[0])!;
        if (clubIds.length === 1 && userId !== guest.userId) {
          assert.equal(await resolveContinentalFixtureByUser(db, { gameId, userId: guest.userId, fixtureId: fixture.id }), false, "fremdes Spiel");
        }
        const results = await Promise.all([1, 2].map(() => resolveContinentalFixtureByUser(db, { gameId, userId, fixtureId: fixture.id })));
        assert.equal(results.filter(Boolean).length, 1, "genau eine Auflosung");
      }

      assert.equal(await advanceContinentalRound(db, { gameId, userId: guest.userId }), false, "nur der Host");
      await Promise.all([1, 2].map(() => advanceContinentalRound(db, { gameId, userId: host.userId })));
    }

    const [final] = await db.select().from(schema.continentalTournaments).where(eq(schema.continentalTournaments.id, tournament.id));
    assert.equal(final.status, "completed");

    const fixtures = await db.select().from(schema.continentalFixtures).where(eq(schema.continentalFixtures.tournament_id, tournament.id));
    assert.equal(fixtures.length, matchCount, "keine Runde doppelt");
    assert.ok(fixtures.every((f) => f.status === "completed"));

    const prizes = await db
      .select()
      .from(schema.transactions)
      .where(and(eq(schema.transactions.game_id, gameId), eq(schema.transactions.reason, "continental_cup_prize")));
    const milestones = prizes.map((p) => `${p.club_id}:${(p.metadata as { milestone: string }).milestone}`);
    assert.equal(new Set(milestones).size, milestones.length, "keine Pramie doppelt");
    for (const club of humans) {
      const [row] = await db.select({ money: schema.clubs.money }).from(schema.clubs).where(eq(schema.clubs.id, club.club_id));
      const paid = prizes.filter((p) => p.club_id === club.club_id).reduce((sum, p) => sum + Number(p.amount), 0);
      assert.equal(Number(row.money), paid, "Kontostand = gebuchte Pramien");
    }

    // A CPU team keeps its strength for the whole 16-team cup.
    const strengths = new Map<string, Set<number | null>>();
    for (const f of fixtures) {
      for (const [id, mid] of [[f.home_participant_id, f.home_locked_mid], [f.away_participant_id, f.away_locked_mid]] as const) {
        strengths.set(id, (strengths.get(id) ?? new Set()).add(mid));
      }
    }
    const participants = await db.select().from(schema.continentalParticipants).where(eq(schema.continentalParticipants.tournament_id, tournament.id));
    for (const p of participants.filter((entry) => entry.kind === "cpu")) assert.equal(strengths.get(p.id)!.size, 1);

    // Prestige: once per manager, only for the highest round, by the rules of the format.
    for (let run = 0; run < 2; run += 1) await processContinentalPrestigeAtCupEnd(db, gameId, 1, DEFAULT_LOBBY_SETTINGS);
    for (const p of participants.filter((entry) => entry.kind === "human")) {
      const awards = await db.select().from(schema.prestigeAwards).where(eq(schema.prestigeAwards.club_id, p.club_id!));
      const expected = getContinentalPrestige(format, { isWinner: final.winner_club_id === p.club_id, eliminatedRound: p.eliminated_round });
      assert.deepEqual(awards.map((a) => [a.category, a.points]), expected ? [[expected.category, expected.points]] : []);
    }
  });
});
