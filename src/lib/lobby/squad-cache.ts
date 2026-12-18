import { eq, inArray } from "drizzle-orm";
import type { Queryable } from "@/db/client";
import { clubPlayers, clubs } from "@/db/schema";

export type SquadStats = { squad_size: number; squad_stars: number };

/**
 * Recomputes the cached squad size and star total on `clubs` from club_players
 * and returns the new values per club.
 */
export async function syncClubSquadCache(db: Queryable, clubIdsInput: string | string[]): Promise<Map<string, SquadStats>> {
  const clubIds = [...new Set((Array.isArray(clubIdsInput) ? clubIdsInput : [clubIdsInput]).filter(Boolean))];
  const stats = new Map<string, SquadStats>();
  if (clubIds.length === 0) {
    return stats;
  }

  const rows = await db
    .select({ club_id: clubPlayers.club_id, current_stars: clubPlayers.current_stars })
    .from(clubPlayers)
    .where(inArray(clubPlayers.club_id, clubIds));

  for (const clubId of clubIds) {
    stats.set(clubId, { squad_size: 0, squad_stars: 0 });
  }
  for (const row of rows) {
    const current = stats.get(row.club_id)!;
    current.squad_size += 1;
    current.squad_stars += Number(row.current_stars ?? 0);
  }

  for (const [clubId, row] of stats) {
    await db.update(clubs).set({ squad_size: row.squad_size, squad_stars: row.squad_stars }).where(eq(clubs.id, clubId));
  }

  return stats;
}
