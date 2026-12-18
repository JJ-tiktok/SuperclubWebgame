// One-off transform of the introspected Drizzle schema so query results have
// the same shape the app used with supabase-js:
//  - property names = column names (snake_case), e.g. row.club_name
//  - numeric columns as JS numbers (PostgREST returned numbers)
//  - timestamptz as ISO strings (PostgREST format), via the custom `timestamptz` type
// Usage: node scripts/db/rekey-schema.mjs
import { readFileSync, writeFileSync } from "node:fs";

const schemaPath = "src/db/schema.ts";
const relationsPath = "src/db/relations.ts";
let schema = readFileSync(schemaPath, "utf8");
let relations = readFileSync(relationsPath, "utf8");

// 1. Collect camelCase -> column name from `camelKey: type("column_name"...`.
const map = new Map();
for (const m of schema.matchAll(/^\t([a-zA-Z0-9]+): ([a-zA-Z]+)\("([a-z0-9_]+)"(, )?/gm)) {
  if (m[1] !== m[3]) map.set(m[1], m[3]);
}

// 2. Column definitions: `clubId: uuid("club_id")` -> `club_id: uuid()`, options kept.
schema = schema.replace(/^\t([a-zA-Z0-9]+): ([a-zA-Z]+)\("([a-z0-9_]+)"(, )?/gm, (_all, _key, type, col, comma) =>
  comma ? `\t${col}: ${type}(` : `\t${col}: ${type}(`,
);

// 3. References to columns: table.clubId, clubs.clubId, ...
const rename = (src) => src.replace(/\.([a-zA-Z0-9]+)\b/g, (all, key) => (map.has(key) ? `.${map.get(key)}` : all));
schema = rename(schema);
relations = rename(relations);

// 4. numeric -> JS number.
schema = schema.replace(/numeric\(\{ precision: (\d+), scale:\s+(\d+) \}\)/g, "numeric({ precision: $1, scale: $2, mode: \"number\" })");
schema = schema.replace(/numeric\(\)/g, 'numeric({ mode: "number" })');

// 5. timestamptz as ISO string.
schema = schema.replace(/timestamp\(\{ withTimezone: true, mode: 'string' \}\)/g, "timestamptz()");
if (!schema.includes('from "./column-types"')) {
  schema = schema.replace('import { sql } from "drizzle-orm"', 'import { sql } from "drizzle-orm"\nimport { timestamptz } from "./column-types"');
}

writeFileSync(schemaPath, schema);
writeFileSync(relationsPath, relations);
console.log(`renamed ${map.size} column keys`);
const leftovers = schema.match(/timestamp\(|mode: 'string'/g);
if (leftovers) console.log("WARN leftovers:", leftovers.length);
