/**
 * Runs one SQL file against DATABASE_URL_UNPOOLED from .env.local.
 * Refuses to run against the production branch unless --allow-production is given.
 *
 * Usage: npx tsx scripts/db/run-sql.ts <file.sql> [--allow-production]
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

async function main() {
  loadEnvLocal();
  const file = process.argv[2];
  if (!file) throw new Error("SQL-Datei fehlt");
  if ((process.env.NEON_BRANCH ?? "").toLowerCase() === "production" && !process.argv.includes("--allow-production")) {
    throw new Error("Abbruch: .env.local zeigt auf den production-Branch.");
  }
  const client = new Client({ connectionString: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL });
  await client.connect();
  try {
    const result = await client.query(readFileSync(resolve(process.cwd(), file), "utf8"));
    const results = Array.isArray(result) ? result : [result];
    for (const r of results) {
      if (r.rows?.length) console.log(JSON.stringify(r.rows));
    }
    console.log(`ok: ${file} (${results.length} Statements)`);
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(`FEHLER: ${(error as Error).message}`);
  process.exitCode = 1;
});
