/**
 * Compares tables/columns referenced by supabase-js calls in src/ against the
 * database in DATABASE_URL. Heuristic: reads `.from("t")` followed by
 * `.select("...")`, `.insert({...})`, `.update({...})`, `.eq("col", ...)` etc.
 *
 * Usage: npx tsx scripts/db/check-code-vs-db.ts
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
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

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

/** Top-level column names of a PostgREST select string (embedded resources are skipped). */
function selectColumns(select: string): { columns: string[]; embeds: Array<{ table: string; inner: string }> } {
  const columns: string[] = [];
  const embeds: Array<{ table: string; inner: string }> = [];
  let depth = 0;
  let token = "";
  let innerStart = -1;
  let embedHead = "";
  for (let i = 0; i <= select.length; i += 1) {
    const ch = select[i] ?? ",";
    if (ch === "(") {
      if (depth === 0) {
        embedHead = token.trim();
        innerStart = i + 1;
      }
      depth += 1;
      continue;
    }
    if (ch === ")") {
      depth -= 1;
      if (depth === 0) {
        const head = embedHead.includes(":") ? embedHead.split(":")[1] : embedHead;
        embeds.push({ table: head.split("!")[0].trim(), inner: select.slice(innerStart, i) });
        token = "";
        embedHead = "__embed__";
      }
      continue;
    }
    if (depth > 0) continue;
    if (ch === ",") {
      if (embedHead !== "__embed__") {
        const raw = token.trim();
        if (raw && raw !== "*") {
          const name = (raw.includes(":") ? raw.split(":")[1] : raw).split("::")[0].split("->")[0].trim();
          if (/^[a-z_][a-z0-9_]*$/.test(name)) columns.push(name);
        }
      }
      token = "";
      embedHead = "";
      continue;
    }
    token += ch;
  }
  return { columns, embeds };
}

async function main() {
  loadEnvLocal();
  const client = new Client({ connectionString: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL });
  await client.connect();
  const { rows } = await client.query<{ table_name: string; column_name: string }>(
    "select table_name, column_name from information_schema.columns where table_schema = 'public'",
  );
  await client.end();
  const db = new Map<string, Set<string>>();
  for (const row of rows) {
    if (!db.has(row.table_name)) db.set(row.table_name, new Set());
    db.get(row.table_name)!.add(row.column_name);
  }

  const problems = new Map<string, Set<string>>();
  const report = (key: string, where: string) => {
    if (!problems.has(key)) problems.set(key, new Set());
    problems.get(key)!.add(where);
  };
  const checkSelect = (table: string, select: string, where: string) => {
    const cols = db.get(table);
    if (!cols) return report(`table ${table}`, where);
    const parsed = selectColumns(select);
    for (const c of parsed.columns) if (!cols.has(c)) report(`column ${table}.${c}`, where);
    for (const e of parsed.embeds) if (db.has(e.table)) checkSelect(e.table, e.inner, where);
  };

  let checked = 0;
  let skipped = 0;
  const files = walk(resolve(process.cwd(), "src"));
  // Select-list constants like `const DRAFT_PLAYER_SELECT = "id, ..."` (string, template or "a" + "b").
  const selectConstants = new Map<string, string>();
  for (const file of files) {
    const src = readFileSync(file, "utf8");
    const constRe = /const ([A-Z_]+) =\s*((?:(["`])[\s\S]*?\3\s*\+?\s*)+)[;\n]/g;
    let c: RegExpExecArray | null;
    while ((c = constRe.exec(src))) {
      const parts = [...c[2].matchAll(/(["`])([\s\S]*?)\1/g)].map((p) => p[2]);
      const value = parts.join("");
      if (!value.includes("${") && /[a-z_]/.test(value)) selectConstants.set(c[1], value);
    }
  }
  for (const file of files) {
    const src = readFileSync(file, "utf8");
    const re = /\.from\("([a-z_]+)"\)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(src))) {
      const table = m[1];
      const line = src.slice(0, m.index).split("\n").length;
      const where = `${file.replace(process.cwd() + "\\", "").replace(/\\/g, "/")}:${line}`;
      if (!db.has(table)) {
        report(`table ${table}`, where);
        continue;
      }
      // Look at the chain until the next .from( or 1500 chars.
      const rest = src.slice(m.index + m[0].length, m.index + 1500);
      const chain = rest.split(/\.from\(/)[0];
      const sel = /\.select\(\s*(["`])([\s\S]*?)\1/.exec(chain);
      const selConst = /\.select\(\s*([A-Z_]+)\s*[,)]/.exec(chain);
      if (sel && !sel[2].includes("${")) {
        checked += 1;
        checkSelect(table, sel[2], where);
      } else if (selConst && selectConstants.has(selConst[1])) {
        checked += 1;
        checkSelect(table, selectConstants.get(selConst[1])!, where);
      } else if (/\.select\(/.test(chain)) {
        skipped += 1;
        report(`unchecked select ${table}`, where);
      }
      const filterRe = /\.(?:eq|neq|in|is|gt|gte|lt|lte|order|not|contains|ilike|like)\(\s*"([a-z_]+)"/g;
      let f: RegExpExecArray | null;
      while ((f = filterRe.exec(chain))) {
        if (!db.get(table)!.has(f[1])) report(`column ${table}.${f[1]} (filter)`, where);
      }
    }
  }

  for (const [key, wheres] of [...problems.entries()].sort()) {
    console.log(`${key}  <- ${[...wheres].slice(0, 3).join(", ")}${wheres.size > 3 ? ` (+${wheres.size - 3})` : ""}`);
  }
  console.log(`select geprüft: ${checked}, nicht prüfbar (Konstanten): ${skipped}`);
  console.log(`${problems.size} Abweichungen, ${db.size} Tabellen in der DB`);
}

void main();
