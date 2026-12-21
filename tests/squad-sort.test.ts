import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sortSquad, type SquadSortValues } from "@/lib/lobby/squad-sort";

type Player = SquadSortValues & { id: string };
const players: Player[] = [
  { id: "att", position: "ATT", stars: 4, marketValue: 20, salePayout: 8, profit: null },
  { id: "gk", position: "GK", stars: 2, marketValue: 5, salePayout: 9, profit: -3 },
  { id: "def1", position: "DEF", stars: 3, marketValue: 12, salePayout: 6, profit: 4 },
  { id: "def2", position: "DEF", stars: 5, marketValue: 12, salePayout: 7, profit: 1 },
];
const order = (key: Parameters<typeof sortSquad>[2], ascending = false) => sortSquad(players, (p) => p, key, ascending).map((p) => p.id);

describe("Kader sortieren", () => {
  it("sortiert nach Position und Stärke als Standard", () => assert.deepEqual(order("position"), ["gk", "def2", "def1", "att"]));
  it("sortiert nach Marktwert, bei Gleichstand nach Position", () => assert.deepEqual(order("market"), ["att", "def2", "def1", "gk"]));
  it("sortiert nach Verkaufserlös in beide Richtungen", () => {
    assert.deepEqual(order("sale"), ["gk", "att", "def2", "def1"]);
    assert.deepEqual(order("sale", true), ["def1", "def2", "att", "gk"]);
  });
  it("stellt unbekannten Gewinn immer ans Ende", () => {
    assert.deepEqual(order("profit"), ["def1", "def2", "gk", "att"]);
    assert.deepEqual(order("profit", true), ["gk", "def2", "def1", "att"]);
  });
  it("verändert die Ausgangsliste nicht", () => {
    order("market");
    assert.equal(players[0].id, "att");
  });
});
