"use server";

import { auth, currentUser } from "@/lib/auth/server";
import { revalidatePath } from "next/cache";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { parseClubSelectionFromFormData } from "@/lib/lobby/custom-clubs";
import { parseCpuTeamIdsFromFormData, validateCpuTeamSelection } from "@/lib/lobby/cpu-teams";
import {
  chooseLobbyPhilosophy,
  createLobbyGame,
  joinLobbyGame,
  saveLobbyGame,
  setLobbyClubName,
  setLobbyClubReady,
  startLobbyGame,
  type LobbyUser,
} from "@/lib/lobby/lobby-server";
import { DEFAULT_GAME_LENGTH, parsePrestigeTarget, parseSeasonCap } from "@/lib/lobby/game-length";
import { isValidPhilosophyId } from "@/lib/lobby/prestige";
import { updateGameLength } from "@/lib/lobby/season-server";
import {
  normalizeClubName,
  normalizeRoomCode,
  parseLobbySettings,
  validateClubName,
  validateRoomCode,
} from "@/lib/lobby/rules";
import type { ActionResult, LobbySettings } from "@/lib/lobby/types";
import { getErrorMessage } from "@/lib/errors";

async function requireLobbyUser(): Promise<LobbyUser> {
  const { userId } = await auth();

  if (!userId) {
    throw new Error("unauthorized");
  }

  const user = await currentUser();
  const displayName =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
    user?.username ||
    user?.emailAddresses.at(0)?.emailAddress ||
    "Manager";

  return { userId, displayName, imageUrl: user?.imageUrl ?? null };
}

function toActionError(error: unknown, fallback: string): ActionResult {
  if (isRedirectError(error)) {
    throw error;
  }

  return { ok: false, error: getErrorMessage(error, fallback) };
}

export async function createGameAction(_prevState: ActionResult, formData: FormData): Promise<ActionResult> {
  try {
    await createGame(formData);
    return { ok: true };
  } catch (error) {
    return toActionError(error, "Room konnte nicht erstellt werden.");
  }
}

export async function joinGameAction(_prevState: ActionResult, formData: FormData): Promise<ActionResult> {
  try {
    await joinGame(formData);
    return { ok: true };
  } catch (error) {
    return toActionError(error, "Room konnte nicht betreten werden.");
  }
}

async function createGame(formData: FormData) {
  const user = await requireLobbyUser();
  const db = getDb();
  const settingsBase: LobbySettings = parseLobbySettings({
    starting_money: formData.get("starting_money") ?? undefined,
    max_draft_stars: formData.get("max_draft_stars") ?? undefined,
    turn_timeout_seconds: formData.get("turn_timeout_seconds") ?? undefined,
    prestige_target: formData.get("prestige_target") ?? undefined,
    season_cap: formData.get("season_cap") ?? undefined,
    continental_cup_enabled: formData.get("continental_cup_enabled") ?? undefined,
    sponsoring_enabled: formData.get("sponsoring_enabled") ?? undefined,
    archetypes_enabled: formData.get("archetypes_enabled") ?? undefined,
    cpu_team_ids: formData.get("cpu_team_ids") ?? undefined,
    ruleset: formData.get("ruleset") ?? undefined,
    double_round_robin: formData.get("double_round_robin") ?? undefined,
  });
  const cpuValidation = await validateCpuTeamSelection(db, parseCpuTeamIdsFromFormData(formData), settingsBase);
  if (!cpuValidation.ok) {
    throw new Error(cpuValidation.error);
  }
  const clubSelectionResult = parseClubSelectionFromFormData(formData);
  if (!clubSelectionResult.ok) {
    throw new Error(clubSelectionResult.error);
  }

  const game = await createLobbyGame(db, {
    user,
    settings: { ...settingsBase, cpu_team_ids: cpuValidation.ids },
    clubSelection: clubSelectionResult.selection,
  });

  revalidatePath("/lobby");
  redirect(`/games/${game.room_code}`);
}

async function joinGame(formData: FormData) {
  const user = await requireLobbyUser();
  const roomCode = normalizeRoomCode(String(formData.get("room_code") || ""));
  const clubSelectionResult = parseClubSelectionFromFormData(formData);

  if (!validateRoomCode(roomCode)) {
    throw new Error("Bitte gib einen gültigen Room-Code ein.");
  }

  if (!clubSelectionResult.ok) {
    throw new Error(clubSelectionResult.error);
  }

  const result = await joinLobbyGame(getDb(), { roomCode, user, clubSelection: clubSelectionResult.selection });
  if (!result.ok) {
    throw new Error(result.error);
  }

  revalidatePath("/lobby");
  redirect(`/games/${result.game.room_code}`);
}

export async function updateClubNameAction(gameId: string, clubName: string): Promise<ActionResult> {
  try {
    const { userId } = await requireLobbyUser();
    const clubNameResult = validateClubName(clubName);

    if (!clubNameResult.ok) {
      return { ok: false, error: clubNameResult.error };
    }

    await setLobbyClubName(getDb(), gameId, userId, clubNameResult.value);
    revalidatePath(`/games/${gameId}/lobby`);
    revalidatePath("/lobby");
    return { ok: true, message: "Clubname gespeichert." };
  } catch (error) {
    return toActionError(error, "Clubname konnte nicht gespeichert werden.");
  }
}

export async function setReadyAction(gameId: string, ready: boolean): Promise<ActionResult> {
  try {
    const { userId } = await requireLobbyUser();
    await setLobbyClubReady(getDb(), gameId, userId, ready);
    revalidatePath(`/games/${gameId}/lobby`);
    revalidatePath("/lobby");
    return { ok: true };
  } catch (error) {
    return toActionError(error, "Bereit-Status konnte nicht geaendert werden.");
  }
}

export async function selectPhilosophyAction(gameId: string, philosophyId: string): Promise<ActionResult> {
  try {
    const { userId } = await requireLobbyUser();

    if (!isValidPhilosophyId(philosophyId)) {
      return { ok: false, error: "Ungültige Vereinsphilosophie." };
    }

    const result = await chooseLobbyPhilosophy(getDb(), gameId, userId, philosophyId);
    if (!result.ok) {
      return result;
    }

    revalidatePath(`/games/${result.game.room_code}/lobby`);
    revalidatePath("/lobby");
    return { ok: true, message: "Vereinsphilosophie gespeichert." };
  } catch (error) {
    return toActionError(error, "Philosophie konnte nicht gespeichert werden.");
  }
}

export async function updateGameLengthAction(_prevState: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const { userId } = await requireLobbyUser();
    const gameId = String(formData.get("game_id") ?? "");
    const saved = await updateGameLength(getDb(), {
      gameId,
      userId,
      prestigeTarget: parsePrestigeTarget(formData.get("prestige_target"), DEFAULT_GAME_LENGTH.prestigeTarget),
      seasonCap: parseSeasonCap(formData.get("season_cap")),
    });
    if (!saved) {
      return { ok: false, error: "Die Spiellänge kann nur der Host in der Lobby ändern." };
    }

    revalidatePath("/lobby");
    return { ok: true, message: "Spiellänge gespeichert." };
  } catch (error) {
    return toActionError(error, "Spiellänge konnte nicht gespeichert werden.");
  }
}

export async function startGameAction(gameId: string): Promise<ActionResult> {
  try {
    const { userId } = await requireLobbyUser();
    const result = await startLobbyGame(getDb(), gameId, userId);
    if (!result.ok) {
      return result;
    }

    revalidatePath(`/games/${result.game.room_code}/lobby`);
    revalidatePath("/lobby");
    return { ok: true, message: "Spiel gestartet." };
  } catch (error) {
    return toActionError(error, "Spiel konnte nicht gestartet werden.");
  }
}

export async function saveGameAction(gameId: string): Promise<ActionResult> {
  try {
    const { userId } = await requireLobbyUser();
    const result = await saveLobbyGame(getDb(), gameId, userId);
    if (!result.ok) {
      return result;
    }

    revalidatePath(`/games/${result.game.room_code}/lobby`);
    revalidatePath("/lobby");
    return { ok: true, message: "Spielstand gespeichert." };
  } catch (error) {
    return toActionError(error, "Spielstand konnte nicht gespeichert werden.");
  }
}

export async function normalizeClubNameAction(clubName: string) {
  return normalizeClubName(clubName);
}
