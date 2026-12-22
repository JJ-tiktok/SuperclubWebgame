/** Superclub 2.0 against a real Neon branch: off-season decisions, sealed bids, team talks and the season end. */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { and, asc, eq, inArray, lte } from "drizzle-orm";
import * as schema from "../../src/db/schema";
import { initializeDeadlineDay } from "../../src/lib/lobby/deadline-server";
import { createLobbyGame, joinLobbyGame } from "../../src/lib/lobby/lobby-server";
import { initializeSeasonSchedule, lockFixtureLineup, markReadyForNextThird, rebuildSeasonStandings, saveLineup, type LineupItem } from "../../src/lib/lobby/match-server";
import { DEFAULT_LOBBY_SETTINGS } from "../../src/lib/lobby/rules";
import {
  chooseBoardGoal,
  loadClubHistory,
  loadRules2Snapshot,
  placeScoutingOrder,
  releaseContractPlayer,
  renewContract,
  resolvePlayerChoice,
  submitContractBids,
} from "../../src/lib/lobby/rules2-server";
import type { Ruleset } from "../../src/lib/lobby/ruleset";
import { advancePhase, setPhaseDone } from "../../src/lib/lobby/season-server";
import { sellClubPlayer } from "../../src/lib/lobby/transfers-server";
import { openTestDb } from "./_db";

const { db, pool } = openTestDb();
const M = 1_000_000;
const USERS = ["a", "b", "c"].map((id) => ({ userId: `rules2-${id}`, displayName: `Manager ${id}`, imageUrl: null }));
const createdGameIds: string[] = [];
const FORMATION: LineupItem["zone"][] = ["GK", "DEF", "DEF", "DEF", "DEF", "MID", "MID", "MID", "MID", "ATT", "ATT"];

/** Three managers with 13 three-star players each, 200 Mio. €. */
async function makeGame(phase: "off_season" | "season", seasonNumber: number, ruleset: Ruleset = "superclub_2") {
  const game = await createLobbyGame(db, {
    user: USERS[0],
    settings: { ...DEFAULT_LOBBY_SETTINGS, sponsoring_enabled: false, continental_cup_enabled: false, prestige_enabled: true, ruleset },
    clubSelection: { kind: "custom", club_name: "A FC", club_color: "#113355" },
  });
  createdGameIds.push(game.id);
  for (const user of USERS.slice(1)) {
    await joinLobbyGame(db, { roomCode: game.room_code, user, clubSelection: { kind: "custom", club_name: `${user.displayName} FC`, club_color: "#553311" } });
  }
  await db.update(schema.games).set({ phase, settings: { ...game.settings, seasonNumber } }).where(eq(schema.games.id, game.id));
  await db.update(schema.clubs).set({ money: 200 * M }).where(eq(schema.clubs.game_id, game.id));
  const rows = await db.select().from(schema.clubs).where(eq(schema.clubs.game_id, game.id));
  const clubs = USERS.map((user) => rows.find((club) => club.clerk_user_id === user.userId)!);
  const catalog = await db
    .select({ id: schema.players.id })
    .from(schema.players)
    .where(and(lte(schema.players.base_stars, 3), inArray(schema.players.visibility, ["public", "room"])))
    .orderBy(asc(schema.players.id))
    .limit(39);
  const squads: string[][] = [];
  for (const [index, club] of clubs.entries()) {
    const inserted = await db
      .insert(schema.clubPlayers)
      .values(catalog.slice(index * 13, index * 13 + 13).map((p) => ({ club_id: club.id, player_id: p.id, current_stars: 3, stars_at_acquisition: 3, current_zone: "bench" as const })))
      .returning({ id: schema.clubPlayers.id });
    squads.push(inserted.map((row) => row.id));
  }
  return { gameId: game.id, clubs, squads };
}

async function officeOf(gameId: string, clubId: string) {
  const [game] = await db.select().from(schema.games).where(eq(schema.games.id, gameId));
  const clubs = await db.select().from(schema.clubs).where(eq(schema.clubs.game_id, gameId));
  return loadRules2Snapshot(db, game as never, clubs.find((club) => club.id === clubId) as never, clubs as never);
}
const moneyOf = async (clubId: string) => Number((await db.select({ money: schema.clubs.money }).from(schema.clubs).where(eq(schema.clubs.id, clubId)))[0].money);
const phaseOf = async (gameId: string) => (await db.select({ phase: schema.games.phase }).from(schema.games).where(eq(schema.games.id, gameId)))[0].phase;
const allReady = async (gameId: string) => {
  for (const user of USERS) await setPhaseDone(db, { gameId, userId: user.userId, done: true });
};
const makeStar = (id: string, endsSeason: number, stars = 5) => db.update(schema.clubPlayers).set({ current_stars: stars, contract_ends_season: endsSeason }).where(eq(schema.clubPlayers.id, id));

describe("Superclub 2.0", () => {
  after(async () => {
    if (createdGameIds.length) await db.delete(schema.games).where(inArray(schema.games.id, createdGameIds));
    await pool.end();
  });

  it("deckt die Gebote erst auf, wenn alle geboten haben, und zahlt die halbe Ablöse", async () => {
    const { gameId, clubs, squads } = await makeGame("off_season", 4);
    const [a, b, c] = clubs;
    await makeStar(squads[0][0], 3);
    await makeStar(squads[1][0], 3);
    await makeStar(squads[2][0], 4);
    const by = (index: number) => ({ gameId, userId: USERS[index].userId });

    assert.equal((await releaseContractPlayer(db, { ...by(1), clubPlayerId: squads[0][0] })).ok, false, "nur eigene Spieler");
    assert.equal((await releaseContractPlayer(db, { ...by(2), clubPlayerId: squads[2][0] })).ok, false, "Vertrag läuft noch");
    assert.equal((await releaseContractPlayer(db, { ...by(0), clubPlayerId: squads[0][0] })).ok, true);
    const early = (await officeOf(gameId, c.id))!;
    assert.equal(early.poker.bidding_open, false, "b muss sich noch entscheiden");
    const listingId = early.poker.listings[0].id;
    assert.equal((await submitContractBids(db, { ...by(2), bids: { [listingId]: 60 * M } })).ok, false);

    assert.equal((await renewContract(db, { ...by(1), clubPlayerId: squads[1][0] })).ok, true);
    assert.equal(await moneyOf(b.id), 160 * M, "5 Sterne kosten 40 Mio.");

    assert.equal((await submitContractBids(db, { ...by(0), bids: { [listingId]: 60 * M } })).ok, false, "nicht auf den eigenen Spieler");
    assert.equal((await submitContractBids(db, { ...by(2), bids: { [listingId]: 500 * M } })).ok, false, "mehr als der Kontostand");
    assert.equal((await submitContractBids(db, { ...by(2), bids: { [listingId]: 60 * M } })).ok, true);
    assert.equal((await submitContractBids(db, { ...by(2), bids: { [listingId]: 70 * M } })).ok, false, "Gebote sind endgültig");

    for (const club of [a, b]) {
      const office = (await officeOf(gameId, club.id))!;
      assert.ok(!JSON.stringify(office).includes(String(60 * M)), "fremdes Gebot bleibt geheim");
      assert.deepEqual(office.poker.listings[0].bids, []);
    }
    assert.equal((await officeOf(gameId, c.id))!.poker.listings[0].own_bid, 60 * M);

    assert.equal((await submitContractBids(db, { ...by(1), bids: { [listingId]: 0 } })).ok, true);
    const result = (await officeOf(gameId, a.id))!.poker.listings[0];
    assert.equal(result.status, "sold");
    assert.equal(result.price, 60 * M);
    assert.equal(result.bids.length, 2);
    assert.equal(await moneyOf(a.id), 230 * M);
    assert.equal(await moneyOf(c.id), 140 * M);
    const [moved] = await db.select().from(schema.clubPlayers).where(and(eq(schema.clubPlayers.club_id, c.id), eq(schema.clubPlayers.purchase_price, 60 * M)));
    assert.equal(Number(moved.current_stars), 5);
    assert.equal(moved.contract_ends_season, 6);
  });

  it("sperrt den Verkauf, bis über den ausgelaufenen Vertrag entschieden ist", async () => {
    const { gameId, clubs, squads } = await makeGame("off_season", 4);
    await makeStar(squads[0][0], 3);
    await makeStar(squads[0][1], 3);
    const sale = { gameId, userId: USERS[0].userId, clubPlayerId: squads[0][0] };
    assert.deepEqual(await sellClubPlayer(db, sale), { ok: false, error: "contract_pending" });
    assert.equal(await moneyOf(clubs[0].id), 200 * M);
    assert.equal((await renewContract(db, sale)).ok, true);
    assert.equal((await renewContract(db, { ...sale, clubPlayerId: squads[0][1] })).ok, true);
    assert.equal(await moneyOf(clubs[0].id), 120 * M, "jede Verlängerung kostet gleich viel");
    assert.equal((await sellClubPlayer(db, sale)).ok, true, "nach der Verlängerung wieder verkäuflich");
  });

  it("führt erst weiter, wenn alle Entscheidungen getroffen sind, und vergibt dann Verträge", async () => {
    const { gameId, clubs, squads } = await makeGame("off_season", 2);
    await makeStar(squads[0][0], 1, 4);
    await db.update(schema.clubPlayers).set({ current_stars: 4 }).where(eq(schema.clubPlayers.id, squads[1][1]));
    await allReady(gameId);
    assert.deepEqual(await advancePhase(db, { gameId, userId: USERS[0].userId }), { ok: false, view: "office" });

    for (const user of USERS) assert.equal((await chooseBoardGoal(db, { gameId, userId: user.userId, optionId: "ambitious" })).ok, true);
    assert.equal((await chooseBoardGoal(db, { gameId, userId: USERS[0].userId, optionId: "risky" })).ok, true, "Wechsel erlaubt");
    assert.deepEqual(await advancePhase(db, { gameId, userId: USERS[0].userId }), { ok: false, view: "office" }, "Vertrag offen");
    await renewContract(db, { gameId, userId: USERS[0].userId, clubPlayerId: squads[0][0] });
    await allReady(gameId);
    assert.equal((await advancePhase(db, { gameId, userId: USERS[0].userId })).ok, true);
    assert.equal(await phaseOf(gameId), "deadline_day");

    await initializeDeadlineDay(db, { gameId, userId: USERS[0].userId });
    await db.update(schema.auctions).set({ status: "resolved" }).where(eq(schema.auctions.game_id, gameId));
    await allReady(gameId);
    await advancePhase(db, { gameId, userId: USERS[0].userId });
    assert.equal(await phaseOf(gameId), "season");
    const [signed] = await db.select().from(schema.clubPlayers).where(eq(schema.clubPlayers.id, squads[1][1]));
    assert.equal(signed.contract_ends_season, 4, "neuer Star bekommt drei Saisons");
    assert.equal((await officeOf(gameId, clubs[0].id))!.board.chosen?.option_id, "risky");
  });

  it("bucht einen Scouting-Auftrag und lässt genau einen von drei Spielern kaufen", async () => {
    const { gameId, clubs } = await makeGame("off_season", 2);
    const by = { gameId, userId: USERS[0].userId };
    const placed = await Promise.all([1, 2].map(() => placeScoutingOrder(db, { ...by, position: "ATT", minPotential: 5 })));
    assert.equal(placed.filter((result) => result.ok).length, 1, "bei Doppelklick genau einmal");
    assert.equal(await moneyOf(clubs[0].id), 170 * M);
    const [offer] = (await officeOf(gameId, clubs[0].id))!.offers;
    assert.equal(offer.candidates.length, 3);
    assert.ok(offer.candidates.every((candidate) => candidate.max_stars >= 5));
    assert.equal((await officeOf(gameId, clubs[1].id))!.offers.length, 0, "andere sehen die Auswahl nicht");

    assert.equal((await resolvePlayerChoice(db, { gameId, userId: USERS[1].userId, offerId: offer.id, index: 0 })).ok, false);
    const chosen = await Promise.all([0, 1].map((index) => resolvePlayerChoice(db, { ...by, offerId: offer.id, index })));
    assert.equal(chosen.filter((result) => result.ok).length, 1);
    const after = (await officeOf(gameId, clubs[0].id))!;
    assert.equal(after.offers.length, 0);
    assert.equal(after.scouting_order.next_fee, 60 * M);
  });

  for (const ruleset of ["superclub_2", "classic"] as const) {
    it(`${ruleset}: Managerduell ${ruleset === "classic" ? "läuft ohne" : "hält für die"} Ansprache an`, async () => {
      const { gameId, squads } = await makeGame("season", 1, ruleset);
      await initializeSeasonSchedule(db, { gameId, userId: USERS[0].userId });
      const participants = await db.select().from(schema.seasonParticipants).where(eq(schema.seasonParticipants.game_id, gameId));
      const humans = new Map(participants.filter((p) => p.kind === "human").map((p) => [p.id, p.display_name]));
      const [duel] = (await db.select().from(schema.fixtures).where(eq(schema.fixtures.game_id, gameId))).filter(
        (fixture) => humans.has(fixture.home_participant_id) && humans.has(fixture.away_participant_id),
      );
      const clubRows = await db.select().from(schema.clubs).where(eq(schema.clubs.game_id, gameId));
      const indexOf = (participantId: string) => {
        const clubId = participants.find((p) => p.id === participantId)!.club_id;
        return USERS.findIndex((user) => user.userId === clubRows.find((club) => club.id === clubId)!.clerk_user_id);
      };
      const sides = [indexOf(duel.home_participant_id), indexOf(duel.away_participant_id)];
      for (const side of sides) {
        const lineup = FORMATION.map((zone, slot) => ({ club_player_id: squads[side][slot], slot: slot + 1, zone }));
        assert.deepEqual(await saveLineup(db, { gameId, userId: USERS[side].userId, lineup }), { ok: true });
        await lockFixtureLineup(db, { gameId, userId: USERS[side].userId, fixtureId: duel.id, force: false });
      }
      const load = async () => (await db.select().from(schema.fixtures).where(eq(schema.fixtures.id, duel.id)))[0];
      for (const side of sides) assert.equal(await markReadyForNextThird(db, { gameId, userId: USERS[side].userId, fixtureId: duel.id }), true);
      if (ruleset === "classic") {
        assert.equal((await load()).status, "completed");
        return;
      }
      assert.equal((await load()).match_state, "in_progress");
      assert.equal(await markReadyForNextThird(db, { gameId, userId: USERS[sides[0]].userId, fixtureId: duel.id }), false, "ohne Ansprache geht es nicht weiter");
      assert.equal(await markReadyForNextThird(db, { gameId, userId: USERS[sides[0]].userId, fixtureId: duel.id, talk: "compact" }), true);
      const events = await db.select({ payload: schema.gameEvents.payload }).from(schema.gameEvents).where(eq(schema.gameEvents.game_id, gameId));
      assert.ok(!JSON.stringify(events).includes("compact"), "Ansprache steht in keinem Ereignis");
      assert.equal(await markReadyForNextThird(db, { gameId, userId: USERS[sides[1]].userId, fixtureId: duel.id, talk: "all_in" }), true);
      const played = await load();
      assert.equal(played.status, "completed");
      assert.equal((played.result as { thirds: unknown[] }).thirds.length, 3);
    });
  }

  for (const ruleset of ["superclub_2", "classic"] as const) {
    it(`${ruleset}: Saisonende ${ruleset === "classic" ? "ohne" : "mit"} Vorstandsziel und Zeitung`, async () => {
      const { gameId, clubs } = await makeGame("season", 1, ruleset);
      await initializeSeasonSchedule(db, { gameId, userId: USERS[0].userId });
      if (ruleset === "superclub_2") {
        await db.insert(schema.clubSeasonGoals).values(
          clubs.map((club, index) => ({ game_id: gameId, club_id: club.id, season_number: 1, kind: "board", option_id: index ? "safe" : "risky", target_rank: index ? 99 : 0 })),
        );
      }
      await db
        .update(schema.fixtures)
        .set({ status: "completed", match_state: "completed", home_score: 3, away_score: 0, home_third_points: 2, away_third_points: 1 })
        .where(eq(schema.fixtures.game_id, gameId));
      await rebuildSeasonStandings(db, gameId, 1);
      await allReady(gameId);
      const advanced = await Promise.all([1, 2].map(() => advancePhase(db, { gameId, userId: USERS[0].userId })));
      assert.equal(advanced.filter((result) => result.ok).length, 1);
      assert.equal(await phaseOf(gameId), "season_end");
      const history = await loadClubHistory(db, gameId);
      const awards = await db.select().from(schema.prestigeAwards).where(eq(schema.prestigeAwards.game_id, gameId));
      const goalAwards = awards.filter((award) => award.category.startsWith("board_goal"));
      if (ruleset === "classic") {
        assert.equal(history.papers.length, 0);
        assert.equal(goalAwards.length, 0);
        assert.equal((await db.select().from(schema.contractListings).where(eq(schema.contractListings.game_id, gameId))).length, 0);
        return;
      }
      assert.equal(history.papers.length, 1);
      assert.ok(history.papers[0].headline.length > 5);
      assert.deepEqual(goalAwards.map((award) => Number(award.points)).sort((x, y) => x - y), [-2, 2, 2]);
    });
  }
});
