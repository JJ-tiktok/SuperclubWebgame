/**
 * Pure helper functions extracted from `game-dashboard.tsx`.
 *
 * These have no JSX or React-state dependencies and are safe to import from
 * any client component. Keeping them here lets us shrink the dashboard shell
 * and reuse the formatters from the not-yet-extracted per-view modules.
 */

import { getDeadlineActionLabel } from "@/lib/lobby/deadline";
import { getScoutingActionLabel } from "@/lib/lobby/scouting";
import { canTrainOwnedPlayer, getTrainingReasonLabel } from "@/lib/lobby/training";
import { resolveEffectiveClubStatus } from "@/lib/lobby/club-status";
import type { LobbyClub } from "@/lib/lobby/types";

export type GameView =
  | "dashboard"
  | "squad"
  | "grounds"
  | "lineup"
  | "matchday"
  | "transfer"
  | "table"
  | "settings"
  | "draft"
  | "training"
  | "scouting"
  | "deadline"
  | "continental"
  | "hall_of_fame"
  | "prestige"
  | "office"
  | "chronicle"
  | "game_end";

export const GAME_VIEWS: GameView[] = [
  "dashboard",
  "squad",
  "grounds",
  "lineup",
  "matchday",
  "transfer",
  "table",
  "hall_of_fame",
  "prestige",
  "office",
  "chronicle",
  "game_end",
  "settings",
  "draft",
  "training",
  "scouting",
  "deadline",
  "continental",
];

export function normalizeView(value: string | undefined, phase?: string): GameView {
  if ((!value || value === "dashboard") && phase === "completed") {
    return "game_end";
  }

  return GAME_VIEWS.includes(value as GameView) ? (value as GameView) : "dashboard";
}

/**
 * From one million up always in "Mio. €" with at most one decimal, so 1.040 Mio.
 * does not collapse to "1 Mrd." and hide what a manager can really spend.
 */
export function formatMoney(value: number): string {
  if (Math.abs(value) >= 1_000_000) {
    return `${new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 }).format(value / 1_000_000)}\u00a0Mio.\u00a0€`;
  }
  return new Intl.NumberFormat("de-DE", {
    currency: "EUR",
    maximumFractionDigits: 0,
    notation: "compact",
    style: "currency",
  }).format(value);
}

export function formatStars(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function formatSavedAt(value: string): string {
  return new Intl.DateTimeFormat("de-DE", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

export function formatSavedLine(value: string | null | undefined): string {
  return value ? `Zuletzt gespeichert: ${formatSavedAt(value)}` : "Spielstand geladen";
}

export function getClubStatusLabel(status: LobbyClub["status"]): string {
  const labels: Record<string, string> = {
    established: "Etabliert",
    mid_table: "Mittlerer Tabellenplatz",
    newly_promoted: "Neu aufgestiegen",
    title_contender: "Titelanwärter",
  };

  return labels[status ?? "newly_promoted"] ?? "Neu aufgestiegen";
}

export function getEffectiveClubStatusLabel(club: LobbyClub | undefined, seasonNumber: number) {
  if (!club) {
    return getClubStatusLabel("newly_promoted");
  }
  return getClubStatusLabel(resolveEffectiveClubStatus(club, seasonNumber));
}

export function getTurnFallback(phase: string, isHost: boolean): string {
  if (phase === "lobby") {
    return isHost ? "Host" : "Wartet";
  }
  return "Alle Manager";
}

export function getTrainingDisabledLabel(
  trainingEnabled: boolean,
  check: ReturnType<typeof canTrainOwnedPlayer>,
): string {
  if (!trainingEnabled) {
    return "Phase gesperrt";
  }
  return check.ok ? "Trainieren" : getTrainingReasonLabel(check.reason);
}

export function getScoutingCheckLabel(
  check: { ok: true } | { ok: false; reason: string },
): string {
  return check.ok ? "OK" : getScoutingActionLabel(check.reason);
}

export function getDeadlineBidTitle(money: number, nextBid: number, squadSize: number): string {
  if (squadSize >= 23) {
    return getDeadlineActionLabel("squad_full");
  }
  if (money < nextBid) {
    return getDeadlineActionLabel("insufficient_money");
  }
  return "Gebot abgeben";
}

export function getAuctionStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    open: "aktiv",
    passed: "nicht verkauft",
    resolved: "verkauft",
    resolving: "wird aufgelöst",
    scheduled: "wartet",
  };
  return labels[status] ?? status;
}

export function getAuctionBadgeTone(status: string): "neutral" | "green" | "blue" | "red" {
  if (status === "open") return "green";
  if (status === "resolved") return "blue";
  if (status === "passed") return "red";
  return "neutral";
}

export function getInvestmentLabel(action: string): string {
  const labels: Record<string, string> = {
    analytics: "Analyse-Zentrum",
    construction_yard: "Bauhof",
    medical: "Medizin-Zentrum",
    scouting: "Scouting",
    stadium: "Stadion",
    staff: "Mitarbeiter",
    training: "Training",
    youth_academy: "NLZ",
  };
  return labels[action] ?? action;
}

export function getThirdLabel(label: "away_attack" | "home_attack" | "midfield"): string {
  const labels = {
    away_attack: "Auswärts greift an",
    home_attack: "Heim greift an",
    midfield: "Mittelfeld",
  } as const;
  return labels[label];
}
