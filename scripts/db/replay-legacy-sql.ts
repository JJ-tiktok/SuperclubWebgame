/**
 * Replays the legacy Supabase SQL (schema.sql + *_upgrade.sql + seeds) against
 * a Neon dev branch, in the order the files were added to Git.
 *
 * Supabase-only objects (auth.jwt, realtime.*, anon/authenticated/service_role,
 * supabase_realtime publication) are created as throwaway shims first, so the
 * legacy files run unchanged. The result is introspected afterwards to build the
 * clean baseline; the shims are not part of that baseline.
 *
 * Usage: npx tsx scripts/db/replay-legacy-sql.ts [--reset]
 * Requires DATABASE_URL_UNPOOLED (or DATABASE_URL) in .env.local, pointing at a
 * NON-production branch.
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
    const value = line.slice(idx + 1).trim().replace(/^"(.*)"$/, "$1");
    if (!(key in process.env)) process.env[key] = value;
  }
}

// Order reconstructed from `git log --diff-filter=A` (oldest first).
// Files added in the same commit are ordered by dependency.
export const LEGACY_SQL_ORDER = [
  "schema.sql",
  "save_state_upgrade.sql",
  "season_matchday_upgrade.sql",
  "scouting_phase_upgrade.sql",
  "deadline_day_upgrade.sql",
  "season_finance_upgrade.sql",
  "staff_system_upgrade.sql",
  "realtime_publication_upgrade.sql",
  "pvp_lineup_power_upgrade.sql",
  "game_changer_v2_upgrade.sql",
  "seeds/game_changer_cards.sql",
  "phase_consolidation_upgrade.sql",
  "offseason_capacity_snapshot.sql",
  "game_changer_cards_v3_upgrade.sql",
  "seeds/game_changer_cards_v3.sql",
  "captain_boost_upgrade.sql",
  "game_changer_cards_v4_upgrade.sql",
  "seeds/game_changer_cards_v4.sql",
  "cpu_teams_strength_upgrade.sql",
  "champions_league_upgrade.sql",
  "continental_cpu_catalog_expand.sql",
  "manager_transfers_upgrade.sql",
  "live_events_upgrade.sql",
  "realtime_draft_rounds_upgrade.sql",
  "sponsoring_upgrade.sql",
  "seeds/sponsor_deals.sql",
  "player_archetypes_upgrade.sql",
  "game_settings_feature_flags.sql",
  "endgame_facilities_upgrade.sql",
  "performance_hotfix_indexes.sql",
  "club_player_custom_names_upgrade.sql",
  "custom_clubs_upgrade.sql",
  "transfer_counteroffers_upgrade.sql",
  "continental_cup_rework.sql",
  "auto_cleanup_upgrade.sql",
  "realtime_broadcast_upgrade.sql",
  "realtime_publication_reduce.sql",
  "hall_of_fame_upgrade.sql",
  "player_tenure_upgrade.sql",
  "prestige_system_upgrade.sql",
  "manager_score_human_only_upgrade.sql",
  "poach_requests_upgrade.sql",
  "last_place_manager_upgrade.sql",
  "../scripts/db/legacy-drift.sql",
  "market_player_pool_expand.sql",
  "is_game_member_rls_fix.sql",
];

const SUPABASE_SHIMS = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin; end if;
end $$;
create schema if not exists auth;
create or replace function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
create schema if not exists realtime;
create table if not exists realtime.messages (id bigserial primary key, topic text, extension text, payload jsonb, event text, private boolean, inserted_at timestamptz default now());
create or replace function realtime.topic() returns text language sql stable as $$ select ''::text $$;
create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as $$ select $$;
do $$ begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
end $$;
`;

async function main() {
  loadEnvLocal();
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL(_UNPOOLED) fehlt in .env.local");
  if ((process.env.NEON_BRANCH ?? "").toLowerCase() === "production") {
    throw new Error("Abbruch: .env.local zeigt auf den production-Branch.");
  }

  const client = new Client({ connectionString: url });
  await client.connect();

  if (process.argv.includes("--reset")) {
    await client.query(`
      drop schema if exists public cascade; create schema public;
      drop schema if exists private cascade;
      drop schema if exists auth cascade;
      drop schema if exists realtime cascade;
      drop publication if exists supabase_realtime;
    `);
    console.log("reset done");
  }

  await client.query(SUPABASE_SHIMS);

  // The legacy files were edited over time and are not consistently ordered
  // (schema.sql references tables it creates later). Run statement by statement
  // and retry failures in further passes until nothing changes anymore.
  let pending = LEGACY_SQL_ORDER.flatMap((file) =>
    splitSqlStatements(readFileSync(resolve(process.cwd(), "supabase", file), "utf8")).map((sql, index) => ({ file, index, sql })),
  );
  console.log(`${pending.length} Statements`);

  for (let pass = 1; pending.length > 0; pass += 1) {
    const failures: Array<(typeof pending)[number] & { message: string }> = [];
    for (const statement of pending) {
      try {
        await client.query(statement.sql);
      } catch (error) {
        failures.push({ ...statement, message: (error as Error).message });
      }
    }
    console.log(`pass ${pass}: ${pending.length - failures.length} ok, ${failures.length} offen`);
    if (failures.length === pending.length) {
      for (const failure of failures) {
        console.log(`FAIL  ${failure.file}#${failure.index}: ${failure.message}\n      ${failure.sql.replace(/\s+/g, " ").slice(0, 160)}`);
      }
      break;
    }
    pending = failures;
  }

  await client.end();
  process.exitCode = pending.length ? 1 : 0;
}

/** Splits SQL into statements, respecting quotes, dollar-quoted bodies and comments. */
export function splitSqlStatements(sql: string): string[] {
  const statements: string[] = [];
  let current = "";
  let i = 0;
  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (ch === "-" && next === "-") {
      const end = sql.indexOf("\n", i);
      i = end === -1 ? sql.length : end + 1;
      current += "\n";
      continue;
    }
    if (ch === "/" && next === "*") {
      const end = sql.indexOf("*/", i + 2);
      i = end === -1 ? sql.length : end + 2;
      continue;
    }
    if (ch === "'" || ch === '"') {
      let j = i + 1;
      while (j < sql.length) {
        if (sql[j] === ch && sql[j + 1] === ch) j += 2;
        else if (sql[j] === ch) break;
        else j += 1;
      }
      current += sql.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    if (ch === "$") {
      const tag = /^\$[A-Za-z_]*\$/.exec(sql.slice(i))?.[0];
      if (tag) {
        const end = sql.indexOf(tag, i + tag.length);
        const stop = end === -1 ? sql.length : end + tag.length;
        current += sql.slice(i, stop);
        i = stop;
        continue;
      }
    }
    if (ch === ";") {
      if (current.trim()) statements.push(current.trim());
      current = "";
      i += 1;
      continue;
    }
    current += ch;
    i += 1;
  }
  if (current.trim()) statements.push(current.trim());
  return statements;
}

void main();
