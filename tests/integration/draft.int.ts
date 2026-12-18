/** Draft flow against a real Neon branch (never production). */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { after, describe, it } from "node:test";
import { neonConfig, Pool } from "@neondatabase/serverless";
import { and, asc, eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
import type { Database } from "../../src/db/client";
import * as relations from "../../src/db/relations";
import * as schema from "../../src/db/schema";
import { DRAFT_SQUAD_SIZE } from "../../src/lib/game/rules";
import { makeDraftPick } from "../../src/lib/lobby/draft-server";
import { chooseLobbyPhilosophy, createLobbyGame, joinLobbyGame, setLobbyClubReady, startLobbyGame } from "../../src/lib/lobby/lobby-server";
import { DEFAULT_LOBBY_SETTINGS } from "../../src/lib/lobby/rules";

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
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 6 });
const db = drizzle({ client: pool, schema: { ...schema, ...relations } }) as unknown as Database;
const createdGameIds: string[] = [];
const users = [
  { userId: "draft-host", displayName: "Host", imageUrl: null },
  { userId: "draft-guest", displayName: "Gast", imageUrl: null },
];

async function startedDraft() {
  const game = await createLobbyGame(db, {
    user: users[0],
    settings: { ...DEFAULT_LOBBY_SETTINGS },
    clubSelection: { kind: "custom", club_name: "Draft Host FC", club_color: "#112233" },
  });
  createdGameIds.push(game.id);
  await joinLobbyGame(db, { roomCode: game.room_code, user: users[1], clubSelection: { kind: "custom", club_name: "Draft Gast FC", club_color: "#332211" } });
  for (const user of users) {
    await chooseLobbyPhilosophy(db, game.id, user.userId, "talentschmiede");
    await setLobbyClubReady(db, game.id, user.userId, true);
  }
  assert.equal((await startLobbyGame(db, game.id, users[0].userId)).ok, true);
  const clubs = await db.select().from(schema.clubs).where(eq(schema.clubs.game_id, game.id));
  const userByClubId = new Map(clubs.map((club) => [club.id, club.clerk_user_id]));
  return { game, clubs, userByClubId };
}

async function openRound(gameId: string) {
  const [round] = await db
    .select()
    .from(schema.draftRounds)
    .where(and(eq(schema.draftRounds.game_id, gameId), eq(schema.draftRounds.completed, false)))
    .orderBy(asc(schema.draftRounds.round_index));
  return round;
}

async function nextPick(gameId: string, userByClubId: Map<string, string>) {
  const round = await openRound(gameId);
  const picks = round.picks as Array<{ playerId: string }>;
  const clubId = round.pick_order_club_ids[picks.length];
  const playerId = round.board_player_ids.find((id) => !picks.some((p) => p.playerId === id))!;
  return { gameId, clubId, playerId, userId: userByClubId.get(clubId)! };
}

describe("draft", () => {
  after(async () => {
    if (createdGameIds.length) await db.delete(schema.games).where(inArray(schema.games.id, createdGameIds));
    await pool.end();
  });

  it("lässt nur den Club am Zug wählen und jeden Spieler nur einmal", async () => {
    const { game, clubs, userByClubId } = await startedDraft();
    const pick = await nextPick(game.id, userByClubId);
    const otherClub = clubs.find((club) => club.id !== pick.clubId)!;

    await assert.rejects(
      makeDraftPick(db, { ...pick, clubId: otherClub.id, userId: otherClub.clerk_user_id }),
      /nicht am Zug/,
    );

    // Same pick three times at once (double click / two tabs): exactly one goes through.
    const results = await Promise.allSettled([1, 2, 3].map(() => makeDraftPick(db, pick)));
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);

    const owned = await db.select().from(schema.clubPlayers).where(eq(schema.clubPlayers.club_id, pick.clubId));
    assert.equal(owned.length, 1);
    const [club] = await db.select().from(schema.clubs).where(eq(schema.clubs.id, pick.clubId));
    assert.equal(club.squad_size, 1);
    const events = await db.select().from(schema.gameEvents).where(eq(schema.gameEvents.game_id, game.id));
    assert.equal(events.filter((e) => e.type === "DRAFT_PICK_MADE").length, 1);
  });

  it("spielt einen kompletten Draft bis zu vollen Kadern durch", async () => {
    const { game, clubs, userByClubId } = await startedDraft();
    const totalPicks = clubs.length * DRAFT_SQUAD_SIZE;
    for (let i = 0; i < totalPicks; i++) {
      const result = await makeDraftPick(db, await nextPick(game.id, userByClubId));
      assert.equal(result.ok, true);
    }

    const [row] = await db.select().from(schema.games).where(eq(schema.games.id, game.id));
    assert.equal(row.current_turn_club_id, null);
    const rounds = await db.select().from(schema.draftRounds).where(eq(schema.draftRounds.game_id, game.id));
    assert.equal(rounds.length, totalPicks / 16);
    assert.ok(rounds.every((round) => round.completed));

    for (const club of clubs) {
      const [fresh] = await db.select().from(schema.clubs).where(eq(schema.clubs.id, club.id));
      assert.equal(fresh.squad_size, DRAFT_SQUAD_SIZE);
    }
    const allOwned = await db.select({ player_id: schema.clubPlayers.player_id }).from(schema.clubPlayers).where(inArray(schema.clubPlayers.club_id, clubs.map((c) => c.id)));
    assert.equal(new Set(allOwned.map((p) => p.player_id)).size, totalPicks, "kein Spieler doppelt");

    // After the draft there is nothing more to pick.
    await assert.rejects(
      makeDraftPick(db, { gameId: game.id, clubId: clubs[0].id, userId: clubs[0].clerk_user_id, playerId: allOwned[0].player_id }),
      /Kein aktives Draftboard/,
    );
  });
});
