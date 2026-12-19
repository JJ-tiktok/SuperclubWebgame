import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getStaffHealsPerMatchday, getStaffHealsRemaining, staffHealWindowKey } from "@/lib/lobby/staff-heals";

describe("staff heals", () => {
  it("sums perMatchday of injury_heal_manual effects", () => {
    assert.equal(getStaffHealsPerMatchday([{ type: "injury_heal_manual", perMatchday: 1 }, { type: "other", perMatchday: 5 }]), 1);
  });

  it("resets when the matchday window changes", () => {
    const md3 = staffHealWindowKey(2, 3);
    assert.equal(getStaffHealsRemaining(1, md3, 1, md3), 0);
    assert.equal(getStaffHealsRemaining(1, md3, 1, staffHealWindowKey(2, 4)), 1);
    assert.equal(getStaffHealsRemaining(1, null, 0, md3), 1);
  });
});
