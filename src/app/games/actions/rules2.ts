"use server";

/** Manager decisions that only exist in Superclub 2.0. */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { auth } from "@/lib/auth/server";
import {
  chooseBoardGoal,
  placeScoutingOrder,
  releaseContractPlayer,
  renewContract,
  resolvePlayerChoice,
  signSeasonSponsor,
  submitContractBids,
  type Rules2Result,
} from "@/lib/lobby/rules2-server";

type Handler = (ids: { gameId: string; userId: string }) => Promise<Rules2Result>;

async function run(formData: FormData, target: { view: "office" | "scouting"; anchor: string }, handler: Handler): Promise<never> {
  const { userId } = await auth();
  const gameId = String(formData.get("game_id") || "");
  const roomCode = String(formData.get("room_code") || "");
  const url = `/games/${roomCode}?view=${target.view}`;
  if (!userId || !gameId || !roomCode) redirect(url);

  const result = await handler({ gameId, userId });
  if (!result.ok) redirect(`${url}&office_error=${encodeURIComponent(result.error)}#${target.anchor}`);
  revalidatePath(`/games/${roomCode}`);
  redirect(url);
}

export async function chooseBoardGoalAction(formData: FormData) {
  const optionId = String(formData.get("option_id") || "");
  await run(formData, { view: "office", anchor: "board" }, (ids) => chooseBoardGoal(getDb(), { ...ids, optionId }));
}

export async function signSeasonSponsorAction(formData: FormData) {
  const optionId = String(formData.get("option_id") || "");
  await run(formData, { view: "office", anchor: "season-sponsor" }, (ids) => signSeasonSponsor(getDb(), { ...ids, optionId }));
}

export async function renewContractAction(formData: FormData) {
  const clubPlayerId = String(formData.get("club_player_id") || "");
  await run(formData, { view: "office", anchor: "contracts" }, (ids) => renewContract(getDb(), { ...ids, clubPlayerId }));
}

export async function releaseContractPlayerAction(formData: FormData) {
  const clubPlayerId = String(formData.get("club_player_id") || "");
  await run(formData, { view: "office", anchor: "contracts" }, (ids) => releaseContractPlayer(getDb(), { ...ids, clubPlayerId }));
}

/** Fields `bid:<listing id>` in million euros; empty means pass. */
export async function submitContractBidsAction(formData: FormData) {
  const passAll = formData.get("pass_all") === "1";
  const bids: Record<string, number> = {};
  for (const [name, value] of formData.entries()) {
    if (!name.startsWith("bid:")) continue;
    const millions = Number(String(value).trim().replace(",", ".") || 0);
    bids[name.slice(4)] = passAll ? 0 : Math.round(millions * 1_000_000);
  }
  await run(formData, { view: "office", anchor: "poker" }, (ids) => submitContractBids(getDb(), { ...ids, bids }));
}

export async function resolvePlayerChoiceAction(formData: FormData) {
  const offerId = String(formData.get("offer_id") || "");
  const choice = String(formData.get("choice") ?? "");
  const index = choice === "none" ? null : Number(choice);
  const target = formData.get("kind") === "scouting_order" ? ({ view: "scouting", anchor: "auftrag" } as const) : ({ view: "office", anchor: "talents" } as const);
  await run(formData, target, async (ids) =>
    choice === "" || (index !== null && !Number.isInteger(index))
      ? { ok: false, error: "Bitte wähle einen Spieler." }
      : resolvePlayerChoice(getDb(), { ...ids, offerId, index }),
  );
}

export async function placeScoutingOrderAction(formData: FormData) {
  const position = String(formData.get("position") || "");
  const minPotential = Number(formData.get("min_potential") || 0);
  await run(formData, { view: "scouting", anchor: "auftrag" }, (ids) => placeScoutingOrder(getDb(), { ...ids, position, minPotential }));
}
