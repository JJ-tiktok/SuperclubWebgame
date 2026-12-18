import { sql } from "drizzle-orm";
import type { Queryable } from "@/db/client";

export function normalizeSeasonsAtClub(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : 1;
}

export async function incrementPlayerTenureForGame(db: Queryable, gameId: string) {
  await db.execute(sql`select public.increment_club_player_tenure_for_game(${gameId}::uuid)`);
}
