import { and, desc, eq, inArray, ne } from "drizzle-orm";
import type { Queryable } from "@/db/client";
import { players, transactions } from "@/db/schema";
import { getBookingAmount, getBookingDetail, getBookingLabel } from "./account-statement";
import type { AccountEntrySnapshot } from "./types";

const STATEMENT_LIMIT = 60;

export async function loadAccountStatement(db: Queryable, gameId: string, clubId: string): Promise<AccountEntrySnapshot[]> {
  const rows = await db
    .select({ id: transactions.id, amount: transactions.amount, reason: transactions.reason, metadata: transactions.metadata, created_at: transactions.created_at })
    .from(transactions)
    .where(and(eq(transactions.game_id, gameId), eq(transactions.club_id, clubId), ne(transactions.reason, "training")))
    .orderBy(desc(transactions.created_at), desc(transactions.id))
    .limit(STATEMENT_LIMIT);

  const playerIds = [
    ...new Set(
      rows.flatMap((row) => {
        const data = (row.metadata ?? {}) as Record<string, unknown>;
        return [data.target_player_id, data.player_id].filter((id): id is string => typeof id === "string");
      }),
    ),
  ];
  const playerRows = playerIds.length ? await db.select({ id: players.id, name: players.display_name }).from(players).where(inArray(players.id, playerIds)) : [];
  const names = new Map(playerRows.map((row) => [row.id, row.name]));

  return rows
    .map((row) => ({
      id: row.id,
      season_number: Number((row.metadata as { season_number?: number } | null)?.season_number) || null,
      label: getBookingLabel(row.reason),
      detail: getBookingDetail(row, names),
      amount: getBookingAmount(row),
      created_at: row.created_at,
    }))
    .filter((entry) => entry.amount !== 0);
}
