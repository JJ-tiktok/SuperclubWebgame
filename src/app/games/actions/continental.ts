"use server";

import { auth } from "@/lib/auth/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import {
  advanceContinentalRound,
  initializeContinentalCup,
  lockContinentalLineup,
  resolveContinentalFixtureByUser,
  submitContinentalShootout,
} from "@/lib/lobby/continental-server";
import { parseShootoutPicks } from "@/lib/lobby/shootout";

/** Runs a cup action and always returns to the cup view. */
async function runCupAction(formData: FormData, needsFixture: boolean, run: (params: { gameId: string; userId: string; fixtureId: string }) => Promise<boolean>) {
  const { userId } = await auth();
  const [gameId, roomCode, fixtureId] = ["game_id", "room_code", "fixture_id"].map((name) => String(formData.get(name) || ""));
  if (userId && gameId && roomCode && (fixtureId || !needsFixture) && (await run({ gameId, userId, fixtureId }))) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}?view=continental`);
}

export async function initializeContinentalCupAction(formData: FormData) {
  await runCupAction(formData, false, (params) => initializeContinentalCup(getDb(), params));
}

export async function lockContinentalLineupAction(formData: FormData) {
  await runCupAction(formData, true, (params) => lockContinentalLineup(getDb(), params));
}

export async function resolveContinentalFixtureAction(formData: FormData) {
  await runCupAction(formData, true, (params) => resolveContinentalFixtureByUser(getDb(), params));
}

export async function submitContinentalShootoutAction(formData: FormData) {
  const picks = parseShootoutPicks(formData.getAll("shot"), formData.getAll("dive"));
  await runCupAction(formData, true, async (params) => (picks ? submitContinentalShootout(getDb(), { ...params, picks }) : false));
}

export async function advanceContinentalRoundAction(formData: FormData) {
  await runCupAction(formData, false, (params) => advanceContinentalRound(getDb(), params));
}
