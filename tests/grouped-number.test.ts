import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatGroupedNumber, getGroupedCaret, parseGroupedNumber } from "@/lib/lobby/grouped-number";

describe("gruppierte Zahlen", () => {
  it("zeigt Tausenderpunkte und liest sie wieder ein", () => {
    assert.equal(formatGroupedNumber(100_000_000), "100.000.000");
    assert.equal(parseGroupedNumber("100.000.000 €"), 100_000_000);
    assert.equal(parseGroupedNumber(""), null);
    assert.equal(formatGroupedNumber(null), "");
  });

  it("hält den Cursor hinter derselben Ziffer", () => {
    assert.equal(getGroupedCaret("1.250.000", 1), 1);
    assert.equal(getGroupedCaret("1.250.000", 2), 3);
    assert.equal(getGroupedCaret("1.250.000", 7), 9);
    assert.equal(getGroupedCaret("", 0), 0);
  });
});
