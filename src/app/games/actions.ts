"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { setReadyAction, startGameAction } from "@/app/lobby/actions";
import { makeDraftPick } from "@/lib/lobby/draft-server";
import { upgradeInvestment } from "@/lib/lobby/investments-server";
import { advancePhase, deleteGame, setPhaseDone, updateGameSettings } from "@/lib/lobby/season-server";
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
import { normalizePrestigeState } from "@/lib/lobby/prestige";
import {
  applyLastPlaceMoneyBonus,
  applyLastPlaceTrainingBonus,
  canClaimLastPlaceBonus,
  drawOffseasonGameChangerCandidates,
  getOffseasonCardCandidates,
  isOffseasonCardChoicePayload,
  markLastPlaceBonusClaimed,
  type LastPlaceBonusType,
} from "@/lib/lobby/last-place-bonus";
import {
  applyImmediateEffect,
  buildPendingChoice,
  effectToPendingScope,
  enqueuePendingEffect,
  parseEffects,
  type GameChangerEffect,
  type ImmediateContext,
  type InjuryCandidate,
  type PendingChoice,
} from "@/lib/game/game-changer-effects";
import { dispatchGameChangerEffects } from "@/lib/game/dispatch-game-changer-effects";
import type { GameChangerCategory } from "@/lib/lobby/types";
import {
  isOffseasonPhase,
} from "@/lib/lobby/scouting";
import {
  normalizeTransferCashAmount,
} from "@/lib/lobby/transfers";
import { createSupabaseServiceClient } from "@/lib/supabase/server";
import { emitGameEvent } from "@/lib/lobby/emit-game-event";
import type {
  LobbyClub,
  LobbyGame,
} from "@/lib/lobby/types";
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
  if (userId && gameId && roomCode && clubPlayerId && (await sellClubPlayer(getDb(), { gameId, userId, clubPlayerId })).ok) {
    revalidatePath(`/games/${roomCode}`);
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

// ---------------------------------------------------------------------------
// PvP Match Actions
// ---------------------------------------------------------------------------

export async function markReadyForNextThirdAction(formData: FormData) {
  const { userId } = await auth();
  const [gameId, roomCode, fixtureId] = formFields(formData, "game_id", "room_code", "fixture_id");
  if (userId && gameId && roomCode && fixtureId && (await markReadyForNextThird(getDb(), { gameId, userId, fixtureId }))) {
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

type SupabaseServiceClient = NonNullable<ReturnType<typeof createSupabaseServiceClient>>;

async function getGameClubContext(supabase: SupabaseServiceClient, gameId: string, userId: string) {
  const [{ data: game, error: gameError }, { data: clubs, error: clubsError }] = await Promise.all([
    supabase
      .from("games")
      .select("id, room_code, phase, host_clerk_user_id, current_turn_club_id, settings")
      .eq("id", gameId)
      .single<LobbyGame>(),
    supabase
      .from("clubs")
      .select(
        "id, game_id, clerk_user_id, club_name, manager_name, money, points, is_ready, created_at, scouting_level, training_level, stadium_level, season_rank, status, status_override, status_override_until_season, attractiveness_stars, offseason_scouting_capacity, offseason_training_capacity, prestige_state",
      )
      .eq("game_id", gameId)
      .order("created_at", { ascending: true })
      .returns<LobbyClub[]>(),
  ]);

  if (gameError) {
    throw gameError;
  }

  if (clubsError) {
    throw clubsError;
  }

  const ownClub = (clubs ?? []).find((club) => club.clerk_user_id === userId);

  if (!ownClub) {
    throw new Error("Du bist in diesem Spielstand keinem Club zugeordnet.");
  }

  return { clubs: clubs ?? [], game, ownClub };
}

async function touchGameSave(supabase: SupabaseServiceClient, gameId: string, userId: string) {
  const { error } = await supabase
    .from("games")
    .update({
      last_saved_at: new Date().toISOString(),
      last_saved_by_clerk_user_id: userId,
      save_status: "active",
    })
    .eq("id", gameId);

  if (error) {
    throw error;
  }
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
  const gameId = String(formData.get("game_id") || "");
  const roomCode = String(formData.get("room_code") || "");
  const clubId = String(formData.get("club_id") || "");
  const fixtureId = String(formData.get("fixture_id") || "");
  const supabase = createSupabaseServiceClient();

  if (!userId || !gameId || !roomCode || !clubId || !fixtureId || !supabase) {
    redirect(`/games/${roomCode}`);
  }

  const { data: club, error: clubError } = await supabase
    .from("clubs")
    .select("id, clerk_user_id")
    .eq("id", clubId)
    .eq("game_id", gameId)
    .single<{ id: string; clerk_user_id: string }>();

  if (clubError) throw clubError;
  if (club.clerk_user_id !== userId) throw new Error("Unauthorized");

  const { data: staffRows } = await supabase
    .from("club_staff")
    .select("card:staff_cards(effects)")
    .eq("club_id", clubId)
    .returns<Array<{ card: { effects: Array<Record<string, unknown>> } }>>();

  const threshold = (staffRows ?? [])
    .flatMap((s) => s.card?.effects ?? [])
    .filter((e) => e.type === "draw_reroll")
    .reduce((min, e) => Math.min(min, Number(e.threshold ?? 8)), Infinity);

  if (!isFinite(threshold)) {
    redirect(`/games/${roomCode}`);
  }

  const { data: fixture, error: fixtureError } = await supabase
    .from("fixtures")
    .select("id, game_id, home_participant_id, away_participant_id, home_score, away_score, status")
    .eq("id", fixtureId)
    .eq("game_id", gameId)
    .single<{ id: string; game_id: string; home_participant_id: string; away_participant_id: string; home_score: number; away_score: number; status: string }>();

  if (fixtureError || !fixture || fixture.status !== "completed") {
    redirect(`/games/${roomCode}`);
  }

  if (fixture.home_score !== fixture.away_score) {
    redirect(`/games/${roomCode}`);
  }

  const { data: homeParticipant } = await supabase
    .from("season_participants")
    .select("id, club_id")
    .eq("id", fixture.home_participant_id)
    .single<{ id: string; club_id: string | null }>();

  const { data: awayParticipant } = await supabase
    .from("season_participants")
    .select("id, club_id")
    .eq("id", fixture.away_participant_id)
    .single<{ id: string; club_id: string | null }>();

  const ownSide = homeParticipant?.club_id === clubId ? "home" : awayParticipant?.club_id === clubId ? "away" : null;
  if (!ownSide) redirect(`/games/${roomCode}`);

  const dice1 = Math.floor(Math.random() * 6) + 1;
  const dice2 = Math.floor(Math.random() * 6) + 1;
  const total = dice1 + dice2;
  const rerollWin = total >= threshold;
  let fixturePatch: Record<string, unknown> | null = null;

  if (rerollWin) {
    const winnerParticipantId = ownSide === "home" ? fixture.home_participant_id : fixture.away_participant_id;
    const loserParticipantId = ownSide === "home" ? fixture.away_participant_id : fixture.home_participant_id;

    const newHomeScore = ownSide === "home" ? fixture.home_score + 1 : fixture.home_score;
    const newAwayScore = ownSide === "away" ? fixture.away_score + 1 : fixture.away_score;
    fixturePatch = { home_score: newHomeScore, away_score: newAwayScore };

    const { error: fixtureUpdateError } = await supabase
      .from("fixtures")
      .update(fixturePatch)
      .eq("id", fixtureId);

    if (fixtureUpdateError) throw fixtureUpdateError;

    const seasonNumber = Number(
      await supabase
        .from("season_participants")
        .select("season_number")
        .eq("id", fixture.home_participant_id)
        .single<{ season_number: number }>()
        .then((r) => r.data?.season_number ?? 1),
    );

    const POINTS_MODE_WIN = 3;
    const POINTS_MODE_DRAW = 1;

    const { data: winnerStanding } = await supabase
      .from("season_standings")
      .select("wins, draws, match_points")
      .eq("participant_id", winnerParticipantId)
      .eq("season_number", seasonNumber)
      .single<{ wins: number; draws: number; match_points: number }>();

    const { data: loserStanding } = await supabase
      .from("season_standings")
      .select("draws, match_points")
      .eq("participant_id", loserParticipantId)
      .eq("season_number", seasonNumber)
      .single<{ draws: number; match_points: number }>();

    if (winnerStanding) {
      await supabase.from("season_standings").update({
        wins: (winnerStanding.wins ?? 0) + 1,
        draws: Math.max(0, (winnerStanding.draws ?? 0) - 1),
        match_points: (winnerStanding.match_points ?? 0) + POINTS_MODE_WIN - POINTS_MODE_DRAW,
      })
        .eq("participant_id", winnerParticipantId)
        .eq("season_number", seasonNumber);
    }

    if (loserStanding) {
      await supabase.from("season_standings").update({
        draws: Math.max(0, (loserStanding.draws ?? 0) - 1),
        match_points: Math.max(0, (loserStanding.match_points ?? 0) - POINTS_MODE_DRAW),
      })
        .eq("participant_id", loserParticipantId)
        .eq("season_number", seasonNumber);
    }
  }

  await touchGameSave(supabase, gameId, userId);
  await emitGameEvent(getDb(), {
    actorClerkUserId: userId,
    gameId,
    payload: {
      clubId,
      dice: [dice1, dice2],
      fixtureId,
      fixturePatch,
      needsRefetch: true,
      success: rerollWin,
      threshold,
    },
    type: "DRAW_REROLL_TRIGGERED",
  });
  revalidatePath(`/games/${roomCode}`);
  redirect(`/games/${roomCode}`);
}

// ---------------------------------------------------------------------------
// Game Changer Choice resolution (player/zone/staff selection)
// ---------------------------------------------------------------------------

export async function resolveGameChangerChoiceAction(formData: FormData) {
  const { userId } = await auth();
  const gameId = String(formData.get("game_id") || "");
  const roomCode = String(formData.get("room_code") || "");
  const clubGameChangerId = String(formData.get("club_game_changer_id") || "");
  const choiceType = String(formData.get("choice_type") || "");
  const supabase = createSupabaseServiceClient();

  if (!userId || !gameId || !roomCode || !clubGameChangerId || !supabase) {
    redirect(`/games/${roomCode}`);
  }

  const { ownClub, game } = await getGameClubContext(supabase, gameId, userId);

  const { data: cgc, error: cgcError } = await supabase
    .from("club_game_changers")
    .select("id, club_id, status, choice_payload, game_changer_card:game_changer_cards(id, display_name, description, category, effects)")
    .eq("id", clubGameChangerId)
    .eq("club_id", ownClub.id)
    .maybeSingle<{
      id: string;
      club_id: string;
      status: string;
      choice_payload: Record<string, unknown> | null;
      game_changer_card: { id: string; display_name: string; description: string; category: GameChangerCategory; effects: unknown[] } | null;
    }>();

  if (cgcError) throw cgcError;
  if (!cgc || cgc.status !== "pending" || !cgc.choice_payload) {
    redirect(`/games/${roomCode}`);
  }

  const isOffseasonCardPick = isOffseasonCardChoicePayload(cgc.choice_payload);
  if (!isOffseasonCardPick && !cgc.game_changer_card) {
    redirect(`/games/${roomCode}`);
  }

  const effects = cgc.game_changer_card ? parseEffects(cgc.game_changer_card.effects) : [];
  const seasonNumber = Number(game.settings?.seasonNumber ?? 1);
  let resolvedPayload: Record<string, unknown> = {};
  let detail: string | undefined;

  if (choiceType === "pick_player") {
    const clubPlayerId = String(formData.get("club_player_id") || "");
    if (!clubPlayerId) redirect(`/games/${roomCode}`);

    const { data: cp } = await supabase
      .from("club_players")
      .select("id, club_id, custom_name, player:players(display_name)")
      .eq("id", clubPlayerId)
      .eq("club_id", ownClub.id)
      .maybeSingle<{ club_id: string; custom_name?: string | null; id: string; player: { display_name: string } | null }>();
    if (!cp) redirect(`/games/${roomCode}`);

    const effect = effects.find((e) => e.type === "player_potential_bonus");
    if (!effect) redirect(`/games/${roomCode}`);

    resolvedPayload = { type: "pick_player", club_player_id: clubPlayerId };
    const res = await applyImmediateEffect(getDb(), ownClub.id, effect, { resolvedPayload, seasonNumber });
    detail = res.detail;
  } else if (choiceType === "pick_release_players") {
    const clubPlayerIds = formData
      .getAll("club_player_id")
      .map((value) => String(value))
      .filter((value) => value.length > 0);

    if (clubPlayerIds.length === 0) redirect(`/games/${roomCode}`);

    const effect = effects.find((e) => e.type === "force_release_stars");
    if (!effect || effect.type !== "force_release_stars") redirect(`/games/${roomCode}`);

    resolvedPayload = { club_player_ids: clubPlayerIds, type: "pick_release_players" };
    const res = await applyImmediateEffect(getDb(), ownClub.id, effect, { resolvedPayload, seasonNumber });
    if (!res.applied) {
      redirect(`/games/${roomCode}`);
    }
    detail = res.detail;
  } else if (choiceType === "pick_offseason_card") {
    const cardId = String(formData.get("card_id") || "");
    if (!cardId) redirect(`/games/${roomCode}`);

    const candidates = getOffseasonCardCandidates(cgc.choice_payload);
    const chosen = candidates.find((candidate) => candidate.card_id === cardId);
    if (!chosen) redirect(`/games/${roomCode}`);

    const effects = parseEffects(chosen.effects);
    resolvedPayload = { type: "pick_offseason_card", card_id: cardId };

    const isLastPlaceBonus =
      isOffseasonCardChoicePayload(cgc.choice_payload) && cgc.choice_payload.last_place_bonus === true;
    if (isLastPlaceBonus) {
      const nextState = markLastPlaceBonusClaimed(normalizePrestigeState(ownClub.prestige_state), seasonNumber);
      await supabase.from("clubs").update({ prestige_state: nextState }).eq("id", ownClub.id);
    }

    const dispatchResult = await dispatchGameChangerEffects({
      db: getDb(),
      clubId: ownClub.id,
      clubGameChangerId: cgc.id,
      effects,
      emitCtx: {
        actorClerkUserId: userId,
        gameId,
      },
      ctx: {
        seasonNumber,
        matchday: 0,
        gamePhase: game.phase,
      },
    });

    detail = dispatchResult.details.join("; ") || chosen.display_name;

    await supabase
      .from("club_game_changers")
      .update({
        game_changer_card_id: cardId,
        status: dispatchResult.status === "pending" ? "pending" : "resolved",
        resolved_payload: dispatchResult.status === "pending" ? null : resolvedPayload,
        used_at: dispatchResult.status === "pending" ? null : new Date().toISOString(),
      })
      .eq("id", cgc.id);

    if (detail) {
      await supabase.from("match_news").insert({
        game_id: gameId,
        club_id: ownClub.id,
        category: chosen.category,
        headline: `Comeback-Bonus: ${chosen.display_name}`,
        detail,
        club_game_changer_id: cgc.id,
      });
    }

    await touchGameSave(supabase, gameId, userId);
    revalidatePath(`/games/${roomCode}`);
    redirect(`/games/${roomCode}`);
  } else if (choiceType === "pick_zone") {
    const zone = String(formData.get("zone") || "").toUpperCase();
    if (!["ATT", "MID", "DEF"].includes(zone)) redirect(`/games/${roomCode}`);

    const effect = effects.find((e) => e.type === "next_match_zone_delta");
    if (!effect || effect.type !== "next_match_zone_delta") redirect(`/games/${roomCode}`);

    resolvedPayload = { type: "pick_zone", zone };
    const concreteEffect: GameChangerEffect = { ...effect, zone: zone as "ATT" | "MID" | "DEF" };
    await enqueuePendingEffect(getDb(), ownClub.id, concreteEffect, {
      seasonNumber,
      sourceClubGameChangerId: cgc!.id,
    });
    detail = `Zone ${zone} im naechsten Spiel ${effect.delta >= 0 ? "+" : ""}${effect.delta}`;
  } else {
    redirect(`/games/${roomCode}`);
  }

  await supabase
    .from("club_game_changers")
    .update({
      status: "resolved",
      resolved_payload: resolvedPayload,
      used_at: new Date().toISOString(),
    })
    .eq("id", cgc!.id);

  if (detail) {
    await supabase.from("match_news").insert({
      game_id: gameId,
      club_id: ownClub.id,
      category: cgc!.game_changer_card!.category,
      headline: `Game Changer aufgeloest: ${cgc!.game_changer_card!.display_name}`,
      detail,
    });
  }

  await touchGameSave(supabase, gameId, userId);
  revalidatePath(`/games/${roomCode}`);
  redirect(`/games/${roomCode}`);
}

export async function claimLastPlaceBonusAction(formData: FormData) {
  const { userId } = await auth();
  const gameId = String(formData.get("game_id") || "");
  const roomCode = String(formData.get("room_code") || "");
  const bonusType = String(formData.get("bonus_type") || "") as LastPlaceBonusType;
  const supabase = createSupabaseServiceClient();
  const comebackDashboardPath = `/games/${roomCode}?view=dashboard`;

  if (!userId || !gameId || !roomCode || !supabase) {
    redirect(comebackDashboardPath);
  }

  const { ownClub, game } = await getGameClubContext(supabase, gameId, userId);
  const seasonNumber = Number(game.settings?.seasonNumber ?? 1);

  if (!isOffseasonPhase(game.phase)) {
    redirect(`${comebackDashboardPath}&comeback_error=wrong_phase`);
  }

  const state = normalizePrestigeState(ownClub.prestige_state);
  if (!canClaimLastPlaceBonus(state, seasonNumber)) {
    redirect(`${comebackDashboardPath}&comeback_error=not_eligible`);
  }

  if (bonusType === "training") {
    await applyLastPlaceTrainingBonus(supabase, ownClub.id, seasonNumber);
    const nextState = markLastPlaceBonusClaimed(state, seasonNumber);
    await supabase.from("clubs").update({ prestige_state: nextState }).eq("id", ownClub.id);
  } else if (bonusType === "money") {
    await applyLastPlaceMoneyBonus(supabase, gameId, ownClub.id, seasonNumber);
    const nextState = markLastPlaceBonusClaimed(state, seasonNumber);
    await supabase.from("clubs").update({ prestige_state: nextState }).eq("id", ownClub.id);
  } else if (bonusType === "game_changer") {
    const { data: existingPending } = await supabase
      .from("club_game_changers")
      .select("id, choice_payload")
      .eq("club_id", ownClub.id)
      .eq("status", "pending")
      .limit(20)
      .returns<Array<{ id: string; choice_payload: Record<string, unknown> | null }>>();

    if ((existingPending ?? []).some((row) => isOffseasonCardChoicePayload(row.choice_payload))) {
      redirect(`${comebackDashboardPath}&comeback_error=choice_open`);
    }

    const candidates = await drawOffseasonGameChangerCandidates(supabase, 2);
    if (candidates.length === 0) {
      redirect(`${comebackDashboardPath}&comeback_error=no_cards`);
    }

    const choicePayload = {
      type: "pick_offseason_card",
      candidates,
      last_place_bonus: true,
    };

    const { error: insertError } = await supabase.from("club_game_changers").insert({
      club_id: ownClub.id,
      game_changer_card_id: candidates[0].card_id,
      season_number: seasonNumber,
      status: "pending",
      choice_payload: choicePayload,
    });

    if (insertError) {
      throw insertError;
    }
  } else {
    redirect(`${comebackDashboardPath}&comeback_error=invalid_type`);
  }

  await touchGameSave(supabase, gameId, userId);
  revalidatePath(`/games/${roomCode}`);
  redirect(comebackDashboardPath);
}
