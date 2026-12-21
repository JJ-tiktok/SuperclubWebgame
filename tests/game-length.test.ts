import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkAnnounceFinalSeason, getFinalSeasonNumber, getNextSeasonToStart, parsePrestigeTarget, parseSeasonCap } from "@/lib/lobby/game-length";
import { getNextLobbyPhase, isFinalSeason } from "@/lib/lobby/phases";
import { getContinentalPrestige, getPrestigeEarningRules, getPrestigeTarget } from "@/lib/lobby/prestige";
import { parseLobbySettings } from "@/lib/lobby/rules";

describe("Spiellänge", () => {
  it("nimmt die früheste bekannte letzte Saison", () => {
    assert.equal(getFinalSeasonNumber({}), null);
    assert.equal(getFinalSeasonNumber({ season_cap: 10 }), 10);
    assert.equal(getFinalSeasonNumber({ season_cap: 10, final_season_number: 7 }), 7);
    assert.equal(getFinalSeasonNumber({ season_cap: 6, final_season_number: 7 }), 6);
  });

  it("beendet das Spiel nach der letzten Saison, mit Cup in geraden Saisons", () => {
    assert.equal(getNextLobbyPhase("season_end", { seasonNumber: 7, season_cap: 7 }), "completed");
    assert.equal(getNextLobbyPhase("season_end", { seasonNumber: 6, season_cap: 7 }), "champions_league");
    assert.equal(getNextLobbyPhase("champions_league", { seasonNumber: 6, season_cap: 7 }), "off_season");
    assert.equal(getNextLobbyPhase("season_end", { seasonNumber: 8, season_cap: 8 }), "champions_league");
    assert.equal(getNextLobbyPhase("champions_league", { seasonNumber: 8, season_cap: 8 }), "completed");
  });

  it("lässt Spielstände ohne Limit weiterlaufen", () => {
    assert.equal(isFinalSeason({ seasonNumber: 30 }), false);
    assert.equal(getPrestigeTarget({}), 100);
  });

  it("macht die nächste noch nicht angepfiffene Saison zur letzten", () => {
    assert.equal(getNextSeasonToStart("off_season", { seasonNumber: 5 }), 5);
    assert.equal(getNextSeasonToStart("deadline_day", { seasonNumber: 5 }), 5);
    assert.equal(getNextSeasonToStart("season", { seasonNumber: 5 }), 6);
    assert.equal(getNextSeasonToStart("season_end", { seasonNumber: 5 }), 6);
    assert.equal(getNextSeasonToStart("champions_league", { seasonNumber: 6 }), 7);
  });

  it("lehnt das Einleiten ab, wenn es nichts mehr ändert", () => {
    assert.deepEqual(checkAnnounceFinalSeason("season", { seasonNumber: 5, season_cap: 10 }), { ok: true, season: 6 });
    assert.equal(checkAnnounceFinalSeason("season", { seasonNumber: 5, season_cap: 6 }).ok, false);
    assert.equal(checkAnnounceFinalSeason("season", { seasonNumber: 5, final_season_number: 5 }).ok, false);
    assert.equal(checkAnnounceFinalSeason("lobby", { seasonNumber: 1 }).ok, false);
    assert.equal(checkAnnounceFinalSeason("completed", { seasonNumber: 5 }).ok, false);
  });

  it("liest Ziel und Limit aus dem Formular", () => {
    assert.equal(parsePrestigeTarget("50", 35), 50);
    assert.equal(parsePrestigeTarget("", 35), 35);
    assert.equal(parsePrestigeTarget("-4", 35), 35);
    assert.equal(parseSeasonCap(""), undefined);
    assert.equal(parseSeasonCap("8"), 8);
    assert.equal(parseSeasonCap("9999"), 50);
    assert.equal(parseLobbySettings().season_cap, 10);
    assert.equal("season_cap" in parseLobbySettings({ season_cap: "" }), false);
    assert.equal(parseLobbySettings({ season_cap: "7", prestige_target: "42" }).season_cap, 7);
    assert.equal(parseLobbySettings({ season_cap: "7", prestige_target: "42" }).prestige_target, 42);
  });
});

describe("Prestige im Continental Cup", () => {
  const points = (format: "classic_32" | "manager_16", isWinner: boolean, eliminatedRound: number | null) =>
    getContinentalPrestige(format, { isWinner, eliminatedRound })?.points ?? 0;

  it("zählt im 16er-Cup nur die höchste Runde", () => {
    assert.deepEqual([16, 8, 4, 2].map((round) => points("manager_16", false, round)), [0, 2, 4, 7]);
    assert.equal(points("manager_16", true, null), 12);
  });

  it("behält für alte Spielstände die alten Punkte", () => {
    assert.deepEqual([16, 8, 4, 2].map((round) => points("classic_32", false, round)), [0, 0, 0, 10]);
    assert.equal(points("classic_32", true, null), 20);
  });

  it("zeigt die Regeln passend zum Spielstand", () => {
    const cupPoints = (settings: Parameters<typeof getPrestigeEarningRules>[0]) =>
      getPrestigeEarningRules(settings).filter((rule) => rule.label.startsWith("Continental")).map((rule) => rule.points);
    assert.deepEqual(cupPoints({ continental_format: "manager_16" }), ["+12", "+7", "+4", "+2"]);
    assert.deepEqual(cupPoints({}), ["+20", "+10"]);
    assert.deepEqual(cupPoints({ continental_cup_enabled: false }), []);
  });
});
