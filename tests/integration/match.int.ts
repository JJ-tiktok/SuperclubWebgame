/** Lineups, schedule and matches against a real Neon branch. */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { and, asc, eq, inArray, lte } from "drizzle-orm";
import * as schema from "../../src/db/schema";
import { createLobbyGame, joinLobbyGame } from "../../src/lib/lobby/lobby-server";
import {
  initializeSeasonSchedule,
  lockFixtureLineup,
  markReadyForNextThird,
  resolveFixtureByUser,
  saveLineup,
  type LineupItem,
} from "../../src/lib/lobby/match-server";
import { DEFAULT_LOBBY_SETTINGS } from "../../src/lib/lobby/rules";
import { openTestDb } from "./_db";

const { db, pool } = openTestDb();
const host = { userId: "match-host", displayName: "Gastgeber", imageUrl: null };
const guest = { userId: "match-guest", displayName: "Gast", imageUrl: null };
const createdGameIds: string[] = [];
const FORMATION: LineupItem["zone"][] = ["GK", "DEF", "DEF", "DEF", "DEF", "MID", "MID", "MID", "MID", "ATT", "ATT"];

/** Two clubs in the season phase, 13 players each, schedule created. */
async function seasonGame() {
  const game = await createLobbyGame(db, {
    user: host,
    settings: { ...DEFAULT_LOBBY_SETTINGS, sponsoring_enabled: false },
    clubSelection: { kind: "custom", club_name: "Host FC", club_color: "#113355" },
  });
  createdGameIds.push(game.id);
  await joinLobbyGame(db, { roomCode: game.room_code, user: guest, clubSelection: { kind: "custom", club_name: "Gast FC", club_color: "#553311" } });
  await db.update(schema.games).set({ phase: "season", settings: { ...game.settings, seasonNumber: 1 } }).where(eq(schema.games.id, game.id));

  const clubRows = await db.select().from(schema.clubs).where(eq(schema.clubs.game_id, game.id));
  const catalog = await db
    .select({ id: schema.players.id })
    .from(schema.players)
    .where(and(lte(schema.players.base_stars, 3), inArray(schema.players.visibility, ["public", "room"])))
    .orderBy(asc(schema.players.id))
    .limit(26);
  const squads = new Map<string, string[]>();
  for (const [index, club] of clubRows.entries()) {
    const rows = await db
      .insert(schema.clubPlayers)
      .values(catalog.slice(index * 13, index * 13 + 13).map((p) => ({ club_id: club.id, player_id: p.id, current_stars: 3, stars_at_acquisition: 3, current_zone: "bench" as const })))
      .returning({ id: schema.clubPlayers.id });
    squads.set(club.clerk_user_id, rows.map((row) => row.id));
  }
  return { gameId: game.id, squads, clubs: clubRows };
}

const lineupOf = (ids: string[]): LineupItem[] => FORMATION.map((zone, index) => ({ club_player_id: ids[index], slot: index + 1, zone }));

describe("matches", () => {
  after(async () => {
    if (createdGameIds.length) await db.delete(schema.games).where(inArray(schema.games.id, createdGameIds));
    await pool.end();
  });

  it("speichert nur vollstaendige Aufstellungen ohne verletzte Spieler", async () => {
    const ctx = await seasonGame();
    const ids = ctx.squads.get(host.userId)!;
    assert.deepEqual(await saveLineup(db, { gameId: ctx.gameId, userId: host.userId, lineup: lineupOf(ids).slice(0, 10) }), { ok: false, error: "incomplete" });

    await db.update(schema.clubPlayers).set({ injured: true }).where(eq(schema.clubPlayers.id, ids[0]));
    assert.deepEqual(await saveLineup(db, { gameId: ctx.gameId, userId: host.userId, lineup: lineupOf(ids) }), { ok: false, error: "unavailable" });
    await db.update(schema.clubPlayers).set({ injured: false }).where(eq(schema.clubPlayers.id, ids[0]));

    assert.deepEqual(await saveLineup(db, { gameId: ctx.gameId, userId: host.userId, lineup: lineupOf(ids) }), { ok: true });
    const starters = await db.select().from(schema.clubPlayers).where(and(inArray(schema.clubPlayers.id, ids), eq(schema.clubPlayers.current_zone, "GK")));
    assert.equal(starters.length, 1);
  });

  it("legt den Spielplan bei Doppelklick nur einmal an", async () => {
    const ctx = await seasonGame();
    assert.equal(await initializeSeasonSchedule(db, { gameId: ctx.gameId, userId: guest.userId }), false, "nur der Host");
    const results = await Promise.all([1, 2].map(() => initializeSeasonSchedule(db, { gameId: ctx.gameId, userId: host.userId })));
    assert.ok(results.every(Boolean));

    const participants = await db.select().from(schema.seasonParticipants).where(eq(schema.seasonParticipants.game_id, ctx.gameId));
    assert.equal(participants.filter((p) => p.kind === "human").length, 2);
    assert.equal(new Set(participants.map((p) => p.id)).size, participants.length);
    const fixtureRows = await db.select().from(schema.fixtures).where(eq(schema.fixtures.game_id, ctx.gameId));
    assert.ok(fixtureRows.length > 0);
  });

  it("spielt ein Managerduell genau einmal, wenn beide gleichzeitig bereit klicken", async () => {
    const ctx = await seasonGame();
    await initializeSeasonSchedule(db, { gameId: ctx.gameId, userId: host.userId });
    for (const user of [host, guest]) {
      assert.deepEqual(await saveLineup(db, { gameId: ctx.gameId, userId: user.userId, lineup: lineupOf(ctx.squads.get(user.userId)!) }), { ok: true });
    }

    const participants = await db.select().from(schema.seasonParticipants).where(eq(schema.seasonParticipants.game_id, ctx.gameId));
    const humanIds = new Set(participants.filter((p) => p.kind === "human").map((p) => p.id));
    const [duel] = (await db.select().from(schema.fixtures).where(eq(schema.fixtures.game_id, ctx.gameId))).filter(
      (f) => humanIds.has(f.home_participant_id) && humanIds.has(f.away_participant_id),
    );
    assert.ok(duel, "Spielplan enthaelt ein Managerduell");

    for (const user of [host, guest]) {
      assert.equal(await lockFixtureLineup(db, { gameId: ctx.gameId, userId: user.userId, fixtureId: duel.id, force: false }), true);
    }
    const ready = await Promise.all(
      [host, guest, host, guest].map((user) => markReadyForNextThird(db, { gameId: ctx.gameId, userId: user.userId, fixtureId: duel.id })),
    );
    assert.equal(ready.filter(Boolean).length, 2, "erster Klick je Manager zaehlt, die Wiederholungen nicht");

    const [played] = await db.select().from(schema.fixtures).where(eq(schema.fixtures.id, duel.id));
    assert.equal(played.status, "completed");
    assert.equal(played.home_ready_for_next_third, false);
    assert.equal(((played.result as { thirds: unknown[] }).thirds).length, 3);
    assert.equal(Number(played.home_third_points) + Number(played.away_third_points), 3);

    const standings = await db
      .select()
      .from(schema.seasonStandings)
      .where(and(eq(schema.seasonStandings.game_id, ctx.gameId), inArray(schema.seasonStandings.participant_id, [...humanIds])));
    assert.deepEqual(standings.map((row) => row.played), [1, 1]);
  });

  it("loest ein Spiel gegen die CPU bei Doppelklick nur einmal auf", async () => {
    const ctx = await seasonGame();
    await initializeSeasonSchedule(db, { gameId: ctx.gameId, userId: host.userId });
    await saveLineup(db, { gameId: ctx.gameId, userId: host.userId, lineup: lineupOf(ctx.squads.get(host.userId)!) });

    const hostClub = ctx.clubs.find((club) => club.clerk_user_id === host.userId)!;
    const [hostParticipant] = await db
      .select()
      .from(schema.seasonParticipants)
      .where(and(eq(schema.seasonParticipants.game_id, ctx.gameId), eq(schema.seasonParticipants.club_id, hostClub.id)));
    const participants = await db.select().from(schema.seasonParticipants).where(eq(schema.seasonParticipants.game_id, ctx.gameId));
    const cpuIds = new Set(participants.filter((p) => p.kind === "cpu").map((p) => p.id));
    const fixture = (await db.select().from(schema.fixtures).where(eq(schema.fixtures.game_id, ctx.gameId)).orderBy(asc(schema.fixtures.matchday))).find(
      (f) =>
        (f.home_participant_id === hostParticipant.id && cpuIds.has(f.away_participant_id)) ||
        (f.away_participant_id === hostParticipant.id && cpuIds.has(f.home_participant_id)),
    );
    assert.ok(fixture, "Spiel gegen CPU vorhanden");

    await lockFixtureLineup(db, { gameId: ctx.gameId, userId: host.userId, fixtureId: fixture.id, force: false });
    const results = await Promise.all([1, 2].map(() => resolveFixtureByUser(db, { gameId: ctx.gameId, userId: host.userId, fixtureId: fixture.id })));
    assert.equal(results.filter(Boolean).length, 1);

    const [played] = await db.select().from(schema.fixtures).where(eq(schema.fixtures.id, fixture.id));
    assert.equal(played.status, "completed");
    const [standing] = await db
      .select()
      .from(schema.seasonStandings)
      .where(and(eq(schema.seasonStandings.game_id, ctx.gameId), eq(schema.seasonStandings.participant_id, hostParticipant.id)));
    assert.equal(standing.played, 1);
  });
});
