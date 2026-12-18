/**
 * Prints a normalized description of the public schema (columns, constraints,
 * indexes, enums, functions, triggers) as JSON, so two databases can be diffed.
 *
 * Usage: npx tsx scripts/db/schema-fingerprint.ts > out.json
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

const QUERIES: Record<string, string> = {
  columns: `select table_name || '.' || column_name as k,
              concat_ws(' | ', udt_name, is_nullable, coalesce(column_default, ''), coalesce(character_maximum_length::text, ''), coalesce(numeric_precision::text, ''), coalesce(numeric_scale::text, '')) as v
            from information_schema.columns where table_schema = 'public'`,
  // Constraint names differ between generators; key by table + definition.
  constraints: `select conrelid::regclass::text || ' ' || contype::text || ' ' || regexp_replace(pg_get_constraintdef(oid), '\\s+', ' ', 'g') as k, '' as v
                from pg_constraint where connamespace = 'public'::regnamespace and contype in ('p','u','f','c')`,
  indexes: `select tablename || ' ' || regexp_replace(regexp_replace(indexdef, '^CREATE (UNIQUE )?INDEX \\S+ ON ', 'CREATE \\1INDEX ON '), '\\s+', ' ', 'g') as k, '' as v
            from pg_indexes where schemaname = 'public'`,
  enums: `select t.typname as k, string_agg(e.enumlabel, ',' order by e.enumsortorder) as v
          from pg_type t join pg_enum e on e.enumtypid = t.oid join pg_namespace n on n.oid = t.typnamespace
          where n.nspname = 'public' group by t.typname`,
  functions: `select n.nspname || '.' || p.proname as k, md5(regexp_replace(p.prosrc, '\\s+', ' ', 'g')) as v
              from pg_proc p join pg_namespace n on n.oid = p.pronamespace
              left join pg_depend d on d.objid = p.oid and d.deptype = 'e'
              where n.nspname in ('public','private') and d.objid is null`,
  triggers: `select c.relname || '.' || t.tgname as k, regexp_replace(pg_get_triggerdef(t.oid), '\\s+', ' ', 'g') as v
             from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
             where n.nspname = 'public' and not t.tgisinternal`,
};

async function main() {
  loadEnvLocal();
  const client = new Client({ connectionString: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL });
  await client.connect();
  const out: Record<string, Record<string, string>> = {};
  for (const [name, sql] of Object.entries(QUERIES)) {
    const { rows } = await client.query<{ k: string; v: string }>(sql);
    out[name] = Object.fromEntries(rows.map((r) => [r.k, r.v]).sort(([a], [b]) => a.localeCompare(b)));
  }
  await client.end();
  process.stdout.write(JSON.stringify(out, null, 2));
}

void main();
