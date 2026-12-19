/** Mira (injury_heal_manual) heals at most perMatchday players per matchday. */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { eq, inArray } from "drizzle-orm";
import * as schema from "../../src/db/schema";
import { createLobbyGame } from "../../src/lib/lobby/lobby-server";
import { DEFAULT_LOBBY_SETTINGS } from "../../src/lib/lobby/rules";
import { healInjuredPlayerByStaff } from "../../src/lib/lobby/staff-server";
import { openTestDb } from "./_db";

const { db, pool } = openTestDb();
const createdGameIds: string[] = [];

describe("staff heals per matchday", () => {
  after(async () => {
    if (createdGameIds.length) await db.delete(schema.games).where(inArray(schema.games.id, createdGameIds));
    await pool.end();
  });

  it("Mira heilt nur einmal pro Spieltag", async () => {
    const userId = "mira-user";
    const game = await createLobbyGame(db, {
      user: { userId, displayName: userId, imageUrl: null },
      settings: DEFAULT_LOBBY_SETTINGS,
      clubSelection: { kind: "custom", club_name: "Mira FC", club_color: "#113355" },
    });
    createdGameIds.push(game.id);
    const [club] = await db.select({ id: schema.clubs.id }).from(schema.clubs).where(eq(schema.clubs.game_id, game.id));
    const [mira] = await db.select({ id: schema.staffCards.id }).from(schema.staffCards).where(eq(schema.staffCards.content_key, "mira_cleure"));
    await db.insert(schema.clubStaff).values({ club_id: club.id, staff_card_id: mira.id });
    const catalog = await db.select({ id: schema.players.id }).from(schema.players).limit(2);
    const injured: Array<{ id: string }> = [];
    for (const p of catalog) {
      const [row] = await db
        .insert(schema.clubPlayers)
        .values({ club_id: club.id, player_id: p.id, current_stars: 2, stars_at_acquisition: 2, current_zone: "bench", injured: true, injured_until_matchday: -1 })
        .returning({ id: schema.clubPlayers.id });
      injured.push(row);
    }

    const heal = (clubPlayerId: string) => healInjuredPlayerByStaff(db, { gameId: game.id, userId, clubId: club.id, clubPlayerId });
    assert.equal(await heal(injured[0].id), true, "erste Heilung");
    assert.equal(await heal(injured[1].id), false, "zweite Heilung am selben Spieltag");

    // A new matchday window resets the count.
    await db.update(schema.clubs).set({ staff_heals_window: "1:-1" }).where(eq(schema.clubs.id, club.id));
    assert.equal(await heal(injured[1].id), true, "Heilung im neuen Spieltag");
  });
});
