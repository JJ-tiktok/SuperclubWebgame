import { sql } from "drizzle-orm";
import type { Queryable } from "@/db/client";

/**
 * Prunes non-rule-critical live/UI history (old game_events, surplus match_news)
 * for a single savegame to keep long sessions responsive.
 *
 * Best-effort: never throws, so it is safe to call right before a redirect in a
 * server action.
 */
export async function cleanupGameHistory(
  db: Queryable,
  gameId: string,
  options?: { keepEvents?: number; keepMatchNews?: number },
): Promise<void> {
  try {
    await db.execute(
      sql`select public.run_game_history_cleanup(${gameId}::uuid, ${options?.keepEvents ?? 1000}, ${options?.keepMatchNews ?? 50})`,
    );
  } catch (error) {
    console.warn(`[cleanup-history] game=${gameId} threw: ${error instanceof Error ? error.message : String(error)}`);
  }
}
