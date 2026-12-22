/**
 * Which rules a game is played with. Chosen once when the game is created;
 * games without a value (all older saves) keep the classic rules.
 */
import type { LobbySettings } from "./types";

export type Ruleset = NonNullable<LobbySettings["ruleset"]>;

export const RULESETS: Array<{ id: Ruleset; label: string; tagline: string; highlights: string[] }> = [
  {
    id: "superclub_2",
    label: "Superclub 2.0",
    tagline: "Neue Regeln für längere Spannung",
    highlights: [
      "Vertragspoker um auslaufende Stars",
      "CPU-Liga wächst mit euren Kadern",
      "Vorstandsziele, Derbys und Ansprache",
      "Scouting-Auftrag und Talentauswahl im NLZ",
      "Superclub Zeitung nach jeder Saison",
    ],
  },
  {
    id: "classic",
    label: "Klassische Regeln",
    tagline: "So wie bisher gespielt",
    highlights: ["Alle bisherigen Regeln unverändert", "Feste CPU-Gegner in der Liga"],
  },
];

export function parseRuleset(value: unknown): Ruleset {
  return value === "superclub_2" ? "superclub_2" : "classic";
}

export function isSuperclub2(settings?: Pick<LobbySettings, "ruleset"> | null) {
  return settings?.ruleset === "superclub_2";
}

export function getRulesetLabel(settings?: Pick<LobbySettings, "ruleset"> | null) {
  return isSuperclub2(settings) ? "Superclub 2.0" : "Klassische Regeln";
}
