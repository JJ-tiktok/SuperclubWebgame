import { and, desc, eq, gt, sql } from "drizzle-orm";
import type { Database, Queryable } from "@/db/client";
import { appendGameEvent } from "@/db/game-tx";
import { gameChatMessages, gameMembers } from "@/db/schema";
import { CHAT_HISTORY_LIMIT } from "./game-events";
import type { ChatMessageSnapshot } from "./types";

export const CHAT_MAX_LENGTH = 500;
/** At most this many messages per player in the last minute. */
const CHAT_RATE_LIMIT_PER_MINUTE = 20;

export type PostChatResult = { ok: true; message: ChatMessageSnapshot } | { ok: false; error: string };

function toSnapshot(row: { id: string; clerk_user_id: string; body: string; created_at: string | Date }): ChatMessageSnapshot {
  return { ...row, created_at: new Date(row.created_at).toISOString() };
}

export async function loadChatMessages(db: Queryable, gameId: string): Promise<ChatMessageSnapshot[]> {
  const rows = await db
    .select({ id: gameChatMessages.id, clerk_user_id: gameChatMessages.clerk_user_id, body: gameChatMessages.body, created_at: gameChatMessages.created_at })
    .from(gameChatMessages)
    .where(eq(gameChatMessages.game_id, gameId))
    .orderBy(desc(gameChatMessages.created_at))
    .limit(CHAT_HISTORY_LIMIT);
  return rows.reverse().map(toSnapshot);
}

/** Posts a chat message (or a single emoji reaction) and sends it live to everybody in the game. */
export async function postChatMessage(
  db: Database,
  params: { gameId: string; userId: string; body: string },
): Promise<PostChatResult> {
  const body = params.body.trim().replace(/\s+/g, " ").slice(0, CHAT_MAX_LENGTH);
  if (!body) {
    return { ok: false, error: "Leere Nachricht." };
  }
  return db.transaction(async (tx) => {
    const [member] = await tx
      .select({ id: gameMembers.id })
      .from(gameMembers)
      .where(and(eq(gameMembers.game_id, params.gameId), eq(gameMembers.clerk_user_id, params.userId)));
    if (!member) {
      return { ok: false, error: "Du bist nicht in diesem Spiel." };
    }
    const [recent] = await tx
      .select({ count: sql<number>`count(*)`.mapWith(Number) })
      .from(gameChatMessages)
      .where(
        and(
          eq(gameChatMessages.game_id, params.gameId),
          eq(gameChatMessages.clerk_user_id, params.userId),
          gt(gameChatMessages.created_at, sql`now() - interval '1 minute'`),
        ),
      );
    if ((recent?.count ?? 0) >= CHAT_RATE_LIMIT_PER_MINUTE) {
      return { ok: false, error: "Langsamer bitte, kurz durchatmen." };
    }
    const [row] = await tx
      .insert(gameChatMessages)
      .values({ game_id: params.gameId, clerk_user_id: params.userId, body })
      .returning({ id: gameChatMessages.id, clerk_user_id: gameChatMessages.clerk_user_id, body: gameChatMessages.body, created_at: gameChatMessages.created_at });
    const message = toSnapshot(row);
    await appendGameEvent(tx, { gameId: params.gameId, type: "CHAT_MESSAGE_POSTED", actorClerkUserId: params.userId, payload: { message } });
    return { ok: true, message };
  });
}
