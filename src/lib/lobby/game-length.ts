/**
 * How long a game runs: the prestige target and an optional season cap are set
 * in the lobby, and the host can announce the last season in a running game.
 */
import type { LobbyPhase, LobbySettings } from "@/lib/lobby/types";

export const MIN_PRESTIGE_TARGET = 5;
export const MAX_PRESTIGE_TARGET = 1000;
export const MIN_SEASON_CAP = 1;
export const MAX_SEASON_CAP = 50;

export type GameLengthPresetId = "short" | "normal" | "long";

/** Targets come from the balancing simulator: a normal game should end after 7 to 9 seasons. */
export const GAME_LENGTH_PRESETS: Array<{ id: GameLengthPresetId; label: string; prestigeTarget: number; seasonCap: number }> = [
  { id: "short", label: "Kurz", prestigeTarget: 25, seasonCap: 6 },
  { id: "normal", label: "Normal", prestigeTarget: 50, seasonCap: 10 },
  { id: "long", label: "Lang", prestigeTarget: 80, seasonCap: 15 },
];
export const DEFAULT_GAME_LENGTH = GAME_LENGTH_PRESETS[1];

/** Superclub 2.0 hands out more prestige (board goals, derbys, more titles), so its targets are higher. */
const SUPERCLUB2_GAME_LENGTH_PRESETS: typeof GAME_LENGTH_PRESETS = [
  { id: "short", label: "Kurz", prestigeTarget: 50, seasonCap: 6 },
  { id: "normal", label: "Normal", prestigeTarget: 75, seasonCap: 10 },
  { id: "long", label: "Lang", prestigeTarget: 120, seasonCap: 15 },
];

export function getGameLengthPresets(ruleset?: LobbySettings["ruleset"]) {
  return ruleset === "superclub_2" ? SUPERCLUB2_GAME_LENGTH_PRESETS : GAME_LENGTH_PRESETS;
}

export function getDefaultGameLength(ruleset?: LobbySettings["ruleset"]) {
  return getGameLengthPresets(ruleset)[1];
}

type FinalSeasonSettings = Pick<LobbySettings, "seasonNumber" | "season_cap" | "final_season_number">;

function toSeason(value: unknown): number | null {
  const season = Math.trunc(Number(value ?? 0));
  return Number.isFinite(season) && season > 0 ? season : null;
}

export function getSeasonCap(settings?: Pick<LobbySettings, "season_cap"> | null) {
  return toSeason(settings?.season_cap);
}

/** The last season of the game as far as it is known: triggered, announced or capped, whichever comes first. */
export function getFinalSeasonNumber(settings?: Pick<LobbySettings, "season_cap" | "final_season_number"> | null): number | null {
  const known = [toSeason(settings?.final_season_number), getSeasonCap(settings)].filter((season): season is number => season !== null);
  return known.length > 0 ? Math.min(...known) : null;
}

const BEFORE_KICKOFF_PHASES: LobbyPhase[] = [
  "draft",
  "off_season",
  "offseason_finance",
  "offseason_training",
  "offseason_scouting",
  "offseason_investments",
  "deadline_day",
];

/** The next season that has not kicked off yet. The off-season already carries the number of the season it leads into. */
export function getNextSeasonToStart(phase: LobbyPhase, settings?: Pick<LobbySettings, "seasonNumber"> | null) {
  const current = Number(settings?.seasonNumber ?? 1);
  return BEFORE_KICKOFF_PHASES.includes(phase) ? current : current + 1;
}

export type AnnounceFinalSeasonCheck = { ok: true; season: number } | { ok: false; reason: string };

/** Whether the host can make the next season the last one. */
export function checkAnnounceFinalSeason(phase: LobbyPhase, settings?: FinalSeasonSettings | null): AnnounceFinalSeasonCheck {
  if (phase === "lobby") return { ok: false, reason: "Das Spiel hat noch nicht begonnen." };
  if (phase === "completed") return { ok: false, reason: "Das Spiel ist schon beendet." };
  const season = getNextSeasonToStart(phase, settings);
  const known = getFinalSeasonNumber(settings);
  if (known !== null && known <= season) return { ok: false, reason: `Saison ${known} ist bereits die letzte Saison.` };
  return { ok: true, season };
}

export function parsePrestigeTarget(value: unknown, fallback: number) {
  const target = Math.trunc(Number(value));
  if (value === null || value === undefined || value === "" || !Number.isFinite(target) || target <= 0) return fallback;
  return Math.min(Math.max(target, MIN_PRESTIGE_TARGET), MAX_PRESTIGE_TARGET);
}

/** An empty value or 0 means no cap. */
export function parseSeasonCap(value: unknown): number | undefined {
  const cap = Math.trunc(Number(value ?? 0));
  if (!Number.isFinite(cap) || cap <= 0) return undefined;
  return Math.min(Math.max(cap, MIN_SEASON_CAP), MAX_SEASON_CAP);
}
