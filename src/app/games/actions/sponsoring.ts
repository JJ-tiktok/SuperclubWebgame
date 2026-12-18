"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { pickSponsorRewardPlayers, signSponsorDeal, type SponsorActionResult } from "@/lib/lobby/sponsoring-server";

function finish(roomCode: string, result: SponsorActionResult): never {
  if (result.ok) {
    revalidatePath(`/games/${roomCode}`);
  }
  const error = !result.ok && result.error ? `&sponsor_error=${encodeURIComponent(result.error)}` : "";
  redirect(`/games/${roomCode}?view=grounds${error}`);
}

export async function signSponsorDealAction(formData: FormData) {
  const { userId } = await auth();
  const gameId = String(formData.get("game_id") || "");
  const roomCode = String(formData.get("room_code") || "");
  const dealId = String(formData.get("deal_id") || "");

  if (!userId || !gameId || !roomCode || !dealId) {
    redirect(`/games/${roomCode}?view=grounds`);
  }

  finish(roomCode, await signSponsorDeal(getDb(), { gameId, userId, dealId }));
}

export async function pickSponsorRewardPlayerAction(formData: FormData) {
  const { userId } = await auth();
  const gameId = String(formData.get("game_id") || "");
  const roomCode = String(formData.get("room_code") || "");
  const contractId = String(formData.get("contract_id") || "");

  if (!userId || !gameId || !roomCode || !contractId) {
    redirect(`/games/${roomCode}?view=grounds`);
  }

  const clubPlayerIds = formData.getAll("club_player_id").map(String).filter(Boolean);
  finish(roomCode, await pickSponsorRewardPlayers(getDb(), { gameId, userId, contractId, clubPlayerIds }));
}
