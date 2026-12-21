/** Phase changes and the season end against a real Neon branch. */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { and, eq, inArray } from "drizzle-orm";
import * as schema from "../../src/db/schema";
import { createLobbyGame, joinLobbyGame } from "../../src/lib/lobby/lobby-server";
import { initializeSeasonSchedule, rebuildSeasonStandings } from "../../src/lib/lobby/match-server";
import { DEFAULT_LOBBY_SETTINGS } from "../../src/lib/lobby/rules";
import { advancePhase, announceFinalSeason, setPhaseDone, updateGameLength } from "../../src/lib/lobby/season-server";
import type { LobbySettings } from "../../src/lib/lobby/types";
import { openTestDb } from "./_db";

const { db, pool } = openTestDb();
const host = { userId: "season-host", displayName: "Gastgeber", imageUrl: null };
const guest = { userId: "season-guest", displayName: "Gast", imageUrl: null };
const createdGameIds: string[] = [];
const M = 1_000_000;

async function seasonGame() {
  const game = await createLobbyGame(db, {
    user: host,
    settings: { ...DEFAULT_LOBBY_SETTINGS, sponsoring_enabled: false, continental_cup_enabled: false },
    clubSelection: { kind: "custom", club_name: "Host FC", club_color: "#113355" },
  });
  createdGameIds.push(game.id);
  await joinLobbyGame(db, { roomCode: game.room_code, user: guest, clubSelection: { kind: "custom", club_name: "Gast FC", club_color: "#553311" } });
  await db
    .update(schema.games)
    .set({ phase: "season", settings: { ...game.settings, seasonNumber: 1, continental_cup_enabled: false, prestige_enabled: true } })
    .where(eq(schema.games.id, game.id));
  await db.update(schema.clubs).set({ money: 50 * M }).where(eq(schema.clubs.game_id, game.id));
  await initializeSeasonSchedule(db, { gameId: game.id, userId: host.userId });
  return game.id;
}

const bothReady = async (gameId: string) => {
  for (const user of [host, guest]) assert.equal(await setPhaseDone(db, { gameId, userId: user.userId, done: true }), true);
};
const phaseOf = async (gameId: string) => (await db.select({ phase: schema.games.phase }).from(schema.games).where(eq(schema.games.id, gameId)))[0].phase;

/** Plays out the season directly in the database: home always wins 2:1 in thirds. */
async function finishSeason(gameId: string) {
  await db
    .update(schema.fixtures)
    .set({ status: "completed", match_state: "completed", home_score: 3, away_score: 0, home_third_points: 2, away_third_points: 1 })
    .where(eq(schema.fixtures.game_id, gameId));
  await rebuildSeasonStandings(db, gameId, 1);
}

describe("season end", () => {
  after(async () => {
    if (createdGameIds.length) await db.delete(schema.games).where(inArray(schema.games.id, createdGameIds));
    await pool.end();
  });

  it("wechselt die Phase erst, wenn alle fertig und alle Spiele gespielt sind", async () => {
    const gameId = await seasonGame();
    assert.equal(await setPhaseDone(db, { gameId, userId: host.userId, done: true }), true);
    assert.deepEqual(await advancePhase(db, { gameId, userId: host.userId }), { ok: false }, "Gast noch nicht fertig");

    await setPhaseDone(db, { gameId, userId: guest.userId, done: true });
    assert.deepEqual(await advancePhase(db, { gameId, userId: guest.userId }), { ok: false }, "nur der Host");
    assert.deepEqual(await advancePhase(db, { gameId, userId: host.userId }), { ok: false, view: "matchday" }, "Spiele offen");
    assert.equal(await phaseOf(gameId), "season");
  });

  it("schliesst die Saison bei Doppelklick genau einmal ab und bucht die Finanzen einmal", async () => {
    const gameId = await seasonGame();
    await finishSeason(gameId);
    await bothReady(gameId);

    const first = await Promise.all([1, 2].map(() => advancePhase(db, { gameId, userId: host.userId })));
    assert.equal(first.filter((r) => r.ok).length, 1);
    assert.equal(await phaseOf(gameId), "season_end");
    const members = await db.select({ phase_done: schema.gameMembers.phase_done }).from(schema.gameMembers).where(eq(schema.gameMembers.game_id, gameId));
    assert.ok(members.every((m) => !m.phase_done), "Fertig-Status zurueckgesetzt");

    const managerAwards = await db
      .select()
      .from(schema.prestigeAwards)
      .where(and(eq(schema.prestigeAwards.game_id, gameId), eq(schema.prestigeAwards.category, "manager_rank_1")));
    assert.equal(managerAwards.length, 1, "genau ein Manager-Titel");

    const clubIds = (await db.select({ id: schema.clubs.id }).from(schema.clubs).where(eq(schema.clubs.game_id, gameId))).map((c) => c.id);
    await db.update(schema.clubPlayers).set({ injured: true }).where(inArray(schema.clubPlayers.club_id, clubIds));
    await bothReady(gameId);
    const second = await Promise.all([1, 2].map(() => advancePhase(db, { gameId, userId: host.userId })));
    assert.equal(second.filter((r) => r.ok).length, 1);
    assert.equal(await phaseOf(gameId), "off_season");

    const finance = await db
      .select()
      .from(schema.transactions)
      .where(and(eq(schema.transactions.game_id, gameId), eq(schema.transactions.reason, "season_finance")));
    assert.equal(finance.length, 2, "eine Abrechnung pro Club");
    for (const row of finance) {
      const [club] = await db.select({ money: schema.clubs.money, captain_boost_rank: schema.clubs.captain_boost_rank }).from(schema.clubs).where(eq(schema.clubs.id, row.club_id!));
      assert.equal(Number(club.money), 50 * M + Number((row.metadata as { net: number }).net));
      assert.ok(club.captain_boost_rank != null);
    }
    const stillInjured = await db.select().from(schema.clubPlayers).where(and(inArray(schema.clubPlayers.club_id, clubIds), eq(schema.clubPlayers.injured, true)));
    assert.equal(stillInjured.length, 0, "Verletzungen zum Saisonende geheilt");

    const [club] = await db.select({ cap: schema.clubs.offseason_scouting_capacity }).from(schema.clubs).where(eq(schema.clubs.id, clubIds[0]));
    assert.ok(Number(club.cap) >= 1, "Scouting-Kapazitaet fuer die Offseason gesetzt");
  });

  it("laesst nur den Host die letzte Saison einleiten und beendet das Spiel danach", async () => {
    const gameId = await seasonGame();
    const settingsOf = async () => (await db.select({ settings: schema.games.settings }).from(schema.games).where(eq(schema.games.id, gameId)))[0].settings as LobbySettings;
    assert.equal(await announceFinalSeason(db, { gameId, userId: guest.userId }), null, "nur der Host");
    const results = await Promise.all([1, 2].map(() => announceFinalSeason(db, { gameId, userId: host.userId })));
    assert.deepEqual(results.filter((season) => season !== null), [2], "bei Doppelklick genau einmal");
    assert.equal((await settingsOf()).final_season_number, 2);

    // Season 1 still leads into the next off-season, season 2 ends the game.
    await finishSeason(gameId);
    for (const expected of ["season_end", "off_season"]) {
      await bothReady(gameId);
      await advancePhase(db, { gameId, userId: host.userId });
      assert.equal(await phaseOf(gameId), expected);
    }
    await db.update(schema.games).set({ phase: "season_end" }).where(eq(schema.games.id, gameId));
    await bothReady(gameId);
    await advancePhase(db, { gameId, userId: host.userId });
    assert.equal(await phaseOf(gameId), "completed");
  });

  it("aendert die Spiellaenge nur in der Lobby und nur durch den Host", async () => {
    const game = await createLobbyGame(db, {
      user: host,
      settings: { ...DEFAULT_LOBBY_SETTINGS },
      clubSelection: { kind: "custom", club_name: "Host FC", club_color: "#113355" },
    });
    createdGameIds.push(game.id);
    const change = { gameId: game.id, prestigeTarget: 50, seasonCap: undefined };
    assert.equal(await updateGameLength(db, { ...change, userId: guest.userId }), false);
    assert.equal(await updateGameLength(db, { ...change, userId: host.userId }), true);
    const [row] = await db.select({ settings: schema.games.settings }).from(schema.games).where(eq(schema.games.id, game.id));
    const settings = row.settings as LobbySettings;
    assert.equal(settings.prestige_target, 50);
    assert.equal("season_cap" in settings, false);
    assert.equal(settings.continental_format, "manager_16", "andere Einstellungen bleiben");
    await db.update(schema.games).set({ phase: "draft" }).where(eq(schema.games.id, game.id));
    assert.equal(await updateGameLength(db, { ...change, userId: host.userId }), false, "nach dem Start gesperrt");
  });
});
