import type { LobbyPhase } from "@/lib/lobby/types";

export type MusicTrack = "lobby" | "spieltag" | "saisonende";
export type MusicSettings = { enabled: boolean; /** 0 to 100 */ volume: number };

/** Off until the player turns it on, and quiet then. */
export const DEFAULT_MUSIC: MusicSettings = { enabled: false, volume: 40 };

const MATCH_PHASES: LobbyPhase[] = ["deadline_day", "prematch", "match", "season", "champions_league"];
const CLOSING_PHASES: LobbyPhase[] = ["season_end", "completed"];

export function getMusicTrack(phase: LobbyPhase): MusicTrack {
  if (MATCH_PHASES.includes(phase)) return "spieltag";
  if (CLOSING_PHASES.includes(phase)) return "saisonende";
  return "lobby";
}

export function parseMusicSettings(raw: string | null): MusicSettings {
  const match = /^(on|off):(\d{1,3})$/.exec(raw ?? "");
  if (!match) return DEFAULT_MUSIC;
  return { enabled: match[1] === "on", volume: Math.min(100, Number(match[2])) };
}

export function formatMusicSettings({ enabled, volume }: MusicSettings): string {
  return `${enabled ? "on" : "off"}:${Math.round(Math.min(100, Math.max(0, volume)))}`;
}
