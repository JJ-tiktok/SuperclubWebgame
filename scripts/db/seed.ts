/**
 * Loads db/seed/catalog.json (static catalogs: club templates, CPU teams,
 * cards, sponsors, staff, players) into the database in .env.local.
 * Idempotent: existing rows (same id) are left untouched. Runs in one
 * transaction, so a failure leaves the database unchanged.
 *
 * Usage: npx tsx scripts/db/seed.ts [--allow-production]
 */
import { readFileSync } from "node:fs";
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

const TABLE_ORDER = [
  "club_templates",
  "cpu_teams",
  "cpu_lineups",
  "continental_cpu_teams",
  "continental_cpu_lineups",
  "staff_cards",
  "game_changer_cards",
  "sponsor_deals",
  "players",
];

async function main() {
  loadEnvLocal();
  if ((process.env.NEON_BRANCH ?? "").toLowerCase() === "production" && !process.argv.includes("--allow-production")) {
    throw new Error("Abbruch: .env.local zeigt auf den production-Branch (mit --allow-production bewusst freigeben).");
  }
  const catalog = JSON.parse(readFileSync(resolve(process.cwd(), "db/seed/catalog.json"), "utf8")) as Record<string, Record<string, unknown>[]>;
  const client = new Client({ connectionString: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query("begin");
    for (const table of TABLE_ORDER) {
      const rows = catalog[table] ?? [];
      const { rows: cols } = await client.query<{ column_name: string; data_type: string; udt_name: string }>(
        "select column_name, data_type, udt_name from information_schema.columns where table_schema = 'public' and table_name = $1",
        [table],
      );
      const types = new Map(cols.map((c) => [c.column_name, c]));
      let inserted = 0;
      for (const row of rows) {
        const keys = Object.keys(row).filter((k) => types.has(k));
        const values = keys.map((k) => {
          const v = row[k];
          const t = types.get(k)!;
          // jsonb needs a JSON string; arrays of enums/uuids are passed as JS arrays.
          return t.data_type === "jsonb" || t.data_type === "json" ? (v === null ? null : JSON.stringify(v)) : v;
        });
        const sql = `insert into public.${table} (${keys.map((k) => `"${k}"`).join(", ")})
                     values (${keys.map((k, i) => {
                       const t = types.get(k)!;
                       return t.data_type === "ARRAY" ? `$${i + 1}::${t.udt_name.slice(1)}[]` : `$${i + 1}`;
                     }).join(", ")})
                     on conflict do nothing`;
        const result = await client.query(sql, values);
        inserted += result.rowCount ?? 0;
      }
      console.log(`${table.padEnd(24)} ${inserted}/${rows.length} eingefuegt`);
    }
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(`FEHLER: ${(error as Error).message}`);
  process.exitCode = 1;
});
