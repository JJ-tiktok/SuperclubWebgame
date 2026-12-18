import { getTableColumns, inArray, sql, type Column, type InferSelectModel, type SQL } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import type { Queryable } from "./client";

/**
 * Small helpers for porting supabase-js selects to Drizzle while keeping the
 * row shapes the snapshot types expect.
 */

type ColumnKey<T extends PgTable> = keyof T["_"]["columns"] & string;

/**
 * Column map for `db.select(...)` from a list of column names, checked against
 * the table: `db.select(pick(clubs, ["id", "club_name"])).from(clubs)`.
 */
export function pick<T extends PgTable, K extends ColumnKey<T>>(table: T, keys: readonly K[]): { [P in K]: T["_"]["columns"][P] } {
  const all = getTableColumns(table) as Record<string, Column>;
  const result: Record<string, Column> = {};
  for (const key of keys) {
    const column = all[key];
    if (!column) {
      throw new Error(`Spalte ${key} gibt es nicht.`);
    }
    result[key] = column;
  }
  return result as { [P in K]: T["_"]["columns"][P] };
}

/**
 * Loads the rows a foreign key points to and attaches them under `as`, like a
 * PostgREST embed `player:players(...)`. One extra query for all rows.
 * Rows whose key is null (or points nowhere) get `null`.
 */
export async function embedOne<
  Row extends Record<string, unknown>,
  T extends PgTable,
  K extends ColumnKey<T>,
  As extends string,
>(
  db: Queryable,
  rows: Row[],
  options: { fk: keyof Row & string; as: As; table: T; columns: readonly K[] },
): Promise<Array<Row & { [P in As]: Pick<InferSelectModel<T>, K> | null }>> {
  const ids = [...new Set(rows.map((row): unknown => row[options.fk]).filter((id): id is string => typeof id === "string"))];
  const byId = new Map<string, Pick<InferSelectModel<T>, K>>();
  if (ids.length > 0) {
    const keys = options.columns.includes("id" as K) ? options.columns : [...options.columns, "id" as K];
    const idColumn = (getTableColumns(options.table) as Record<string, Column>).id;
    const related = (await db
      .select(pick(options.table, keys))
      .from(options.table as PgTable)
      .where(inArray(idColumn, ids))) as Array<Record<string, unknown>>;
    const addedId = !options.columns.includes("id" as K);
    for (const item of related) {
      const id = item.id as string;
      if (addedId) {
        delete item.id;
      }
      byId.set(id, item as Pick<InferSelectModel<T>, K>);
    }
  }
  return rows.map((row) => {
    const key = row[options.fk];
    return { ...row, [options.as]: typeof key === "string" ? (byId.get(key) ?? null) : null } as Row & {
      [P in As]: Pick<InferSelectModel<T>, K> | null;
    };
  });
}

/** jsonb containment, like supabase-js `.contains("metadata", { season_number: 3 })`. */
export function jsonbContains(column: Column, value: Record<string, unknown>): SQL {
  return sql`${column} @> ${JSON.stringify(value)}::jsonb`;
}
