import { and, eq, sql } from "drizzle-orm";
import type { Queryable } from "@/db/client";
import { fixtures } from "@/db/schema";

/**
 * Staff heals (Mira, effect injury_heal_manual) are limited per matchday. The
 * window is the current season plus the last matchday played in this game;
 * it changes as soon as the next matchday is played.
 */
export function staffHealWindowKey(seasonNumber: number, completedMatchday: number): string {
  return `${seasonNumber}:${completedMatchday}`;
}

export async function getStaffHealWindow(db: Queryable, gameId: string, seasonNumber: number): Promise<string> {
  const [row] = await db
    .select({ matchday: sql<number>`coalesce(max(${fixtures.matchday}), 0)`.mapWith(Number) })
    .from(fixtures)
    .where(and(eq(fixtures.game_id, gameId), eq(fixtures.season_number, seasonNumber), eq(fixtures.status, "completed")));
  return staffHealWindowKey(seasonNumber, row?.matchday ?? 0);
}

export function getStaffHealsPerMatchday(effects: ReadonlyArray<Record<string, unknown>>): number {
  return effects
    .filter((effect) => effect.type === "injury_heal_manual")
    .reduce((sum, effect) => sum + Math.max(0, Number(effect.perMatchday ?? 0) || 0), 0);
}

export function getStaffHealsRemaining(
  perMatchday: number,
  usedWindow: string | null | undefined,
  used: number | null | undefined,
  currentWindow: string,
): number {
  const usedNow = usedWindow === currentWindow ? Math.max(0, used ?? 0) : 0;
  return Math.max(0, perMatchday - usedNow);
}
