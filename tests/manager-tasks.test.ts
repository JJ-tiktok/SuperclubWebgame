import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getManagerTasks } from "@/lib/lobby/manager-tasks";
import type { LobbySnapshot, OwnFixtureDigest, OwnFixtureDigestEntry } from "@/lib/lobby/types";

type SnapInput = {
  phase: string;
  users?: string[];
  host?: string;
  done?: Record<string, boolean>;
  ready?: Record<string, boolean>;
  noPhilosophy?: boolean;
  turn?: string | null;
  overview?: Record<string, unknown> | null;
  scouting?: Record<string, unknown> | null;
  deadline?: Record<string, unknown> | null;
  ownFixture?: OwnFixtureDigest | null;
  continental?: Record<string, unknown> | null;
};

function snap(p: SnapInput): LobbySnapshot {
  const users = p.users ?? ["u1", "u2"];
  return {
    game: {
      id: "g1",
      phase: p.phase,
      current_turn_club_id: p.turn ?? null,
      host_clerk_user_id: p.host ?? "u1",
      settings: { seasonNumber: 3 },
    },
    clubs: users.map((u) => ({
      id: `club-${u}`,
      clerk_user_id: u,
      club_name: `Club ${u}`,
      squad_size: 16,
      money: 30_000_000,
      is_ready: p.ready?.[u] ?? false,
      philosophy_id: p.noPhilosophy ? null : "serienmeister",
    })),
    members: users.map((u) => ({ clerk_user_id: u, display_name: u, phase_done: p.done?.[u] ?? false })),
    draft: null,
    deadline: p.deadline ?? null,
    season: null,
    continental: p.continental ?? null,
    scouting: p.scouting ?? null,
    club_squads: null,
    club_overview: p.overview ?? null,
    transfer_market: null,
    match_news: [],
    hall_of_fame: null,
    prestige: null,
    own_fixture: p.ownFixture,
  } as unknown as LobbySnapshot;
}

function fixture(partial: Partial<OwnFixtureDigestEntry> & Record<string, unknown> = {}): OwnFixtureDigestEntry {
  return {
    id: "f1",
    matchday: 3,
    side: "home",
    opponent_name: "Northbridge City",
    opponent_kind: "cpu",
    opponent_club_id: null,
    own_locked: false,
    opponent_locked: true,
    status: "scheduled",
    match_state: "scheduled",
    current_third: 1,
    own_ready: false,
    opponent_ready: false,
    own_score: null,
    opponent_score: null,
    own_third_points: null,
    opponent_third_points: null,
    ...partial,
  } as OwnFixtureDigestEntry;
}

function digest(next: OwnFixtureDigestEntry | null, extra: Partial<OwnFixtureDigest> & Record<string, unknown> = {}): OwnFixtureDigest {
  return { season_number: 3, schedule_ready: true, current_matchday: 3, open_fixtures: 3, next, last: null, ...extra } as OwnFixtureDigest;
}

/** A complete, valid 4-4-2 with a keeper. */
const FULL_SQUAD = [
  { id: "gk", current_zone: "GK", injured: false },
  ...["DEF", "DEF", "DEF", "DEF", "MID", "MID", "MID", "MID", "ATT", "ATT"].map((zone, i) => ({ id: `p${i}`, current_zone: zone, injured: false })),
];

const baseOverview = {
  pending_game_changer_choices: [],
  squad: FULL_SQUAD,
  staff: [],
  investments: [],
  game_changers: [],
  training: { status: { attempts_used: 0, capacity_players: 0 } },
  sponsor_signing_allowed: false,
  available_sponsor_deals: [],
  sponsor_contract: null,
  open_staff_offer: null,
  last_place_bonus: null,
};

function auction(turnClub: string, extra: Record<string, unknown> = {}) {
  const active = {
    id: "a1",
    status: "open",
    current_bid_club_id: turnClub,
    current_amount: 10_000_000,
    minimum_bid: 5_000_000,
    bids: [{ club_id: "club-u2", amount: 10_000_000 }],
    passed_club_ids: [],
    player: { display_name: "Luis Navarro" },
    ...extra,
  };
  return { active_auction: active, auctions: [active], auction_count: 1, completed_count: 0 };
}

describe("manager tasks: state matrix", () => {
  const cases: Array<{
    name: string;
    snapshot: LobbySnapshot;
    user: string;
    primary: RegExp | null;
    open: number;
    group?: string;
  }> = [
    { name: "lobby, not ready", snapshot: snap({ phase: "lobby" }), user: "u2", primary: /Bereitschaft melden/, open: 1 },
    { name: "lobby, philosophy missing", snapshot: snap({ phase: "lobby", noPhilosophy: true }), user: "u2", primary: /Vereinsphilosophie wählen/, open: 2 },
    { name: "draft, own turn", snapshot: snap({ phase: "draft", turn: "club-u1" }), user: "u1", primary: /Spieler auswählen/, open: 1 },
    { name: "draft, other turn", snapshot: snap({ phase: "draft", turn: "club-u1" }), user: "u2", primary: /Club u1 wählt gerade/, open: 0, group: "waiting" },
    { name: "draft finished", snapshot: snap({ phase: "draft" }), user: "u2", primary: /Draft abschließen/, open: 1 },
    {
      name: "off-season with an open scouting card",
      snapshot: snap({
        phase: "off_season",
        overview: { ...baseOverview, training: { status: { attempts_used: 0, capacity_players: 2 } } },
        scouting: { draws: [{ id: "d1", club_id: "club-u1", status: "drawn", player: { display_name: "Luis Navarro" } }], status_by_club_id: {} },
      }),
      user: "u1",
      primary: /Scoutingkarte entscheiden: Luis Navarro/,
      open: 1,
    },
    { name: "auction, own turn after phase done", snapshot: snap({ phase: "deadline_day", done: { u1: true }, deadline: auction("club-u1") }), user: "u1", primary: /Auf Luis Navarro bieten/, open: 1 },
    { name: "auction, other turn", snapshot: snap({ phase: "deadline_day", done: { u1: true }, deadline: auction("club-u2") }), user: "u1", primary: /Club u2 ist am Zug/, open: 0, group: "waiting" },
    {
      name: "pending decision",
      snapshot: snap({ phase: "season", ownFixture: digest(fixture()), overview: { ...baseOverview, pending_game_changer_choices: [{ id: "c1", card: { display_name: "Steuerhinterziehung" } }] } }),
      user: "u1",
      primary: /Über „Steuerhinterziehung“ entscheiden/,
      open: 2,
    },
    {
      name: "lineup incomplete",
      snapshot: snap({ phase: "season", ownFixture: digest(fixture()), overview: { ...baseOverview, squad: FULL_SQUAD.slice(0, 10) } }),
      user: "u1",
      primary: /Aufstellung prüfen/,
      open: 1,
    },
    { name: "lineup valid, not confirmed", snapshot: snap({ phase: "season", ownFixture: digest(fixture()), overview: baseOverview }), user: "u1", primary: /Aufstellung bestätigen/, open: 1 },
    { name: "confirmed against CPU", snapshot: snap({ phase: "season", ownFixture: digest(fixture({ own_locked: true })), overview: baseOverview }), user: "u1", primary: /Spiel simulieren/, open: 1 },
    {
      name: "PvP, own third",
      snapshot: snap({ phase: "season", ownFixture: digest(fixture({ own_locked: true, opponent_kind: "human", match_state: "in_progress", current_third: 2 })), overview: baseOverview }),
      user: "u1",
      primary: /2\. Drittel freigeben/,
      open: 1,
    },
    {
      name: "PvP, waiting for opponent",
      snapshot: snap({ phase: "season", ownFixture: digest(fixture({ own_locked: true, opponent_kind: "human", own_ready: true, match_state: "in_progress" })), overview: baseOverview }),
      user: "u1",
      primary: /Warten auf Northbridge City/,
      open: 0,
      group: "waiting",
    },
    {
      name: "own match over, others still playing",
      snapshot: snap({
        phase: "season",
        ownFixture: digest(null, { open_fixtures: 2, last: fixture({ status: "completed", own_score: 0, opponent_score: 3 }) }),
        overview: baseOverview,
      }),
      user: "u1",
      primary: /Saison abschließen/,
      open: 1,
    },
    { name: "all own duties done", snapshot: snap({ phase: "off_season", done: { u1: true }, overview: baseOverview }), user: "u1", primary: /Warten auf Club u2/, open: 0, group: "waiting" },
    { name: "season end", snapshot: snap({ phase: "season_end" }), user: "u2", primary: /Saisonbilanz bestätigen/, open: 1 },
    { name: "game over", snapshot: snap({ phase: "completed" }), user: "u2", primary: /Endstand ansehen/, open: 1 },
  ];

  for (const testCase of cases) {
    it(testCase.name, () => {
      const result = getManagerTasks(testCase.snapshot, testCase.user);
      if (testCase.primary) assert.match(result.primary?.title ?? "", testCase.primary);
      else assert.equal(result.primary, null);
      assert.equal(result.openCount, testCase.open, JSON.stringify(result.tasks.map((t) => [t.group, t.title])));
      if (testCase.group) assert.equal(result.primary?.group, testCase.group);
    });
  }
});

describe("manager tasks: rules", () => {
  it("counts only own required tasks, never optional ones", () => {
    const result = getManagerTasks(
      snap({
        phase: "off_season",
        overview: {
          ...baseOverview,
          training: { status: { attempts_used: 1, capacity_players: 3 } },
          sponsor_signing_allowed: true,
          available_sponsor_deals: [{ id: "s" }],
          investments: [{ season_number: 3, action: "stadium" }],
        },
      }),
      "u2",
    );
    assert.equal(result.openCount, 1);
    assert.equal(result.primary?.kind, "phase_done");
    const optional = result.tasks.filter((t) => t.group === "optional").map((t) => t.kind).sort();
    assert.deepEqual(optional, ["investment", "sponsor", "training"]);
    assert.match(result.tasks.find((t) => t.kind === "investment")!.reason, /1 von 2/);
  });

  it("names exhausted capacity and missing offers instead of hiding them", () => {
    const result = getManagerTasks(
      snap({
        phase: "off_season",
        overview: {
          ...baseOverview,
          training: { status: { attempts_used: 2, capacity_players: 2 } },
          sponsor_signing_allowed: true,
          available_sponsor_deals: [],
          investments: [
            { season_number: 3, action: "stadium" },
            { season_number: 3, action: "training" },
          ],
        },
        scouting: { draws: [], status_by_club_id: { "club-u2": { capacity: 1, draw_count: 1, finished: true } } },
      }),
      "u2",
    );
    const done = Object.fromEntries(result.tasks.filter((t) => t.group === "done").map((t) => [t.kind, t.title]));
    assert.equal(done.training, "Training ausgeschöpft");
    assert.equal(done.investment, "Ausbau ausgeschöpft");
    assert.equal(done.sponsor, "Kein Sponsor-Angebot");
    assert.equal(done.scouting, "Scouting erledigt");
    assert.equal(result.tasks.some((t) => t.group === "optional"), false);
    assert.equal(result.primary?.kind, "phase_done");
  });

  it("an unresolved scouting card links straight to the display", () => {
    const result = getManagerTasks(
      snap({ phase: "off_season", overview: baseOverview, scouting: { draws: [{ id: "d1", club_id: "club-u1", status: "drawn", player: { display_name: "X" } }], status_by_club_id: {} } }),
      "u1",
    );
    assert.equal(result.primary?.kind, "scouting_draw");
    assert.equal(result.primary?.anchor, "auslagen");
    assert.equal(result.openCount, 1);
  });

  it("deadline day: finishing is offered only after the last auction", () => {
    const running = getManagerTasks(snap({ phase: "deadline_day", overview: baseOverview, deadline: auction("club-u2") }), "u1");
    assert.match(running.primary?.title ?? "", /Club u2 ist am Zug/);
    assert.equal(running.tasks.some((task) => task.kind === "phase_done"), false);
    const over = { auctions: [{ id: "a1", status: "sold" }], auction_count: 1, active_auction: null, completed_count: 1 };
    assert.equal(getManagerTasks(snap({ phase: "deadline_day", overview: baseOverview, deadline: over }), "u1").primary?.kind, "phase_done");
  });

  it("deadline day without a market: host prepares it, nobody can finish yet", () => {
    const deadline = { auctions: [], auction_count: 3, active_auction: null, completed_count: 0 };
    const host = getManagerTasks(snap({ phase: "deadline_day", overview: baseOverview, deadline }), "u1");
    assert.equal(host.primary?.kind, "market_setup");
    assert.equal(host.tasks.some((t) => t.kind === "phase_done"), false);
    const guest = getManagerTasks(snap({ phase: "deadline_day", overview: baseOverview, deadline }), "u2");
    assert.equal(guest.primary?.group, "waiting");
    assert.equal(guest.tasks.some((t) => t.kind === "phase_done"), false);
  });

  it("a blocker replaces the step it prevents", () => {
    const result = getManagerTasks(
      snap({ phase: "off_season", overview: baseOverview, scouting: { draws: [{ id: "d1", club_id: "club-u1", status: "drawn", player: { display_name: "X" } }], status_by_club_id: {} } }),
      "u1",
    );
    assert.equal(result.tasks.some((t) => t.kind === "phase_done"), false);
  });

  it("missing season data means loading, never all done", () => {
    const result = getManagerTasks(snap({ phase: "season", overview: baseOverview }), "u1");
    assert.equal(result.state, "loading");
    assert.equal(result.tasks.some((t) => t.kind === "phase_done"), false);
    assert.equal(getManagerTasks(null, "u1").state, "loading");
  });

  it("spectators get no tasks", () => {
    const result = getManagerTasks(snap({ phase: "season", ownFixture: digest(fixture()) }), "zuschauer");
    assert.equal(result.state, "spectator");
    assert.equal(result.openCount, 0);
  });

  it("host that is done still waits while an auction is open", () => {
    const result = getManagerTasks(snap({ phase: "deadline_day", done: { u1: true, u2: true }, deadline: auction("club-u2") }), "u1");
    const advance = result.tasks.find((t) => t.kind === "host_advance");
    assert.equal(advance?.group, "waiting");
    assert.match(advance?.reason ?? "", /Auktion/);
    assert.equal(result.openCount, 0);
  });

  it("host may start the next phase only when nothing blocks", () => {
    const result = getManagerTasks(snap({ phase: "off_season", done: { u1: true, u2: true }, overview: baseOverview }), "u1");
    assert.equal(result.primary?.kind, "host_advance");
    assert.equal(result.primary?.host, true);
    assert.match(result.primary?.title ?? "", /Deadline Day starten/);
    assert.equal(getManagerTasks(snap({ phase: "off_season", done: { u1: true, u2: true }, overview: baseOverview }), "u2").openCount, 0);
  });

  it("works with three and four managers and names everyone the game waits for", () => {
    const users = ["u1", "u2", "u3", "u4"];
    const result = getManagerTasks(snap({ phase: "off_season", users, done: { u1: true, u3: true }, overview: baseOverview }), "u1");
    assert.deepEqual(result.waitingFor, ["Club u2", "Club u4"]);
    assert.equal(result.progress, "2 von 4 fertig");
    const three = getManagerTasks(snap({ phase: "draft", users: users.slice(0, 3), turn: "club-u3" }), "u3");
    assert.equal(three.primary?.kind, "draft_pick");
  });

  it("two own tasks: the auction turn comes before a decision", () => {
    const result = getManagerTasks(
      snap({ phase: "deadline_day", deadline: auction("club-u1"), overview: { ...baseOverview, pending_game_changer_choices: [{ id: "c1", card: { display_name: "Karte" } }] } }),
      "u1",
    );
    assert.equal(result.primary?.kind, "auction");
    assert.equal(result.openCount, 2);
  });

  it("ids are stable for identical snapshots and change with a new third", () => {
    const a = getManagerTasks(snap({ phase: "season", ownFixture: digest(fixture({ own_locked: true, opponent_kind: "human", current_third: 1 })), overview: baseOverview }), "u1");
    const b = getManagerTasks(snap({ phase: "season", ownFixture: digest(fixture({ own_locked: true, opponent_kind: "human", current_third: 1 })), overview: baseOverview }), "u1");
    const c = getManagerTasks(snap({ phase: "season", ownFixture: digest(fixture({ own_locked: true, opponent_kind: "human", current_third: 2, match_state: "in_progress" })), overview: baseOverview }), "u1");
    assert.equal(a.primary?.id, b.primary?.id);
    assert.notEqual(a.primary?.id, c.primary?.id);
    assert.equal(new Set(a.tasks.map((t) => t.id)).size, a.tasks.length);
  });

  it("a late, older snapshot cannot report done for an open fixture", () => {
    // The store keeps the newer snapshot; an older one with the fixture still open shows the open task again.
    const older = getManagerTasks(snap({ phase: "season", ownFixture: digest(fixture()), overview: baseOverview }), "u1");
    assert.equal(older.primary?.kind, "lineup_lock");
  });

  it("not qualified for the cup: no task, only the tournament status", () => {
    const result = getManagerTasks(
      snap({ phase: "champions_league", continental: { status: "running", participants: [], fixtures: [{ status: "scheduled" }] } }),
      "u2",
    );
    assert.equal(result.tasks.find((t) => t.kind === "continental")?.group, "waiting");
  });
  describe("continental cup rounds", () => {
    const participants = [
      { id: "p1", club_id: "club-u1", display_name: "Club u1", eliminated_round: null },
      { id: "p2", club_id: "club-u2", display_name: "Club u2", eliminated_round: null },
    ];
    const cup = (fixture: Record<string, unknown>, status = "in_progress", people = participants) =>
      snap({ phase: "champions_league", continental: { status, current_round: 8, participants: people, fixtures: [{ id: "f", round: 8, ...fixture }] } });
    const duel = { status: "scheduled", home_participant: participants[0], away_participant: participants[1] };

    it("between rounds the host starts the next one, the others wait", () => {
      const played = { ...duel, status: "completed" };
      assert.equal(getManagerTasks(cup(played), "u1").primary?.title, "Nächste Pokalrunde starten");
      const guest = getManagerTasks(cup(played), "u2");
      assert.equal(guest.openCount, 0);
      assert.equal(guest.tasks.some((t) => t.kind === "phase_done"), false);
    });

    it("waits for the other manager's lineup, then both can play", () => {
      const waiting = getManagerTasks(cup({ ...duel, home_lineup_locked: true, away_lineup_locked: false }), "u1");
      assert.equal(waiting.openCount, 0);
      assert.equal(waiting.primary?.title, "Warten auf Club u2");
      for (const user of ["u1", "u2"]) {
        assert.equal(getManagerTasks(cup({ ...duel, home_lineup_locked: true, away_lineup_locked: true }), user).primary?.title, "Pokalspiel spielen");
      }
    });

    it("after a draw both choose their corners, whoever is done waits", () => {
      const drawn = { ...duel, match_state: "in_progress", home_lineup_locked: true, away_lineup_locked: true, partial_result: { shootout: { home_ready: true, away_ready: false } } };
      const done = getManagerTasks(cup(drawn), "u1");
      assert.equal(done.openCount, 0);
      assert.equal(done.primary?.title, "Warten auf Club u2");
      assert.equal(getManagerTasks(cup(drawn), "u2").primary?.title, "Elfmeterschießen: Ecken wählen");
    });

    it("a knocked-out manager and everybody after the final can finish the phase", () => {
      const out = [participants[0], { ...participants[1], eliminated_round: 16 }] as typeof participants;
      assert.equal(getManagerTasks(cup({ ...duel, status: "completed" }, "in_progress", out), "u2").primary?.kind, "phase_done");
      for (const user of ["u1", "u2"]) assert.equal(getManagerTasks(cup({ ...duel, status: "completed" }, "completed"), user).primary?.kind, "phase_done");
    });
  });

  it("season end can always be confirmed (no task that only finishing would clear)", () => {
    const result = getManagerTasks(snap({ phase: "season_end" }), "u2");
    assert.equal(result.primary?.kind, "phase_done");
    assert.equal(result.primary?.anchor, "saisonbilanz");
    assert.equal(result.openCount, 1);
  });
});
