/**
 * Guards the row shapes the app relies on (same as with supabase-js):
 * snake_case keys, numeric as JS number, timestamptz as ISO string.
 */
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

describe("row shapes", () => {
  after(() => pool.end());

  it("liefert snake_case, Zahlen und ISO-Zeitstempel", async () => {
    const [player] = await db.select().from(schema.players).limit(1);
    assert.ok(player, "Seed fehlt: npm run db:seed");
    assert.equal(typeof player.base_stars, "number");
    assert.equal(typeof player.skill_max, "number");
    assert.equal(typeof player.scouting_price, "number");
    assert.match(player.created_at, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    assert.ok(Array.isArray(player.eligible_positions));
  });

  it("schreibt und liest Zeitstempel unverändert", async () => {
    const [game] = await db
      .insert(schema.games)
      .values({ room_code: `SHAPE-${Date.now().toString(36).toUpperCase()}`, host_clerk_user_id: "test", last_saved_at: "2026-06-28T21:24:41.757Z" })
      .returning();
    try {
      assert.equal(game.last_saved_at, "2026-06-28T21:24:41.757Z");
      const [again] = await db.select().from(schema.games).where(eq(schema.games.id, game.id));
      assert.equal(again.last_saved_at, "2026-06-28T21:24:41.757Z");
      assert.equal(typeof again.live_seq, "number");
    } finally {
      await db.delete(schema.games).where(eq(schema.games.id, game.id));
    }
  });
});
