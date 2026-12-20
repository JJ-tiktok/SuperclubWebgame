import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getMatchdaySummary } from "@/lib/lobby/matchday-summary";

const names: Record<string, string> = { a: "Alpha", b: "Beta", c: "Gamma", d: "Delta" };

function fixture(id: string, matchday: number, home: string, away: string, thirds?: [number, number]) {
  const done = Boolean(thirds);
  const [h, a] = thirds ?? [0, 0];
  return {
    id,
    matchday,
    status: done ? ("completed" as const) : ("scheduled" as const),
    home_participant_id: home,
    away_participant_id: away,
    home_participant: { display_name: names[home], club_id: home === "a" ? "club-a" : null },
    away_participant: { display_name: names[away], club_id: away === "a" ? "club-a" : null },
    home_third_points: done ? h : null,
    away_third_points: done ? a : null,
    home_score: done ? (h > a ? 3 : h === a ? 1 : 0) : null,
    away_score: done ? (a > h ? 3 : h === a ? 1 : 0) : null,
  };
}

describe("matchday summary", () => {
  it("is empty before the first matchday is complete", () => {
    assert.equal(getMatchdaySummary([fixture("1", 1, "a", "b", [2, 1]), fixture("2", 1, "c", "d")], "club-a"), null);
  });

  it("shows the last complete matchday with the own match first and rank changes", () => {
    const fixtures = [
      fixture("1", 1, "a", "b", [2, 1]),
      fixture("2", 1, "c", "d", [3, 0]),
      fixture("3", 2, "c", "b", [2, 1]),
      fixture("4", 2, "d", "a", [3, 0]),
      fixture("5", 3, "a", "c"),
      fixture("6", 3, "b", "d", [1, 1]),
    ];
    const summary = getMatchdaySummary(fixtures, "club-a")!;
    assert.equal(summary.matchday, 2);
    assert.equal(summary.results[0].fixtureId, "4", "own match first");
    assert.equal(summary.results[0].isOwn, true);

    const own = summary.table.find((row) => row.isOwn)!;
    assert.equal(own.previousRank, 2, "after matchday 1: Gamma 3:0, Alpha 2:1");
    assert.equal(own.rank, 3, "Delta overtakes on third difference");
    assert.equal(summary.table[0].name, "Gamma");
  });

  it("has no previous rank on the first matchday", () => {
    const summary = getMatchdaySummary([fixture("1", 1, "a", "b", [2, 1]), fixture("2", 2, "a", "c")], "club-a")!;
    assert.equal(summary.table.every((row) => row.previousRank === null), true);
  });
});
