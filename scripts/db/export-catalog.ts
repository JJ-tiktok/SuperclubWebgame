/**
 * Exports the static catalog tables (no savegame data) from the database in
 * .env.local to db/seed/catalog.json. Optionally merges player rows from a
 * Supabase JSON export (e.g. supabase/auszug_playerdatabse.json): academy
 * (youth) players are skipped, because those belong to a savegame.
 *
 * Usage: npx tsx scripts/db/export-catalog.ts [--players-json <file>]
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Client } from "pg";

function loadEnvLocal() {
  const raw = readFileSync(resolve(process.cwd(), ".env.local"), "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const idx = line.indexOf("=");
    if (idx <= 0 || line.trim().startsWith("#")) continue;
    const key = line.slice(0, idx).trim();
    if (!(key in process.env)) process.env[key] = line.slice(idx + 1).trim().replace(/^"(.*)"$/, "$1");
  }
}

// Insert order respects foreign keys between catalog tables.
export const CATALOG_TABLES = [
  "club_templates",
  "cpu_teams",
  "cpu_lineups",
  "continental_cpu_teams",
  "continental_cpu_lineups",
  "staff_cards",
  "game_changer_cards",
  "sponsor_deals",
  "players",
] as const;

async function main() {
  loadEnvLocal();
  const client = new Client({ connectionString: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL });
  await client.connect();
  const catalog: Record<string, Record<string, unknown>[]> = {};
  for (const table of CATALOG_TABLES) {
    const { rows } = await client.query(`select * from public.${table} order by 1`);
    catalog[table] = rows;
  }

  const jsonIdx = process.argv.indexOf("--players-json");
  if (jsonIdx > 0) {
    const { rows: cols } = await client.query<{ column_name: string }>(
      "select column_name from information_schema.columns where table_schema = 'public' and table_name = 'players'",
    );
    const known = new Set(cols.map((c) => c.column_name));
    const existingKeys = new Set(catalog.players.map((p) => String(p.content_key)));
    const imported = (JSON.parse(readFileSync(resolve(process.cwd(), process.argv[jsonIdx + 1]), "utf8")) as Record<string, unknown>[])
      .filter((p) => String(p.region ?? "").toLowerCase() !== "academy" && !existingKeys.has(String(p.content_key)))
      .map((p) => Object.fromEntries(Object.entries(p).filter(([k]) => known.has(k))));
    catalog.players.push(...imported);
    console.log(`+ ${imported.length} Spieler aus ${process.argv[jsonIdx + 1]}`);
  }
  await client.end();

  mkdirSync(resolve(process.cwd(), "db/seed"), { recursive: true });
  writeFileSync(resolve(process.cwd(), "db/seed/catalog.json"), JSON.stringify(catalog, null, 2) + "\n");
  for (const table of CATALOG_TABLES) console.log(`${table.padEnd(24)} ${catalog[table].length}`);
}

void main();
