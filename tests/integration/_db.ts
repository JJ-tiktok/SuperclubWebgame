/** Shared setup for DB tests: a pool on the Neon branch from .env.local (never production). */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { neonConfig, Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
import type { Database } from "../../src/db/client";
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

export function openTestDb() {
  neonConfig.webSocketConstructor = ws;
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 6 });
  const db = drizzle({ client: pool, schema: { ...schema, ...relations } }) as unknown as Database;
  return { db, pool };
}
