import type { Queryable } from "@/db/client";
import { appendGameEvent } from "@/db/game-tx";
import type { GameEventType } from "@/lib/lobby/types";

/** Appends a live event (next per-game sequence number) for realtime sync. */
export async function emitGameEvent(
  db: Queryable,
  params: {
    actorClerkUserId?: string | null;
    gameId: string;
    payload?: Record<string, unknown>;
    type: GameEventType;
  },
) {
  await appendGameEvent(db, {
    gameId: params.gameId,
    type: params.type,
    actorClerkUserId: params.actorClerkUserId ?? null,
    payload: params.payload ?? {},
  });
}
