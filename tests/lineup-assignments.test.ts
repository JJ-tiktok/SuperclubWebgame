import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_GIVEN_KEEPER_ID,
  applyDefaultGivenKeeperToLineupPowerPlayers,
  buildBestAssignments,
  buildInitialAssignments,
  ensureDefaultKeeper,
  ensureGoalkeeperAssigned,
  getFormationCounts,
  getLineupOrderKey,
  rebuildLineupAssignments,
  shouldUseDefaultGivenKeeper,
  stripUnavailableAssignments,
  type FormationSlot,
  type LineupAssignmentCard,
} from "@/lib/lobby/lineup-assignments";
import { calculateLineupPower } from "@/lib/lobby/lineup-power";

const gkSlot: FormationSlot = { id: "gk", label: "GK", required: true, x: 50, y: 89, zone: "GK" };
const defSlot: FormationSlot = { id: "def-1", label: "DEF", required: true, x: 50, y: 72, zone: "DEF" };
const formation442: FormationSlot[] = [
  { id: "att-1", label: "ATT", required: true, x: 38, y: 16, zone: "ATT" },
  { id: "att-2", label: "ATT", required: true, x: 62, y: 16, zone: "ATT" },
  { id: "mid-1", label: "MID", required: true, x: 18, y: 44, zone: "MID" },
  { id: "mid-2", label: "MID", required: true, x: 40, y: 44, zone: "MID" },
  { id: "mid-3", label: "MID", required: true, x: 60, y: 44, zone: "MID" },
  { id: "mid-4", label: "MID", required: true, x: 82, y: 44, zone: "MID" },
  { id: "def-1", label: "DEF", required: true, x: 18, y: 72, zone: "DEF" },
  { id: "def-2", label: "DEF", required: true, x: 40, y: 72, zone: "DEF" },
  { id: "def-3", label: "DEF", required: true, x: 60, y: 72, zone: "DEF" },
  { id: "def-4", label: "DEF", required: true, x: 82, y: 72, zone: "DEF" },
  gkSlot,
];

function keeper(overrides: Partial<LineupAssignmentCard> = {}): LineupAssignmentCard {
  return {
    ageGroup: "prime",
    cardStyle: { tier: "standard", theme: "dark" },
    chemistry: { left: false, right: false, symbol: "star" },
    id: "keeper-1",
    market: { currency: "M", scoutingFee: 0, transferFee: 0 },
    name: "Keeper",
    position: "GK",
    positions: ["GK"],
    role: "TW",
    skill: { current: 3, max: 4, potential: 4 },
    sourceZone: "GK",
    ...overrides,
  };
}

function fieldPlayer(id: string, zone: "ATT" | "DEF" | "MID"): LineupAssignmentCard {
  return {
    ageGroup: "prime",
    cardStyle: { tier: "standard", theme: "dark" },
    chemistry: { left: false, right: false, symbol: "star" },
    id,
    market: { currency: "M", scoutingFee: 0, transferFee: 0 },
    name: id,
    position: zone,
    positions: [zone],
    role: zone,
    skill: { current: 3, max: 4, potential: 4 },
    sourceZone: zone,
  };
}

describe("lineup-assignments", () => {
  it("does not place injured goalkeeper with sourceZone GK into GK slot", () => {
    const injuredKeeper = keeper({ injured: true, sourceZone: "GK" });
    const assignments = buildInitialAssignments([injuredKeeper], [gkSlot, defSlot], true);

    assert.equal(assignments[gkSlot.id], undefined);
  });

  it("keeps injury block when rebuilding formation with fillRemaining", () => {
    const injuredKeeper = keeper({ injured: true, sourceZone: "GK" });
    const squad = [
      injuredKeeper,
      fieldPlayer("def-a", "DEF"),
      fieldPlayer("mid-a", "MID"),
      fieldPlayer("mid-b", "MID"),
      fieldPlayer("mid-c", "MID"),
      fieldPlayer("mid-d", "MID"),
      fieldPlayer("att-a", "ATT"),
      fieldPlayer("att-b", "ATT"),
      fieldPlayer("def-b", "DEF"),
      fieldPlayer("def-c", "DEF"),
      fieldPlayer("def-d", "DEF"),
    ];

    const first = rebuildLineupAssignments(squad, formation442, true);
    const second = rebuildLineupAssignments(squad, formation442, true);

    assert.equal(first[gkSlot.id], DEFAULT_GIVEN_KEEPER_ID);
    assert.equal(second[gkSlot.id], DEFAULT_GIVEN_KEEPER_ID);
    assert.notEqual(first[gkSlot.id], injuredKeeper.id);
  });

  it("injects Given and auto-assigns GK when only injured keeper remains", () => {
    const injuredKeeper = keeper({ injured: true, sourceZone: "bench" });
    const pool = ensureDefaultKeeper([injuredKeeper]);
    const assignments = rebuildLineupAssignments([injuredKeeper], [gkSlot], true);
    const cardById = new Map(pool.map((card) => [card.id, card]));
    const counts = getFormationCounts(assignments, cardById, [gkSlot]);

    assert.equal(pool.some((card) => card.id === DEFAULT_GIVEN_KEEPER_ID), true);
    assert.equal(assignments[gkSlot.id], DEFAULT_GIVEN_KEEPER_ID);
    assert.equal(counts.GK, 1);
  });

  it("stripUnavailableAssignments removes injured players from slots", () => {
    const injuredKeeper = keeper({ injured: true });
    const cardById = new Map([[injuredKeeper.id, injuredKeeper]]);
    const stripped = stripUnavailableAssignments({ [gkSlot.id]: injuredKeeper.id }, cardById);

    assert.deepEqual(stripped, {});
  });

  it("ensureGoalkeeperAssigned fills empty GK slot after stripping injured keeper", () => {
    const injuredKeeper = keeper({ injured: true });
    const pool = ensureDefaultKeeper([injuredKeeper]);
    const cardById = new Map(pool.map((card) => [card.id, card]));
    const stripped = stripUnavailableAssignments({ [gkSlot.id]: injuredKeeper.id }, cardById);
    const next = ensureGoalkeeperAssigned(stripped, pool, [gkSlot]);

    assert.equal(next[gkSlot.id], DEFAULT_GIVEN_KEEPER_ID);
  });

  it("uses fit keeper instead of Given when another goalkeeper is available", () => {
    const injuredKeeper = keeper({ id: "keeper-injured", injured: true, sourceZone: "bench" });
    const fitKeeper = keeper({ id: "keeper-fit", sourceZone: "bench" });
    const assignments = rebuildLineupAssignments([injuredKeeper, fitKeeper], [gkSlot], true);

    assert.equal(assignments[gkSlot.id], "keeper-fit");
    assert.notEqual(assignments[gkSlot.id], DEFAULT_GIVEN_KEEPER_ID);
  });

  it("adds Given to locked power when outfield lineup has no goalkeeper in squad", () => {
    const outfield = [
      { current_zone: "DEF", injured: false, current_stars: 3 },
      { current_zone: "DEF", injured: false, current_stars: 3 },
      { current_zone: "DEF", injured: false, current_stars: 3 },
      { current_zone: "DEF", injured: false, current_stars: 3 },
      { current_zone: "MID", injured: false, current_stars: 3 },
      { current_zone: "MID", injured: false, current_stars: 3 },
      { current_zone: "MID", injured: false, current_stars: 3 },
      { current_zone: "MID", injured: false, current_stars: 3 },
      { current_zone: "ATT", injured: false, current_stars: 3 },
      { current_zone: "ATT", injured: false, current_stars: 3 },
    ];

    assert.equal(
      shouldUseDefaultGivenKeeper({
        lineupPlayers: outfield,
        squadPlayers: outfield.map((player) => ({ injured: player.injured, player: { position: "DEF" } })),
      }),
      true,
    );

    const powers = calculateLineupPower(
      applyDefaultGivenKeeperToLineupPowerPlayers(
        outfield.map((player, index) => ({
          current_stars: player.current_stars,
          current_zone: player.current_zone,
          id: `p-${index}`,
        })),
        outfield.map((player) => ({ injured: player.injured, player: { position: "DEF" } })),
      ),
    );

    assert.equal(powers.DEF.base, 13);
  });
});

describe("buildBestAssignments", () => {
  it("fills every slot with the strongest fit players and benches the rest", () => {
    const strong = (id: string, zone: "ATT" | "DEF" | "MID", stars: number) => ({
      ...fieldPlayer(id, zone),
      skill: { current: stars, max: 5, potential: 5 },
      sourceZone: "bench",
    });
    const cards = [
      ...["d1", "d2", "d3", "d4", "d5"].map((id, i) => strong(id, "DEF", i + 1)),
      ...["m1", "m2", "m3", "m4"].map((id) => strong(id, "MID", 2)),
      strong("a1", "ATT", 1),
      strong("a2", "ATT", 4),
      { ...strong("a3", "ATT", 5), injured: true },
      { ...strong("x1", "MID", 3), positions: ["MID", "ATT"] as Array<"MID" | "ATT"> },
      keeper(),
    ];
    const assignments = buildBestAssignments(cards, formation442);
    const placed = new Set(Object.values(assignments));

    assert.equal(Object.keys(assignments).length, 11);
    assert.equal(assignments.gk, "keeper-1");
    assert.equal(placed.has("d1"), false, "weakest defender sits");
    assert.equal(placed.has("a3"), false, "injured player sits");
    assert.ok(placed.has("a2") && placed.has("x1"), "strong main-position players play");
  });
});

describe("buildBestAssignments with a thin position", () => {
  it("fills missing defenders out of position so the lineup is complete", () => {
    const cards = [
      fieldPlayer("d1", "DEF"),
      ...["m1", "m2", "m3", "m4", "m5", "m6"].map((id) => fieldPlayer(id, "MID")),
      ...["a1", "a2", "a3"].map((id) => fieldPlayer(id, "ATT")),
      keeper(),
    ];
    const assignments = buildBestAssignments(cards, formation442);
    assert.equal(Object.keys(assignments).length, 11);
    assert.equal(assignments.gk, "keeper-1");
  });
});

describe("buildBestAssignments with bonus stars", () => {
  const player = (id: string, zone: "ATT" | "DEF" | "MID", stars: number, left = false, right = false): LineupAssignmentCard => ({
    ...fieldPlayer(id, zone),
    chemistry: { left, right, symbol: "star" },
    skill: { current: stars, max: 6, potential: 6 },
    sourceZone: "bench",
  });
  const order = ["att-1", "att-2", "mid-1", "mid-2", "mid-3", "mid-4", "def-1", "def-2", "def-3", "def-4", "gk"];
  /** Strength as the match counts it. */
  const power = (cards: LineupAssignmentCard[], assignments: Record<string, string>, captain: { clubPlayerId: string; boost: number } | null = null, factor = 1) => {
    const byId = new Map(ensureDefaultKeeper(cards).map((card) => [card.id, card]));
    const result = calculateLineupPower(
      order.flatMap((slotId, index) => {
        const card = byId.get(assignments[slotId] ?? "");
        const slot = formation442.find((entry) => entry.id === slotId)!;
        return card
          ? [{ id: card.id, chemistry_left: card.chemistry.left, chemistry_right: card.chemistry.right, current_stars: card.skill.current, current_zone: slot.zone, lineup_slot: index, positions: card.positions }]
          : [];
      }),
      [{ type: "chemistry_multiplier", factor }],
      captain,
    );
    return result.ATT.total + result.MID.total + result.DEF.total;
  };
  const base = [
    ...["d1", "d2", "d3", "d4"].map((id) => player(id, "DEF", 3)),
    ...["m1", "m2", "m3", "m4"].map((id) => player(id, "MID", 3)),
    keeper(),
  ];

  it("orders equally strong players so that their links connect", () => {
    const cards = [player("a1", "ATT", 3, true, false), player("a2", "ATT", 3, false, true), ...base];
    const best = buildBestAssignments(cards, formation442);
    assert.deepEqual([best["att-1"], best["att-2"]], ["a2", "a1"]);
  });

  it("prefers two linked players over a slightly stronger one when staff doubles links", () => {
    const cards = [player("a1", "ATT", 4), player("a2", "ATT", 3, false, true), player("a3", "ATT", 3, true, false), ...base];
    const best = buildBestAssignments(cards, formation442, { chemistryMultiplier: 2 });
    assert.deepEqual([best["att-1"], best["att-2"]], ["a2", "a3"]);
  });

  it("plays the captain when the boost makes up for fewer stars", () => {
    const cards = [player("a1", "ATT", 4), player("a2", "ATT", 4), player("cap", "ATT", 3), ...base];
    assert.equal(Object.values(buildBestAssignments(cards, formation442)).includes("cap"), false);
    assert.equal(Object.values(buildBestAssignments(cards, formation442, { captainId: "cap", captainBoost: 2 })).includes("cap"), true);
  });

  it("is never beaten by thousands of random lineup changes", () => {
    let seed = 7;
    const random = (limit: number) => (seed = (seed * 48271) % 2147483647) % limit;
    for (let squad = 0; squad < 8; squad += 1) {
      const cards = [
        ...Array.from({ length: 21 }, (_, i) => player(`p${i}`, (["DEF", "MID", "ATT"] as const)[i % 3], 1 + random(5), random(2) === 0, random(2) === 0)),
        keeper({ chemistry: { left: true, right: true, symbol: "star" } }),
      ];
      const captain = { clubPlayerId: "p0", boost: 2 };
      const best = buildBestAssignments(cards, formation442, { captainId: "p0", captainBoost: 2 });
      const target = power(cards, best, captain);
      assert.equal(new Set(Object.values(best)).size, 11);
      const current = { ...best };
      for (let step = 0; step < 4000; step += 1) {
        if (step % 40 === 0) Object.assign(current, best);
        const slotId = order[random(10)];
        const id = `p${random(21)}`;
        const other = order.find((entry) => current[entry] === id);
        if (other) current[other] = current[slotId];
        current[slotId] = id;
        assert.ok(power(cards, current, captain) <= target, `squad ${squad}: random lineup is stronger`);
      }
    }
  });

  it("notices a new order within a zone, but not an unchanged lineup", () => {
    const saved = [{ id: "a", zone: "DEF" }, { id: "b", zone: "DEF" }, { id: "c", zone: "ATT" }];
    assert.equal(getLineupOrderKey(saved), getLineupOrderKey([saved[2], saved[0], saved[1]]));
    assert.notEqual(getLineupOrderKey(saved), getLineupOrderKey([saved[1], saved[0], saved[2]]));
  });
});
