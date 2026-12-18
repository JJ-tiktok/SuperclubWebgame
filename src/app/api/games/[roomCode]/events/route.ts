import { auth } from "@clerk/nextjs/server";
import { and, asc, eq, gt } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db/client";
import { gameEvents, gameMembers, games } from "@/db/schema";

export const dynamic = "force-dynamic";

const MAX_EVENTS = 100;

/**
 * Live updates by polling: the game's events after sequence number `after`.
 * The client applies them in order (game-store) and refetches the snapshot on a gap.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ roomCode: string }> }) {
  const { userId } = await auth();
  if (!userId) {
    return Response.json({ events: [] }, { status: 401 });
  }

  const { roomCode } = await params;
  const after = Math.max(0, Math.trunc(Number(request.nextUrl.searchParams.get("after") ?? 0)) || 0);
  const db = getDb();

  const [membership] = await db
    .select({ game_id: games.id })
    .from(games)
    .innerJoin(gameMembers, and(eq(gameMembers.game_id, games.id), eq(gameMembers.clerk_user_id, userId)))
    .where(eq(games.room_code, roomCode.toUpperCase()));
  if (!membership) {
    return Response.json({ events: [] }, { status: 403 });
  }

  const events = await db
    .select()
    .from(gameEvents)
    .where(and(eq(gameEvents.game_id, membership.game_id), gt(gameEvents.seq, after)))
    .orderBy(asc(gameEvents.seq))
    .limit(MAX_EVENTS);

  return Response.json({ events }, { headers: { "Cache-Control": "no-store" } });
}
