import { DbDraftTestBoard } from "@/components/draft/DbDraftTestBoard";
import { DRAFT_PLAYER_COLUMNS, mapDbPlayerToPlayerCardData } from "@/lib/lobby/draft";
import type { DraftPlayerRow } from "@/lib/lobby/types";
import { desc, inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import { pick } from "@/db/query-helpers";
import { players } from "@/db/schema";

export const dynamic = "force-dynamic";

export default async function DraftDbTestPage() {
  const result = await loadDraftPlayers();

  return <DbDraftTestBoard result={result} />;
}

async function loadDraftPlayers() {
  try {
    const rows = await getDb()
      .select(pick(players, DRAFT_PLAYER_COLUMNS))
      .from(players)
      .where(inArray(players.visibility, ["public", "room"]))
      .orderBy(desc(players.created_at))
      .limit(300);
    return { ok: true as const, players: (rows as unknown as DraftPlayerRow[]).map(mapDbPlayerToPlayerCardData) };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : String(error) };
  }
}
