"use server";

import { auth } from "@/lib/auth/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { setReadyAction, startGameAction } from "@/app/lobby/actions";
import { makeDraftPick } from "@/lib/lobby/draft-server";
import { upgradeInvestment } from "@/lib/lobby/investments-server";
import { advancePhase, announceFinalSeason, deleteGame, setPhaseDone, updateGameSettings } from "@/lib/lobby/season-server";
import {
  claimLastPlaceBonus,
  resolveGameChangerChoice,
  triggerDrawReroll,
  type GameChangerChoice,
} from "@/lib/lobby/game-changer-server";
import {
  initializeSeasonSchedule,
  lockFixtureLineup,
  markReadyForNextThird,
  parseLineupPayload,
  playMatchCard,
  playSecretWeapon,
  resolveFixtureByUser,
  saveLineup,
  setCaptain,
} from "@/lib/lobby/match-server";
import {
  initializeDeadlineDay,
  passDeadlineBid,
  placeDeadlineBid,
  resolveDeadlineAuctionByHost,
} from "@/lib/lobby/deadline-server";
import {
  acceptPoachRequest,
  acceptTransferOffer,
  closePoachRequest,
  closeTransferOffer,
  counterTransferOffer,
  createPoachRequest,
  createTransferOffer,
  renameClubPlayer,
  sellClubPlayer,
} from "@/lib/lobby/transfers-server";
import {
  dismissStaff,
  healInjuredPlayerByMedicalCenter,
  healInjuredPlayerByStaff,
  openStaffOffer,
  resolveStaffOffer,
  respecPlayerArchetype,
} from "@/lib/lobby/staff-server";
import { trainPlayer } from "@/lib/lobby/training-server";
import {
  buyScoutedPlayer,
  drawScoutingPlayer,
  passAllScoutedPlayers,
  passScoutedPlayer,
  type ScoutingResult,
} from "@/lib/lobby/scouting-server";
import {
  normalizeTransferCashAmount,
} from "@/lib/lobby/transfers";
import { emitGameEvent } from "@/lib/lobby/emit-game-event";
import { getDb } from "@/db/client";

export async function setReadyFromDashboardAction(formData: FormData) {
  const { userId } = await auth();
  const gameId = String(formData.get("game_id") || "");
  const roomCode = String(formData.get("room_code") || "");
  const ready = String(formData.get("ready") || "") === "true";

  if (gameId && roomCode) {
    const result = await setReadyAction(gameId, ready);
    if (result.ok && userId) {
      await emitGameEvent(getDb(), {
        actorClerkUserId: userId,
        gameId,
        payload: { clerkUserId: userId, ready },
        type: "MEMBER_READY_CHANGED",
      });
    }
    revalidatePath(`/games/${roomCode}`);
  }

  redirect(`/games/${roomCode}`);
}

export async function startGameFromDashboardAction(formData: FormData) {
  const { userId } = await auth();
  const gameId = String(formData.get("game_id") || "");
  const roomCode = String(formData.get("room_code") || "");

  if (gameId && roomCode) {
    const result = await startGameAction(gameId);
    if (result.ok && userId) {
      await emitGameEvent(getDb(), {
        actorClerkUserId: userId,
        gameId,
        payload: { phase: "draft" },
        type: "PHASE_CHANGED",
      });
    }
    revalidatePath(`/games/${roomCode}`);
  }

  redirect(`/games/${roomCode}`);
}

export async function upgradeInvestmentAction(formData: FormData) {
  const { userId } = await auth();
  const gameId = String(formData.get("game_id") || "");
  const roomCode = String(formData.get("room_code") || "");
  const clubId = String(formData.get("club_id") || "");
  const action = String(formData.get("action") || "");

  if (!userId || !gameId || !roomCode || !clubId) {
    redirect(`/games/${roomCode}?view=grounds`);
  }

  const result = await upgradeInvestment(getDb(), { gameId, userId, clubId, action });
  if (result.ok) {
    revalidatePath(`/games/${roomCode}`);
  } else if (result.sponsorError) {
    redirect(`/games/${roomCode}?view=grounds&sponsor_error=${encodeURIComponent(result.sponsorError)}`);
  }
  redirect(`/games/${roomCode}?view=grounds`);
}

export async function makeDraftPickAction(formData: FormData) {
  const { userId } = await auth();
  const gameId = String(formData.get("game_id") || "");
  const roomCode = String(formData.get("room_code") || "");
  const clubId = String(formData.get("club_id") || "");
  const playerId = String(formData.get("player_id") || "");

  if (!userId || !gameId || !roomCode || !clubId || !playerId) {
    redirect(`/games/${roomCode}?view=draft`);
  }

  const result = await makeDraftPick(getDb(), { gameId, userId, clubId, playerId });
  if (result.ok) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}?view=draft`);
}

export async function trainPlayerAction(formData: FormData) {
  const { userId } = await auth();
  const gameId = String(formData.get("game_id") || "");
  const roomCode = String(formData.get("room_code") || "");
  const clubPlayerId = String(formData.get("club_player_id") || "");
  const allowTestMode = String(formData.get("allow_test_mode") || "") === "true";

  if (!userId || !gameId || !roomCode || !clubPlayerId) {
    redirect(`/games/${roomCode}?view=training`);
  }

  const result = await trainPlayer(getDb(), { gameId, userId, clubPlayerId, allowTestMode });
  if (result.ok) {
    revalidatePath(`/games/${roomCode}`);
  } else if (result.reason === "training_locked") {
    redirect(`/games/${roomCode}?view=training&sponsor_error=training_locked`);
  }
  redirect(`/games/${roomCode}?view=training`);
}

export async function drawScoutingPlayerAction(formData: FormData) {
  const { userId } = await auth();
  const gameId = String(formData.get("game_id") || "");
  const roomCode = String(formData.get("room_code") || "");
  const clubId = String(formData.get("club_id") || "");
  const pileKey = String(formData.get("pile_key") || "");

  if (!userId || !gameId || !roomCode || !clubId) {
    redirect(`/games/${roomCode}?view=scouting`);
  }

  finishScouting(roomCode, await drawScoutingPlayer(getDb(), { gameId, userId, clubId, pileKey }));
}

export async function buyScoutedPlayerAction(formData: FormData) {
  const { userId } = await auth();
  const gameId = String(formData.get("game_id") || "");
  const roomCode = String(formData.get("room_code") || "");
  const drawId = String(formData.get("draw_id") || "");

  if (!userId || !gameId || !roomCode || !drawId) {
    redirect(`/games/${roomCode}?view=scouting`);
  }

  finishScouting(roomCode, await buyScoutedPlayer(getDb(), { gameId, userId, drawId }));
}

export async function passScoutedPlayerAction(formData: FormData) {
  const { userId } = await auth();
  const gameId = String(formData.get("game_id") || "");
  const roomCode = String(formData.get("room_code") || "");
  const drawId = String(formData.get("draw_id") || "");

  if (!userId || !gameId || !roomCode || !drawId) {
    redirect(`/games/${roomCode}?view=scouting`);
  }

  finishScouting(roomCode, await passScoutedPlayer(getDb(), { gameId, userId, drawId }));
}

export async function passAllScoutedPlayersAction(formData: FormData) {
  const { userId } = await auth();
  const gameId = String(formData.get("game_id") || "");
  const roomCode = String(formData.get("room_code") || "");

  if (!userId || !gameId || !roomCode) {
    redirect(`/games/${roomCode}?view=scouting`);
  }

  finishScouting(roomCode, await passAllScoutedPlayers(getDb(), { gameId, userId }));
}

function finishScouting(roomCode: string, result: ScoutingResult): never {
  if (result.ok) {
    revalidatePath(`/games/${roomCode}`);
  }
  const error = !result.ok && result.error ? `&scouting_error=${encodeURIComponent(result.error)}` : "";
  redirect(`/games/${roomCode}?view=scouting${error}`);
}

export async function sellClubPlayerAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode, clubPlayerId] = formFields(formData, "game_id", "room_code", "club_player_id");
  const returnView = String(formData.get("return_view") || "scouting");
  if (userId && gameId && roomCode && clubPlayerId) {
    const result = await sellClubPlayer(getDb(), { gameId, userId, clubPlayerId });
    if (result.ok) revalidatePath(`/games/${roomCode}`);
    else if (result.error === "contract_pending") redirect(`/games/${roomCode}?view=office#contracts`);
  }
  redirect(`/games/${roomCode}?view=${returnView}`);
}

function offeredClubPlayerIdFrom(formData: FormData) {
  const raw = String(formData.get("offered_club_player_id") || "");
  return raw && raw !== "none" ? raw : null;
}

export async function createTransferOfferAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode, targetClubPlayerId, returnClubId] = formFields(formData, "game_id", "room_code", "target_club_player_id", "return_club_id");
  const returnView = String(formData.get("return_view") || "") === "squad" ? "squad" : "transfer";
  const returnPath =
    returnView === "squad" && returnClubId
      ? `/games/${roomCode}?view=squad&club=${encodeURIComponent(returnClubId)}`
      : `/games/${roomCode}?view=${returnView}`;

  if (userId && gameId && roomCode && targetClubPlayerId) {
    const result = await createTransferOffer(getDb(), {
      gameId,
      userId,
      targetClubPlayerId,
      offeredClubPlayerId: offeredClubPlayerIdFrom(formData),
      cashAmount: normalizeTransferCashAmount(Number(formData.get("cash_amount_millions") || 0) * 1_000_000),
    });
    if (result.ok) revalidatePath(`/games/${roomCode}`);
  }
  redirect(returnPath);
}

export async function renameClubPlayerAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode, clubPlayerId] = formFields(formData, "game_id", "room_code", "club_player_id");
  const returnViewRaw = String(formData.get("return_view") || "squad");
  const returnView = returnViewRaw === "transfer" || returnViewRaw === "lineup" || returnViewRaw === "training" ? returnViewRaw : "squad";
  if (
    userId && gameId && roomCode && clubPlayerId &&
    (await renameClubPlayer(getDb(), { gameId, userId, clubPlayerId, customName: formData.get("custom_name") })).ok
  ) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}?view=${returnView}`);
}

export async function counterTransferOfferAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode, offerId] = formFields(formData, "game_id", "room_code", "offer_id");
  if (userId && gameId && roomCode && offerId) {
    const result = await counterTransferOffer(getDb(), {
      gameId,
      userId,
      offerId,
      offeredClubPlayerId: offeredClubPlayerIdFrom(formData),
      cashAmount: normalizeTransferCashAmount(Number(formData.get("cash_amount_millions") || 0) * 1_000_000),
    });
    if (result.ok) revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}?view=transfer`);
}

export async function acceptTransferOfferAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode, offerId] = formFields(formData, "game_id", "room_code", "offer_id");
  if (userId && gameId && roomCode && offerId && (await acceptTransferOffer(getDb(), { gameId, userId, offerId })).ok) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}?view=transfer`);
}

export async function declineTransferOfferAction(formData: FormData) {
  await closeTransferOfferFromForm(formData, "declined");
}

export async function cancelTransferOfferAction(formData: FormData) {
  await closeTransferOfferFromForm(formData, "cancelled");
}

async function closeTransferOfferFromForm(formData: FormData, status: "declined" | "cancelled") {
  const { userId } = await auth();
  const [gameId, roomCode, offerId] = formFields(formData, "game_id", "room_code", "offer_id");
  if (userId && gameId && roomCode && offerId && (await closeTransferOffer(getDb(), { gameId, userId, offerId, status })).ok) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}?view=transfer`);
}

export async function createPoachRequestAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode, targetClubPlayerId] = formFields(formData, "game_id", "room_code", "target_club_player_id");
  const search = new URLSearchParams({ view: "transfer" });

  if (!userId || !gameId || !roomCode || !targetClubPlayerId) {
    search.set("poach_error", "invalid_target");
  } else {
    const result = await createPoachRequest(getDb(), { gameId, userId, targetClubPlayerId, cashAmount: normalizeTransferCashAmount(Number(formData.get("cash_amount_millions") || 0) * 1_000_000) });
    if (result.ok) {
      revalidatePath(`/games/${roomCode}`);
      search.set("poach_success", "1");
    } else if (result.error) {
      search.set("poach_error", result.error);
    }
  }
  redirect(`/games/${roomCode}?${search.toString()}`);
}

export async function acceptPoachRequestAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode, requestId] = formFields(formData, "game_id", "room_code", "request_id");
  if (userId && gameId && roomCode && requestId && (await acceptPoachRequest(getDb(), { gameId, userId, requestId })).ok) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}?view=transfer`);
}

export async function declinePoachRequestAction(formData: FormData) {
  await closePoachRequestFromForm(formData, "declined");
}

export async function cancelPoachRequestAction(formData: FormData) {
  await closePoachRequestFromForm(formData, "cancelled");
}

async function closePoachRequestFromForm(formData: FormData, status: "declined" | "cancelled") {
  const { userId } = await auth();
  const [gameId, roomCode, requestId] = formFields(formData, "game_id", "room_code", "request_id");
  if (userId && gameId && roomCode && requestId && (await closePoachRequest(getDb(), { gameId, userId, requestId, status })).ok) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}?view=transfer`);
}

export async function initializeDeadlineDayAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode] = formFields(formData, "game_id", "room_code");
  if (userId && gameId && roomCode && (await initializeDeadlineDay(getDb(), { gameId, userId }))) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}?view=deadline`);
}

export async function placeDeadlineBidAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode, auctionId] = formFields(formData, "game_id", "room_code", "auction_id");
  const amountMillions = Number(formData.get("amount_millions") || 0);
  if (userId && gameId && roomCode && auctionId && (await placeDeadlineBid(getDb(), { gameId, userId, auctionId, amountMillions }))) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}?view=deadline`);
}

export async function passDeadlineBidAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode, auctionId] = formFields(formData, "game_id", "room_code", "auction_id");
  if (userId && gameId && roomCode && auctionId && (await passDeadlineBid(getDb(), { gameId, userId, auctionId }))) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}?view=deadline`);
}

export async function resolveDeadlineAuctionAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode, auctionId] = formFields(formData, "game_id", "room_code", "auction_id");
  if (userId && gameId && roomCode && auctionId && (await resolveDeadlineAuctionByHost(getDb(), { gameId, userId, auctionId }))) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}?view=deadline`);
}

export async function saveLineupAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode] = formFields(formData, "game_id", "room_code");
  if (!userId || !gameId || !roomCode) {
    redirect(`/games/${roomCode}?view=lineup`);
  }

  const lineup = parseLineupPayload(String(formData.get("lineup_payload") || "[]"));
  const result = await saveLineup(getDb(), { gameId, userId, lineup });
  if (!result.ok) {
    const query = result.error === "locked" ? "&locked=1" : result.error ? `&lineup_error=${result.error}` : "";
    redirect(`/games/${roomCode}?view=lineup${query}`);
  }
  revalidatePath(`/games/${roomCode}`);
  redirect(`/games/${roomCode}?view=lineup&saved=1`);
}

/**
 * Assigns (or clears) the club captain — the player who receives the placement-based
 * captain boost. Club-wide and valid for the whole season; reassignable anytime.
 */
export async function setCaptainAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode, clubPlayerId] = formFields(formData, "game_id", "room_code", "club_player_id");
  if (userId && gameId && roomCode && (await setCaptain(getDb(), { gameId, userId, clubPlayerId: clubPlayerId || null }))) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}?view=lineup`);
}

export async function lockFixtureLineupAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode, fixtureId] = formFields(formData, "game_id", "room_code", "fixture_id");
  const force = String(formData.get("force_lock") || "") === "1";
  if (userId && gameId && roomCode && fixtureId && (await lockFixtureLineup(getDb(), { gameId, userId, fixtureId, force }))) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}?view=matchday`);
}

export async function resolveFixtureAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode, fixtureId] = formFields(formData, "game_id", "room_code", "fixture_id");
  if (userId && gameId && roomCode && fixtureId && (await resolveFixtureByUser(getDb(), { gameId, userId, fixtureId }))) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}?view=matchday`);
}

export async function initializeSeasonScheduleAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode] = formFields(formData, "game_id", "room_code");
  if (userId && gameId && roomCode && (await initializeSeasonSchedule(getDb(), { gameId, userId }))) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}?view=matchday`);
}

export async function setPhaseDoneAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode] = formFields(formData, "game_id", "room_code");
  const done = String(formData.get("done") || "") === "true";
  if (userId && gameId && roomCode && (await setPhaseDone(getDb(), { gameId, userId, done }))) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}`);
}

export async function advancePhaseAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode] = formFields(formData, "game_id", "room_code");
  if (!userId || !gameId || !roomCode) {
    redirect(`/games/${roomCode}`);
  }

  const result = await advancePhase(getDb(), { gameId, userId });
  if (!result.ok) {
    redirect(result.view ? `/games/${roomCode}?view=${result.view}` : `/games/${roomCode}`);
  }
  revalidatePath(`/games/${roomCode}`);
  redirect(`/games/${roomCode}`);
}

export async function deleteGameAction(formData: FormData) {
  const { userId } = await auth();
  const gameId = String(formData.get("game_id") || "");
  if (userId && gameId && (await deleteGame(getDb(), { gameId, userId }))) {
    revalidatePath("/lobby");
  }
  redirect("/lobby");
}

export async function updateGameSettingsAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode] = formFields(formData, "game_id", "room_code");
  // Checkboxes come with a hidden fallback field; the last value wins.
  const flag = (name: string) => formData.getAll(name).map(String).at(-1) === "1";
  if (
    userId && gameId && roomCode &&
    (await updateGameSettings(getDb(), {
      gameId,
      userId,
      continentalCupEnabled: flag("continental_cup_enabled"),
      sponsoringEnabled: flag("sponsoring_enabled"),
      archetypesEnabled: flag("archetypes_enabled"),
    }))
  ) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}?view=settings`);
}

export async function announceFinalSeasonAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode] = formFields(formData, "game_id", "room_code");
  if (userId && gameId && roomCode && (await announceFinalSeason(getDb(), { gameId, userId })) !== null) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}?view=settings`);
}

// ---------------------------------------------------------------------------
// PvP Match Actions
// ---------------------------------------------------------------------------

export async function markReadyForNextThirdAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode, fixtureId] = formFields(formData, "game_id", "room_code", "fixture_id");
  if (userId && gameId && roomCode && fixtureId && (await markReadyForNextThird(getDb(), { gameId, userId, fixtureId, talk: String(formData.get("talk") || "") || null }))) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}?view=matchday`);
}

export async function playSecretWeaponAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode, fixtureId, clubGameChangerId] = formFields(formData, "game_id", "room_code", "fixture_id", "club_game_changer_id");
  if (
    userId && gameId && roomCode && fixtureId && clubGameChangerId &&
    (await playSecretWeapon(getDb(), { gameId, userId, fixtureId, clubGameChangerId }))
  ) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}?view=matchday`);
}

/**
 * Plays an active v4 match card (secret-weapon family) before, during or after the match.
 */
export async function playMatchCardAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode, fixtureId, clubGameChangerId, playWindow] = formFields(
    formData,
    "game_id",
    "room_code",
    "fixture_id",
    "club_game_changer_id",
    "play_window",
  );
  let choice: Record<string, unknown> = {};
  try {
    const raw = String(formData.get("choice_payload") || "");
    if (raw) choice = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    choice = {};
  }

  if (!userId || !gameId || !roomCode || !fixtureId || !clubGameChangerId) {
    redirect(`/games/${roomCode}?view=matchday`);
  }
  const result = await playMatchCard(getDb(), { gameId, userId, fixtureId, clubGameChangerId, playWindow, choice });
  if (result.ok) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}?view=${result.ok ? result.view : "matchday"}`);
}

// ─── Staff Recruitment ────────────────────────────────────────────────────────

function formFields(formData: FormData, ...names: string[]) {
  return names.map((name) => String(formData.get(name) || ""));
}

export async function recruitStaffOpenAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode, clubId] = formFields(formData, "game_id", "room_code", "club_id");
  if (userId && gameId && roomCode && clubId && (await openStaffOffer(getDb(), { gameId, userId, clubId }))) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}?view=grounds`);
}

export async function recruitStaffResolveAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode, clubId, offerId, chosenCardId] = formFields(formData, "game_id", "room_code", "club_id", "offer_id", "chosen_card_id");
  if (
    userId && gameId && roomCode && clubId && offerId &&
    (await resolveStaffOffer(getDb(), { gameId, userId, clubId, offerId, chosenCardId: chosenCardId || null }))
  ) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}?view=grounds`);
}

export async function dismissStaffAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode, clubId, clubStaffId] = formFields(formData, "game_id", "room_code", "club_id", "club_staff_id");
  if (userId && gameId && roomCode && clubId && clubStaffId) {
    await dismissStaff(getDb(), { gameId, userId, clubId, clubStaffId });
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}?view=grounds`);
}

export async function healInjuredPlayerAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode, clubId, clubPlayerId] = formFields(formData, "game_id", "room_code", "club_id", "club_player_id");
  if (userId && gameId && roomCode && clubId && clubPlayerId && (await healInjuredPlayerByStaff(getDb(), { gameId, userId, clubId, clubPlayerId }))) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}`);
}

export async function healPlayerMedicalAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode, clubId, clubPlayerId] = formFields(formData, "game_id", "room_code", "club_id", "club_player_id");
  if (
    userId && gameId && roomCode && clubId && clubPlayerId &&
    (await healInjuredPlayerByMedicalCenter(getDb(), { gameId, userId, clubId, clubPlayerId }))
  ) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}?view=squad`);
}

export async function respecPlayerArchetypeAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode, clubId, clubPlayerId, archetype] = formFields(formData, "game_id", "room_code", "club_id", "club_player_id", "archetype");
  if (
    userId && gameId && roomCode && clubId && clubPlayerId && archetype &&
    (await respecPlayerArchetype(getDb(), { gameId, userId, clubId, clubPlayerId, archetype }))
  ) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}?view=squad`);
}

export async function triggerDrawRerollAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode, clubId, fixtureId] = formFields(formData, "game_id", "room_code", "club_id", "fixture_id");
  if (userId && gameId && roomCode && clubId && fixtureId && (await triggerDrawReroll(getDb(), { gameId, userId, clubId, fixtureId }))) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}`);
}

// ---------------------------------------------------------------------------
// Game Changer Choice resolution (player/zone/staff selection)
// ---------------------------------------------------------------------------

function readGameChangerChoice(formData: FormData): GameChangerChoice | null {
  const value = (name: string) => String(formData.get(name) || "");
  switch (value("choice_type")) {
    case "pick_player":
      return value("club_player_id") ? { type: "pick_player", clubPlayerId: value("club_player_id") } : null;
    case "pick_release_players":
      return {
        type: "pick_release_players",
        clubPlayerIds: formData.getAll("club_player_id").map(String).filter((id) => id.length > 0),
      };
    case "pick_offseason_card":
      return value("card_id") ? { type: "pick_offseason_card", cardId: value("card_id") } : null;
    case "pick_zone":
      return { type: "pick_zone", zone: value("zone") };
    default:
      return null;
  }
}

export async function resolveGameChangerChoiceAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode, clubGameChangerId] = formFields(formData, "game_id", "room_code", "club_game_changer_id");
  const choice = readGameChangerChoice(formData);
  if (
    userId && gameId && roomCode && clubGameChangerId && choice &&
    (await resolveGameChangerChoice(getDb(), { gameId, userId, clubGameChangerId, choice }))
  ) {
    revalidatePath(`/games/${roomCode}`);
  }
  redirect(`/games/${roomCode}`);
}

export async function claimLastPlaceBonusAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode, bonusType] = formFields(formData, "game_id", "room_code", "bonus_type");
  const dashboardPath = `/games/${roomCode}?view=dashboard`;
  if (!userId || !gameId || !roomCode) {
    redirect(dashboardPath);
  }
  const error = await claimLastPlaceBonus(getDb(), { gameId, userId, bonusType });
  if (error) {
    redirect(`${dashboardPath}&comeback_error=${error}`);
  }
  revalidatePath(`/games/${roomCode}`);
  redirect(dashboardPath);
}
