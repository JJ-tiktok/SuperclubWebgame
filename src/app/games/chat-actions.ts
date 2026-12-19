"use server";

import { auth } from "@clerk/nextjs/server";
import { getDb } from "@/db/client";
import { postChatMessage, type PostChatResult } from "@/lib/lobby/chat-server";

export async function sendChatMessageAction(gameId: string, body: string): Promise<PostChatResult> {
  const { userId } = await auth();
  if (!userId) {
    return { ok: false, error: "Nicht angemeldet." };
  }
  if (typeof gameId !== "string" || typeof body !== "string") {
    return { ok: false, error: "Ungültige Nachricht." };
  }
  return postChatMessage(getDb(), { gameId, userId, body });
}
