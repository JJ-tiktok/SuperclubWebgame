import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildCpuShootoutTeam,
  buildHumanShootoutTeam,
  parseShootoutPicks,
  playShootout,
  randomShootoutPicks,
  toPublicPartialResult,
  type ShootoutCorner,
  type ShootoutPicks,
  type ShootoutTeam,
} from "@/lib/lobby/shootout";

const team = (stars: number, keeper = stars): ShootoutTeam => ({
  keeper: { name: "TW", stars: keeper },
  shooters: Array.from({ length: 10 }, (_, index) => ({ name: `S${index + 1}`, stars })),
});
const five = (corner: ShootoutCorner) => Array.from({ length: 5 }, () => corner);
const picks = (shot: ShootoutCorner, dive: ShootoutCorner): ShootoutPicks => ({ shots: five(shot), dives: five(dive) });

describe("shootout", () => {
  it("a wrong corner is always a goal, however weak the shooter is", () => {
    const { kicks } = playShootout({ home: team(0), away: team(6) }, { home: picks("left", "left"), away: picks("left", "right") });
    const home = kicks.filter((kick) => kick.side === "home" && kick.round <= 5);
    assert.ok(home.length > 0 && home.every((kick) => kick.goal && kick.duel === null));
  });

  it("a right corner is a duel, and a tie goes to the keeper", () => {
    // Every die shows the same number.
    const equal = playShootout({ home: team(3), away: team(3) }, { home: picks("left", "right"), away: picks("left", "left") }, () => 0);
    assert.deepEqual(equal.kicks[0].duel, { shooter_die: 1, keeper_die: 1 });
    assert.equal(equal.kicks[0].goal, false);
    const stronger = playShootout({ home: team(4), away: team(3) }, { home: picks("left", "right"), away: picks("left", "left") }, () => 0);
    assert.equal(stronger.kicks[0].goal, true);
  });

  it("stops as soon as it is decided", () => {
    // Home always scores, away never: 3:0 after three rounds.
    const result = playShootout({ home: team(3), away: team(3) }, { home: picks("left", "center"), away: picks("center", "right") }, () => 0);
    assert.deepEqual([result.home_goals, result.away_goals, result.winner, result.kicks.length], [3, 0, "home", 6]);
  });

  it("goes to sudden death after five equal rounds and always finds a winner", () => {
    let suddenDeaths = 0;
    let homeWins = 0;
    const runs = 4000;
    for (let run = 0; run < runs; run += 1) {
      const result = playShootout({ home: team(3), away: team(3) }, { home: randomShootoutPicks(), away: randomShootoutPicks() });
      assert.notEqual(result.home_goals, result.away_goals);
      assert.equal(result.winner, result.home_goals > result.away_goals ? "home" : "away");
      if (result.kicks.length > 10) {
        suddenDeaths += 1;
        assert.equal(result.kicks.length % 2, 0, "beide schiessen gleich oft");
        assert.equal(Math.abs(result.home_goals - result.away_goals), 1);
      }
      if (result.winner === "home") homeWins += 1;
    }
    assert.ok(suddenDeaths > 0);
    assert.ok(Math.abs(homeWins / runs - 0.5) < 0.05, `kein Heimvorteil: ${homeWins / runs}`);
  });

  it("ends even if nobody ever misses", () => {
    const result = playShootout({ home: team(20, 0), away: team(20, 0) }, { home: picks("left", "right"), away: picks("left", "right") });
    assert.notEqual(result.home_goals, result.away_goals);
  });

  it("accepts only complete, valid corners", () => {
    assert.ok(parseShootoutPicks(five("left"), five("right")));
    assert.equal(parseShootoutPicks(five("left").slice(1), five("right")), null);
    assert.equal(parseShootoutPicks([...five("left").slice(1), "top"], five("right")), null);
  });

  it("the best outfield starters shoot first", () => {
    const row = (display_name: string, current_zone: string, current_stars: number) => ({ display_name, current_zone, current_stars });
    const built = buildHumanShootoutTeam([row("Tor", "GK", 5), row("A", "DEF", 2), row("B", "ATT", 4), row("C", "MID", 3)]);
    assert.deepEqual(built.keeper, { name: "Tor", stars: 5 });
    assert.deepEqual(built.shooters.map((player) => player.name), ["B", "C", "A"]);
    assert.equal(buildHumanShootoutTeam([]).shooters.length, 1);
    assert.equal(buildCpuShootoutTeam({ ATT: 11, MID: 11, DEF: 11 }).keeper.stars, 3);
  });

  it("never sends the chosen corners to the browser", () => {
    const stored = { thirds: [], shootout: { home: team(3), away: team(3), picks: { home: picks("left", "right"), away: null } } };
    const shown = toPublicPartialResult(stored)!;
    assert.equal(JSON.stringify(shown).includes("left"), false);
    assert.equal(JSON.stringify(shown).includes("picks"), false);
    const shootout = shown.shootout as { home_ready: boolean; away_ready: boolean };
    assert.deepEqual([shootout.home_ready, shootout.away_ready], [true, false]);
  });
});
