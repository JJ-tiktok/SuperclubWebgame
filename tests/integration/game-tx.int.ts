/**
 * Integration tests for src/db/game-tx.ts against a real Neon/Postgres branch.
 * Run with `npm run test:db`; needs DATABASE_URL in .env.local pointing at a
 * NON-production branch (the tests create and delete their own game).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { after, before, describe, it } from "node:test";
import { neonConfig, Pool } from "@neondatabase/serverless";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
import type { Database } from "../../src/db/client";
import { adjustClubMoney, appendGameEvent, GameNotFoundError, InsufficientFundsError, withGameTx } from "../../src/db/game-tx";
import * as relations from "../../src/db/relations";
import * as schema from "../../src/db/schema";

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
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
const db = drizzle({ client: pool, schema: { ...schema, ...relations } }) as unknown as Database;

let gameId = "";
let clubId = "";

async function money() {
  const [row] = await db.select({ money: schema.clubs.money }).from(schema.clubs).where(eq(schema.clubs.id, clubId));
  return Number(row.money);
}

describe("game-tx", () => {
  before(async () => {
    const [game] = await db
      .insert(schema.games)
      .values({ room_code: `TEST-${Date.now().toString(36).toUpperCase()}`, host_clerk_user_id: "test-host" })
      .returning({ id: schema.games.id });
    gameId = game.id;
    const [club] = await db
      .insert(schema.clubs)
      .values({ game_id: gameId, clerk_user_id: "test-host", club_name: "Test FC", manager_name: "Test", money: 0 })
      .returning({ id: schema.clubs.id });
    clubId = club.id;
  });

  after(async () => {
    if (gameId) await db.delete(schema.games).where(eq(schema.games.id, gameId));
    await pool.end();
  });

  it("verliert bei 20 gleichzeitigen Buchungen keinen Betrag", async () => {
    await Promise.all(
      Array.from({ length: 20 }, () =>
        withGameTx(db, gameId, (tx) => adjustClubMoney(tx, { gameId, clubId, delta: 1_000, reason: "test_income" })),
      ),
    );
    assert.equal(await money(), 20_000);
    const booked = await db.select().from(schema.transactions).where(eq(schema.transactions.club_id, clubId));
    assert.equal(booked.length, 20);
  });

  it("lässt das Konto nicht ins Minus laufen, auch nicht gleichzeitig", async () => {
    // 20.000 auf dem Konto, 5 gleichzeitige Ausgaben à 6.000: genau 3 dürfen durch.
    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () =>
        withGameTx(db, gameId, (tx) => adjustClubMoney(tx, { gameId, clubId, delta: -6_000, reason: "test_spend" })),
      ),
    );
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 3);
    for (const r of results) {
      if (r.status === "rejected") assert.ok(r.reason instanceof InsufficientFundsError);
    }
    assert.equal(await money(), 2_000);
  });

  it("speichert nichts, wenn die Aktion mittendrin scheitert", async () => {
    let afterCommitRan = false;
    await assert.rejects(
      withGameTx(db, gameId, async (tx, ctx) => {
        ctx.afterCommit(() => {
          afterCommitRan = true;
        });
        await adjustClubMoney(tx, { gameId, clubId, delta: 50_000, reason: "test_rollback" });
        throw new Error("Abbruch mitten in der Aktion");
      }),
      /Abbruch/,
    );
    assert.equal(await money(), 2_000);
    assert.equal(afterCommitRan, false);
  });

  it("vergibt Event-Nummern lückenlos, auch bei gleichzeitigen Aktionen", async () => {
    const events = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        withGameTx(db, gameId, (tx) => appendGameEvent(tx, { gameId, type: "TEST_EVENT", payload: { i } })),
      ),
    );
    const seqs = events.map((e) => e.seq).sort((a, b) => a - b);
    assert.deepEqual(seqs, Array.from({ length: 10 }, (_, i) => seqs[0] + i));
  });

  it("meldet ein unbekanntes Spiel als Fehler", async () => {
    await assert.rejects(
      withGameTx(db, "00000000-0000-0000-0000-000000000000", async () => "nie"),
      (error) => error instanceof GameNotFoundError,
    );
  });
});
