/** Lobby flow against a real Neon branch (never production). */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { after, describe, it } from "node:test";
import { neonConfig, Pool } from "@neondatabase/serverless";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
import type { Database } from "../../src/db/client";
import * as relations from "../../src/db/relations";
import * as schema from "../../src/db/schema";
import { CLUB_TEMPLATES } from "../../src/lib/lobby/club-templates";
import type { ClubSelection } from "../../src/lib/lobby/custom-clubs";
import {
  chooseLobbyPhilosophy,
  createLobbyGame,
  joinLobbyGame,
  saveLobbyGame,
  setLobbyClubReady,
  startLobbyGame,
} from "../../src/lib/lobby/lobby-server";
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

const host = { userId: "test-host", displayName: "Host", imageUrl: null };
const guest = { userId: "test-guest", displayName: "Gast", imageUrl: null };
const custom = (club_name: string): ClubSelection => ({ kind: "custom", club_name, club_color: "#22aa44" });
const template = (index: number): ClubSelection => ({ kind: "template", template: CLUB_TEMPLATES[index] });
const createdGameIds: string[] = [];

async function newLobby(clubSelection: ClubSelection = custom("Host FC")) {
  const game = await createLobbyGame(db, { user: host, settings: { ...DEFAULT_LOBBY_SETTINGS }, clubSelection });
  createdGameIds.push(game.id);
  return game;
}

describe("lobby", () => {
  after(async () => {
    if (createdGameIds.length) await db.delete(schema.games).where(inArray(schema.games.id, createdGameIds));
    await pool.end();
  });

  it("legt Spiel, Host-Club, Mitgliedschaft und Speicherpunkt zusammen an", async () => {
    const game = await newLobby();
    assert.match(game.room_code, /^[A-Z]{3}-\d{2}$/);
    const clubs = await db.select().from(schema.clubs).where(eq(schema.clubs.game_id, game.id));
    const members = await db.select().from(schema.gameMembers).where(eq(schema.gameMembers.game_id, game.id));
    const saves = await db.select().from(schema.gameSaves).where(eq(schema.gameSaves.game_id, game.id));
    assert.equal(clubs.length, 1);
    assert.equal(clubs[0].money, DEFAULT_LOBBY_SETTINGS.starting_money);
    assert.deepEqual(members.map((m) => [m.clerk_user_id, m.is_host]), [["test-host", true]]);
    assert.equal(saves.length, 1);
  });

  it("vergibt einen Verein nur einmal, auch bei gleichzeitigem Beitritt", async () => {
    const game = await newLobby();
    const others = Array.from({ length: 4 }, (_, i) => ({ userId: `test-racer-${i}`, displayName: `R${i}`, imageUrl: null }));
    const results = await Promise.all(
      others.map((user) => joinLobbyGame(db, { roomCode: game.room_code, user, clubSelection: template(0) })),
    );
    assert.equal(results.filter((r) => r.ok).length, 1);
    assert.ok(results.some((r) => !r.ok && r.error.includes("bereits vergeben")));
    const clubs = await db.select().from(schema.clubs).where(eq(schema.clubs.game_id, game.id));
    assert.equal(clubs.length, 2);
  });

  it("lehnt unbekannte Room-Codes und vergebene Namen ab", async () => {
    const game = await newLobby(custom("Gleicher Name"));
    const unknown = await joinLobbyGame(db, { roomCode: "ZZZ-00", user: guest, clubSelection: custom("X") });
    assert.deepEqual(unknown, { ok: false, error: "Dieser Room-Code existiert nicht." });
    const taken = await joinLobbyGame(db, { roomCode: game.room_code, user: guest, clubSelection: custom("Gleicher Name") });
    assert.equal(taken.ok, false);
  });

  it("speichert die Philosophie nur einmal", async () => {
    const game = await newLobby();
    const [first, second] = await Promise.all([
      chooseLobbyPhilosophy(db, game.id, host.userId, "talentschmiede").catch((e: Error) => e),
      chooseLobbyPhilosophy(db, game.id, host.userId, "transfergenie").catch((e: Error) => e),
    ]);
    const failures = [first, second].filter((r) => r instanceof Error);
    assert.equal(failures.length, 1);
    assert.match((failures[0] as Error).message, /bereits gewaehlt/);
  });

  it("startet das Spiel bei Doppelklick genau einmal mit einer Draft-Runde", async () => {
    const game = await newLobby();
    await joinLobbyGame(db, { roomCode: game.room_code, user: guest, clubSelection: custom("Gast FC") });
    for (const user of [host, guest]) {
      await chooseLobbyPhilosophy(db, game.id, user.userId, "talentschmiede");
      await setLobbyClubReady(db, game.id, user.userId, true);
    }

    const notHost = await startLobbyGame(db, game.id, guest.userId);
    assert.equal(notHost.ok, false);

    const results = await Promise.all([1, 2, 3].map(() => startLobbyGame(db, game.id, host.userId)));
    assert.equal(results.filter((r) => r.ok).length, 1);

    const [row] = await db.select().from(schema.games).where(eq(schema.games.id, game.id));
    const rounds = await db.select().from(schema.draftRounds).where(eq(schema.draftRounds.game_id, game.id));
    assert.equal(row.phase, "draft");
    assert.equal(rounds.length, 1);
    assert.equal(rounds[0].board_player_ids.length, 16);
    assert.equal(row.current_turn_club_id, rounds[0].pick_order_club_ids[0]);
  });

  it("erlaubt manuelles Speichern nur dem Host", async () => {
    const game = await newLobby();
    assert.equal((await saveLobbyGame(db, game.id, guest.userId)).ok, false);
    assert.equal((await saveLobbyGame(db, game.id, host.userId)).ok, true);
    const [row] = await db.select().from(schema.games).where(eq(schema.games.id, game.id));
    assert.equal(row.save_version, 2);
  });
});
