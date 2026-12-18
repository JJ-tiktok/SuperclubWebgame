/** Ported src/lib helpers, run against a real Neon branch (never production). */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { after, describe, it } from "node:test";
import { neonConfig, Pool } from "@neondatabase/serverless";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as relations from "../../src/db/relations";
import * as schema from "../../src/db/schema";
import { cleanupGameHistory } from "../../src/lib/lobby/cleanup-history";
import { getActiveCpuTeams } from "../../src/lib/lobby/cpu-teams";
import { emitGameEvent } from "../../src/lib/lobby/emit-game-event";
import { applyClubPlayerInjury, healExpiredInjuriesForClubs } from "../../src/lib/lobby/injury";
import { incrementPlayerTenureForGame } from "../../src/lib/lobby/player-tenure";

for (const line of readFileSync(resolve(process.cwd(), ".env.local"), "utf8").split(/\r?\n/)) {
  const idx = line.indexOf("=");
  if (idx <= 0 || line.trim().startsWith("#")) continue;
  const key = line.slice(0, idx).trim();
  if (!(key in process.env)) process.env[key] = line.slice(idx + 1).trim().replace(/^"(.*)"$/, "$1");
}
if ((process.env.NEON_BRANCH ?? "").toLowerCase() === "production") {
  throw new Error("DB-Tests laufen nicht gegen den production-Branch.");
}

neonConfig.webSocketConstructor = ws;
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
const db = drizzle({ client: pool, schema: { ...schema, ...relations } });

async function createGameWithPlayer() {
  const [game] = await db
    .insert(schema.games)
    .values({ room_code: `LIB-${Date.now().toString(36).toUpperCase()}`, host_clerk_user_id: "test" })
    .returning();
  const [club] = await db
    .insert(schema.clubs)
    .values({ game_id: game.id, clerk_user_id: "test", club_name: "Test FC", manager_name: "Test", money: 0 })
    .returning();
  const [player] = await db.select({ id: schema.players.id }).from(schema.players).limit(1);
  const [owned] = await db
    .insert(schema.clubPlayers)
    .values({ club_id: club.id, player_id: player.id, current_stars: 3, stars_at_acquisition: 3, current_zone: "MID", lineup_slot: 1 })
    .returning();
  return { gameId: game.id, clubId: club.id, clubPlayerId: owned.id };
}

describe("ported lib helpers", () => {
  after(() => pool.end());

  it("verletzt und heilt Spieler", async () => {
    const { gameId, clubId, clubPlayerId } = await createGameWithPlayer();
    try {
      await applyClubPlayerInjury(db, { clubId, clubPlayerId, untilMatchday: 3 });
      let [row] = await db.select().from(schema.clubPlayers).where(eq(schema.clubPlayers.id, clubPlayerId));
      assert.deepEqual([row.injured, row.current_zone, row.lineup_slot, row.injured_until_matchday], [true, "bench", null, 3]);

      await healExpiredInjuriesForClubs(db, 2, [clubId]);
      [row] = await db.select().from(schema.clubPlayers).where(eq(schema.clubPlayers.id, clubPlayerId));
      assert.equal(row.injured, true, "Spieltag 2: noch verletzt");

      await healExpiredInjuriesForClubs(db, 3, [clubId]);
      [row] = await db.select().from(schema.clubPlayers).where(eq(schema.clubPlayers.id, clubPlayerId));
      assert.deepEqual([row.injured, row.injured_until_matchday], [false, null]);

      await incrementPlayerTenureForGame(db, gameId);
      [row] = await db.select().from(schema.clubPlayers).where(eq(schema.clubPlayers.id, clubPlayerId));
      assert.equal(row.seasons_at_club, 2);
    } finally {
      await db.delete(schema.games).where(eq(schema.games.id, gameId));
    }
  });

  it("schreibt Events und räumt die Historie auf", async () => {
    const { gameId } = await createGameWithPlayer();
    try {
      // The SQL function keeps the last 101 events (seq >= max - 100), whatever keepEvents says.
      for (let i = 0; i < 105; i++) await emitGameEvent(db, { gameId, type: "SAVE_UPDATED", payload: { i } });
      await cleanupGameHistory(db, gameId, { keepEvents: 2 });
      const events = await db.select().from(schema.gameEvents).where(eq(schema.gameEvents.game_id, gameId));
      const seqs = events.map((e) => Number(e.seq)).sort((a, b) => a - b);
      assert.equal(seqs.length, 101);
      assert.deepEqual([seqs[0], seqs[100]], [5, 105]);
    } finally {
      await db.delete(schema.games).where(eq(schema.games.id, gameId));
    }
  });

  it("liest den CPU-Katalog sortiert nach Stärke", async () => {
    const teams = await getActiveCpuTeams(db);
    assert.ok(teams.length >= 6);
    const order = { stark: 0, mittel: 1, schwach: 2 } as const;
    for (let i = 1; i < teams.length; i++) assert.ok(order[teams[i - 1].strength_tier] <= order[teams[i].strength_tier]);
  });
});
