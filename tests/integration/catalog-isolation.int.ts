/** Game effects on owned players must not leak into the shared player catalog. */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { and, eq, inArray } from "drizzle-orm";
import * as schema from "../../src/db/schema";
import { applyImmediateEffect } from "../../src/lib/game/game-changer-effects";
import { createLobbyGame } from "../../src/lib/lobby/lobby-server";
import { DEFAULT_LOBBY_SETTINGS } from "../../src/lib/lobby/rules";
import { openTestDb } from "./_db";

const { db, pool } = openTestDb();
const createdGameIds: string[] = [];

async function gameWithPlayer(userId: string, playerId: string) {
  const game = await createLobbyGame(db, {
    user: { userId, displayName: userId, imageUrl: null },
    settings: DEFAULT_LOBBY_SETTINGS,
    clubSelection: { kind: "custom", club_name: `${userId} FC`, club_color: "#113355" },
  });
  createdGameIds.push(game.id);
  const [club] = await db.select({ id: schema.clubs.id }).from(schema.clubs).where(eq(schema.clubs.game_id, game.id));
  const [owned] = await db
    .insert(schema.clubPlayers)
    .values({ club_id: club.id, player_id: playerId, current_stars: 2, stars_at_acquisition: 2, current_zone: "bench" })
    .returning({ id: schema.clubPlayers.id });
  return { clubId: club.id, clubPlayerId: owned.id };
}

describe("player catalog isolation", () => {
  after(async () => {
    if (createdGameIds.length) await db.delete(schema.games).where(inArray(schema.games.id, createdGameIds));
    await pool.end();
  });

  it("ein Talent-Bonus gilt nur im eigenen Spielstand", async () => {
    const [player] = await db.select({ id: schema.players.id, skill_max: schema.players.skill_max }).from(schema.players).limit(1);
    const a = await gameWithPlayer("iso-a", player.id);
    const b = await gameWithPlayer("iso-b", player.id);

    const result = await applyImmediateEffect(db, a.clubId, { type: "player_potential_bonus", stars: 1 }, {
      resolvedPayload: { club_player_id: a.clubPlayerId },
      seasonNumber: 1,
    });
    assert.equal(result.applied, true);

    const [catalog] = await db.select({ skill_max: schema.players.skill_max }).from(schema.players).where(eq(schema.players.id, player.id));
    assert.equal(Number(catalog.skill_max), Number(player.skill_max), "Katalog unverändert");

    const bonus = async (clubPlayerId: string) =>
      Number((await db.select({ b: schema.clubPlayers.skill_max_bonus }).from(schema.clubPlayers).where(and(eq(schema.clubPlayers.id, clubPlayerId))))[0].b);
    assert.equal(await bonus(a.clubPlayerId), 1, "Bonus im Spiel A");
    assert.equal(await bonus(b.clubPlayerId), 0, "Spiel B unberührt");
  });
});
