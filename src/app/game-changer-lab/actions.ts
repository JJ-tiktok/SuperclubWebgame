"use server";

import { auth } from "@clerk/nextjs/server";
import { and, desc, eq } from "drizzle-orm";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { withGameTx } from "@/db/game-tx";
import { clubGameChangers, clubs, fixtures, gameChangerCards, games } from "@/db/schema";
import { dispatchGameChangerEffects } from "@/lib/game/dispatch-game-changer-effects";
import { parseEffects } from "@/lib/game/game-changer-effects";

function assertDevelopmentLab() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Game-Changer-Lab ist nur in Development verfuegbar.");
  }
}

/** Dev only: plays any game changer card for the own club in the given game. */
export async function devApplyGameChangerAction(formData: FormData) {
  assertDevelopmentLab();

  const { userId } = await auth();
  const roomCode = String(formData.get("room_code") || "").trim().toUpperCase();
  const cardId = String(formData.get("game_changer_card_id") || "");
  if (!userId || !roomCode || !cardId) {
    redirect("/game-changer-lab?apply_error=missing_input");
  }

  try {
    const db = getDb();
    const [game] = await db.select({ id: games.id, settings: games.settings }).from(games).where(eq(games.room_code, roomCode));
    if (!game) throw new Error("Spielstand nicht gefunden.");

    const outcome = await withGameTx(db, game.id, async (tx) => {
      const [ownClub] = await tx.select({ id: clubs.id }).from(clubs).where(and(eq(clubs.game_id, game.id), eq(clubs.clerk_user_id, userId)));
      if (!ownClub) {
        throw new Error("Du bist in diesem Spielstand keinem Club zugeordnet. Bitte zuerst einloggen und dem Spiel beitreten.");
      }
      const [card] = await tx
        .select({ id: gameChangerCards.id, effects: gameChangerCards.effects, display_name: gameChangerCards.display_name })
        .from(gameChangerCards)
        .where(eq(gameChangerCards.id, cardId));
      if (!card) return null;

      const seasonNumber = Number((game.settings as { seasonNumber?: number } | null)?.seasonNumber ?? 1);
      const [latest] = await tx
        .select({ matchday: fixtures.matchday })
        .from(fixtures)
        .where(and(eq(fixtures.game_id, game.id), eq(fixtures.season_number, seasonNumber)))
        .orderBy(desc(fixtures.matchday))
        .limit(1);
      const [inserted] = await tx
        .insert(clubGameChangers)
        .values({ club_id: ownClub.id, game_changer_card_id: card.id, status: "resolved", season_number: seasonNumber })
        .returning({ id: clubGameChangers.id });

      const result = await dispatchGameChangerEffects({
        db: tx,
        clubId: ownClub.id,
        clubGameChangerId: inserted.id,
        effects: parseEffects(card.effects),
        ctx: { matchday: Math.max(1, Math.trunc(Number(latest?.matchday ?? 1))), seasonNumber },
      });
      return { name: card.display_name, status: result.status, details: result.details.join(" | ") };
    });

    if (!outcome) {
      redirect("/game-changer-lab?apply_error=card_not_found");
    }
    revalidatePath(`/games/${roomCode}`);
    redirect(
      `/game-changer-lab?apply_ok=1&room=${encodeURIComponent(roomCode)}&card=${encodeURIComponent(outcome.name)}&status=${outcome.status}&details=${encodeURIComponent(outcome.details)}`,
    );
  } catch (err) {
    if (isRedirectError(err)) {
      throw err;
    }
    const message = err instanceof Error ? err.message : "Unbekannter Fehler";
    redirect(`/game-changer-lab?apply_error=${encodeURIComponent(message)}`);
  }
}
