import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getTurnAttention } from "@/lib/lobby/turn-attention";
import type { LobbySnapshot } from "@/lib/lobby/types";

function snap(partial: {
  phase: string;
  turn?: string | null;
  done?: Record<string, boolean>;
  host?: string;
  auctionTurn?: string;
}): LobbySnapshot {
  const users = ["u1", "u2"];
  return {
    game: {
      phase: partial.phase,
      current_turn_club_id: partial.turn ?? null,
      host_clerk_user_id: partial.host ?? "u1",
      settings: { seasonNumber: 2 },
    },
    clubs: users.map((u) => ({ id: `club-${u}`, clerk_user_id: u, squad_size: 3 })),
    members: users.map((u) => ({ clerk_user_id: u, phase_done: partial.done?.[u] ?? false })),
    club_overview: null,
    deadline: partial.auctionTurn
      ? {
          active_auction: {
            id: "a1",
            current_bid_club_id: partial.auctionTurn,
            bids: [],
            passed_club_ids: [],
            player: { display_name: "Timber" },
          },
        }
      : null,
  } as unknown as LobbySnapshot;
}

describe("turn attention", () => {
  it("draft: only the club on turn is alerted", () => {
    assert.equal(getTurnAttention(snap({ phase: "draft", turn: "club-u1" }), "u1")?.message, "Draft: Du bist am Zug.");
    assert.equal(getTurnAttention(snap({ phase: "draft", turn: "club-u1" }), "u2"), null);
  });

  it("phase task until the player is done", () => {
    assert.ok(getTurnAttention(snap({ phase: "prematch" }), "u2"));
    assert.equal(getTurnAttention(snap({ phase: "prematch", done: { u2: true } }), "u2"), null);
  });

  it("host is told to advance once everybody is done", () => {
    const all = { u1: true, u2: true };
    assert.match(getTurnAttention(snap({ phase: "prematch", done: all }), "u1")?.message ?? "", /nächste Phase/);
    assert.equal(getTurnAttention(snap({ phase: "prematch", done: all }), "u2"), null);
  });

  it("draft finished: host is told to advance", () => {
    const all = { u1: true, u2: true };
    assert.match(getTurnAttention(snap({ phase: "draft", turn: null, done: all }), "u1")?.message ?? "", /nächste Phase/);
    assert.match(getTurnAttention(snap({ phase: "draft", turn: null }), "u2")?.message ?? "", /fertig/);
  });

  it("deadline day: the bidder on turn is alerted even when done", () => {
    const all = { u1: true, u2: true };
    assert.match(getTurnAttention(snap({ phase: "deadline_day", done: all, auctionTurn: "club-u2" }), "u2")?.message ?? "", /Auktion/);
    assert.equal(getTurnAttention(snap({ phase: "deadline_day", done: all, auctionTurn: "club-u2" }), "u1")?.message.includes("Auktion"), false);
  });

  it("nothing in the lobby or after the game", () => {
    assert.equal(getTurnAttention(snap({ phase: "lobby" }), "u1"), null);
    assert.equal(getTurnAttention(snap({ phase: "completed" }), "u1"), null);
  });
});
