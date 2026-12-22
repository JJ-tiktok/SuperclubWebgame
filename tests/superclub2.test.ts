import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getBookingAmount, getBookingDetail, getBookingLabel } from "@/lib/lobby/account-statement";
import { ART_GROUPS, getArtSrc, pickVariant, toArtSlug } from "@/lib/assets/art-slots";
import { getManagerTasks } from "@/lib/lobby/manager-tasks";
import { parseLobbySettings } from "@/lib/lobby/rules";
import { isSuperclub2, parseRuleset } from "@/lib/lobby/ruleset";
import { calculateSeasonFinance } from "@/lib/lobby/season-finance";
import {
  TEAM_TALKS,
  buildNlzCandidates,
  buildSeasonChronicle,
  checkBidSubmission,
  getBoardGoalOptions,
  getContractState,
  getLeagueCpuStrengths,
  getRenewalCost,
  getRivals,
  getScoutingOrderFee,
  pickWinningBid,
  resolveTeamTalks,
} from "@/lib/lobby/superclub2";
import type { LobbySnapshot } from "@/lib/lobby/types";

const M = 1_000_000;

describe("Regelwerk-Schalter", () => {
  it("behält für alte Spielstände und unbekannte Werte die klassischen Regeln", () => {
    for (const value of [undefined, null, "", "x", "classic"]) assert.equal(parseRuleset(value), "classic");
    assert.equal(isSuperclub2({}), false);
    assert.equal(isSuperclub2(null), false);
  });
  it("gibt 2.0-Runden ein höheres Prestigeziel, ein eigenes Ziel bleibt erhalten", () => {
    assert.equal(parseLobbySettings({}).prestige_target, 50);
    assert.equal(parseLobbySettings({ ruleset: "superclub_2" }).prestige_target, 75);
    assert.equal(parseLobbySettings({ ruleset: "superclub_2", prestige_target: "60" }).prestige_target, 60);
  });

  it("übernimmt Regelwerk und Hin-/Rückspiel aus der Lobby", () => {
    const settings = parseLobbySettings({ ruleset: "superclub_2", double_round_robin: "on" });
    assert.equal(settings.ruleset, "superclub_2");
    assert.equal(settings.season_mode, "double_round_robin");
    assert.equal(parseLobbySettings({}).ruleset, "classic");
    assert.notEqual(parseLobbySettings({}).season_mode, "double_round_robin");
  });
});

describe("Superclub 2.0", () => {
  it("lässt die CPU-Liga mit den Managern wachsen", () => {
    const early = getLeagueCpuStrengths([30, 28], 1, 4);
    const late = getLeagueCpuStrengths([60, 50], 8, 4);
    assert.equal(early.length, 4);
    assert.ok(late[0] > early[0]);
    assert.ok(late.every((strength, index) => index === 0 || strength <= late[0]));
  });

  it("bietet drei Vorstandsziele, nur das riskante kostet Prestige", () => {
    for (const last of [null, 1, 3, 6]) {
      const [safe, ambitious, risky] = getBoardGoalOptions(last, 6);
      assert.ok(risky.targetRank < ambitious.targetRank && ambitious.targetRank < safe.targetRank, `Platz ${last}`);
      assert.deepEqual([safe.penalty, ambitious.penalty, risky.penalty], [0, 0, -2]);
    }
  });

  it("führt Verträge über drei Saisons", () => {
    assert.equal(getContractState({ stars: 3, endsSeason: 1, seasonNumber: 5 }), "none");
    assert.equal(getContractState({ stars: 5, endsSeason: 6, seasonNumber: 5 }), "running");
    assert.equal(getContractState({ stars: 5, endsSeason: 5, seasonNumber: 5 }), "last_season");
    assert.equal(getContractState({ stars: 5, endsSeason: 4, seasonNumber: 5 }), "pending");
    assert.deepEqual([3, 4, 5, 6].map((stars) => getRenewalCost(stars) / M), [0, 20, 40, 70]);
    assert.deepEqual([0, 1, 2].map((done) => getRenewalCost(5, done) / M), [40, 80, 120], "weitere Verlängerungen kosten mehr");
  });

  it("gibt den Zuschlag nur an zahlungsfähige Vereine mit Kaderplatz", () => {
    const state: Record<string, { money: number; squadSize: number; strength: number }> = {
      arm: { money: 10, squadSize: 10, strength: 20 },
      voll: { money: 100, squadSize: 25, strength: 20 },
      stark: { money: 100, squadSize: 10, strength: 40 },
      schwach: { money: 100, squadSize: 10, strength: 20 },
    };
    const pick = (bids: Array<[string, number]>) =>
      pickWinningBid({ bids: bids.map(([clubId, amount]) => ({ clubId, amount })), minimumBid: 20, maxSquadSize: 25, stateOf: (id) => state[id] })?.clubId ?? null;
    assert.equal(pick([["arm", 90], ["voll", 80], ["stark", 50], ["schwach", 50]]), "schwach");
    assert.equal(pick([["stark", 19], ["schwach", 0]]), null);
  });

  it("prüft Gebote vollständig", () => {
    const listings = [{ id: "a", minimumBid: 10 }, { id: "b", minimumBid: 10 }];
    assert.equal(checkBidSubmission({ listings, bids: { a: 10 }, money: 100 }).ok, false);
    assert.equal(checkBidSubmission({ listings, bids: { a: 60, b: 60 }, money: 100 }).ok, false);
    assert.equal(checkBidSubmission({ listings, bids: { a: 5, b: 0 }, money: 100 }).ok, false);
    assert.equal(checkBidSubmission({ listings, bids: { a: 60, b: 0 }, money: 100 }).ok, true);
  });

  it("stellt drei Talente für verschiedene Positionen vor", () => {
    const talents = buildNlzCandidates(3);
    assert.equal(new Set(talents.map((talent) => talent.position)).size, 3);
    assert.ok(talents.every((talent) => talent.base_stars < Number(talent.skill_max)));
  });

  it("macht Scouting-Aufträge teurer und begrenzt sie", () => {
    assert.deepEqual([0, 1, 2, 3].map(getScoutingOrderFee), [30 * M, 60 * M, 90 * M, null]);
  });

  it("löst die Ansprachen wie Schere, Stein, Papier", () => {
    for (const talk of TEAM_TALKS) {
      assert.deepEqual(resolveTeamTalks(talk.id, talk.beats), { side: "home", bonus: talk.bonus });
      assert.deepEqual(resolveTeamTalks(talk.beats, talk.id), { side: "away", bonus: talk.bonus });
      assert.equal(resolveTeamTalks(talk.id, talk.id), null);
    }
    assert.equal(resolveTeamTalks("offensive", null), null);
  });

  it("findet den Rivalen mit der engsten Bilanz", () => {
    const duel = (season: number, homeClubId: string, awayClubId: string, homeScore: number, awayScore: number) => ({ season, homeClubId, awayClubId, homeScore, awayScore });
    const duels = [duel(1, "a", "b", 3, 0), duel(2, "a", "b", 3, 0), duel(1, "a", "c", 3, 0), duel(2, "c", "a", 3, 0)];
    assert.equal(getRivals(["a", "b", "c"], duels, 3).get("a"), "c");
    assert.equal(getRivals(["a", "b", "c"], duels, 1).size, 0, "in Saison 1 gibt es keine Rivalen");
  });

  it("schreibt die Zeitung auch für eine Saison ohne Transfers", () => {
    const paper = buildSeasonChronicle({
      seasonNumber: 2,
      table: [{ rank: 2, name: "B", points: 9, human: false }, { rank: 1, name: "A", points: 9, human: true }],
      bestManager: "A",
      players: [],
      transfers: [],
      matches: [{ homeName: "A", awayName: "B", homeHuman: true, awayHuman: false, homeThirds: 0, awayThirds: 3 }],
    });
    assert.match(paper.headline, /^Herzschlagfinale/);
    assert.equal(paper.transfer_of_season, null);
    assert.equal(paper.embarrassment?.loser, "A");
  });

  it("meldet offene Entscheidungen als Aufgaben, aber nur in 2.0-Runden", () => {
    const rules2 = {
      board: { chosen: null, last_rank: null, options: [] },
      season_sponsor: { available: false, chosen: null, options: [] },
      contracts: [{ club_player_id: "p", name: "Star", position: "ATT", stars: 5, state: "pending", ends_season: 1, renewal_cost: 40 * M, release_minimum: 0 }],
      poker: { bidding_open: false, deciding_clubs: [], own_submitted: false, waiting_for: [], listings: [] },
      offers: [],
      scouting_order: { used: 0, next_fee: 30 * M },
      rival: null,
    };
    const snapshot = (withRules: boolean) =>
      ({
        game: { id: "g", phase: "off_season", host_clerk_user_id: "u1", settings: { seasonNumber: 2, ruleset: withRules ? "superclub_2" : "classic" } },
        clubs: ["u1", "u2"].map((id) => ({ id: `c-${id}`, clerk_user_id: id, club_name: id, squad_size: 16, money: 90 * M })),
        members: ["u1", "u2"].map((id) => ({ clerk_user_id: id, display_name: id, phase_done: false })),
        match_news: [],
        rules2: withRules ? rules2 : null,
      }) as unknown as LobbySnapshot;
    const kinds = (withRules: boolean) => getManagerTasks(snapshot(withRules), "u1").tasks.filter((task) => task.group === "now").map((task) => task.kind);
    assert.ok(kinds(true).includes("board_goal") && kinds(true).includes("contract"));
    assert.ok(!kinds(false).includes("board_goal") && !kinds(false).includes("contract"));
  });
});

describe("Geld in der Oberfläche", () => {
  it("rechnet Personal in die Saisonabrechnung ein", () => {
    const base = { managerCount: 4, rank: 1, squadStars: 40, stadiumLevel: 2, status: "mid_table" as const, staffEffects: [] };
    const plain = calculateSeasonFinance(base);
    const staffed = calculateSeasonFinance({ ...base, staffEffects: [{ type: "wage_multiplier", factor: 0.5 }, { type: "season_income_bonus", amount: 5 * M }] });
    assert.equal(plain.wages, 40 * M);
    assert.equal(staffed.wages, 20 * M);
    assert.equal(staffed.net - plain.net, 25 * M);
  });
  it("beschriftet Buchungen und zeigt bei der Saisonabrechnung das echte Ergebnis", () => {
    assert.equal(getBookingLabel("contract_renewal"), "Vertragsverlängerung");
    assert.equal(getBookingLabel("irgendwas"), "Buchung");
    assert.equal(getBookingAmount({ reason: "season_finance", amount: 0, metadata: { net: -7 * M } }), -7 * M);
    assert.equal(getBookingDetail({ metadata: { player_id: "p1" } }, new Map([["p1", "Max"]])), "Max");
  });
});

describe("Grafik-Plätze", () => {
  it("haben eindeutige Namen und fallen ohne Datei auf die eingebaute Grafik zurück", () => {
    const ids = ART_GROUPS.flatMap((group) => group.slots.map((slot) => slot.id));
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(ids.every((id) => /^[a-z0-9-]+\/[a-z0-9-]+$/.test(id)), "Namen taugen als Dateinamen");
    assert.equal(getArtSrc("gibt/es-nicht"), null);
    assert.equal(toArtSlug("Müller & Söhne"), toArtSlug("müller  söhne"));
    assert.equal(pickVariant("Verein", 8), pickVariant("Verein", 8));
  });
});
