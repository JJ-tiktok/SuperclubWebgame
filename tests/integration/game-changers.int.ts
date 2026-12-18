/** Draw reroll, game changer choices and the comeback bonus against a real Neon branch. */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { and, eq, inArray, sql } from "drizzle-orm";
import * as schema from "../../src/db/schema";
import { claimLastPlaceBonus, resolveGameChangerChoice, triggerDrawReroll } from "../../src/lib/lobby/game-changer-server";
import { createLobbyGame, joinLobbyGame } from "../../src/lib/lobby/lobby-server";
import { initializeSeasonSchedule } from "../../src/lib/lobby/match-server";
import { DEFAULT_LOBBY_SETTINGS } from "../../src/lib/lobby/rules";
import { openTestDb } from "./_db";

const { db, pool } = openTestDb();
const host = { userId: "gc-host", displayName: "Gastgeber", imageUrl: null };
const guest = { userId: "gc-guest", displayName: "Gast", imageUrl: null };
const createdGameIds: string[] = [];
const createdStaffCardIds: string[] = [];

async function twoClubGame(phase: "season" | "off_season") {
  const game = await createLobbyGame(db, {
    user: host,
    settings: { ...DEFAULT_LOBBY_SETTINGS, sponsoring_enabled: false },
    clubSelection: { kind: "custom", club_name: "Host FC", club_color: "#113355" },
  });
  createdGameIds.push(game.id);
  await joinLobbyGame(db, { roomCode: game.room_code, user: guest, clubSelection: { kind: "custom", club_name: "Gast FC", club_color: "#553311" } });
  await db.update(schema.games).set({ phase, settings: { ...game.settings, seasonNumber: 1 } }).where(eq(schema.games.id, game.id));
  await db.update(schema.clubs).set({ money: 0 }).where(eq(schema.clubs.game_id, game.id));
  const clubs = await db.select({ id: schema.clubs.id, clerk_user_id: schema.clubs.clerk_user_id }).from(schema.clubs).where(eq(schema.clubs.game_id, game.id));
  return { gameId: game.id, hostClub: clubs.find((c) => c.clerk_user_id === host.userId)!.id, guestClub: clubs.find((c) => c.clerk_user_id === guest.userId)!.id };
}

describe("game changers", () => {
  after(async () => {
    if (createdGameIds.length) await db.delete(schema.games).where(inArray(schema.games.id, createdGameIds));
    if (createdStaffCardIds.length) await db.delete(schema.staffCards).where(inArray(schema.staffCards.id, createdStaffCardIds));
    await pool.end();
  });

  it("erlaubt pro Club und Unentschieden genau einen Reroll", async () => {
    const { gameId, hostClub } = await twoClubGame("season");
    await initializeSeasonSchedule(db, { gameId, userId: host.userId });
    const [card] = await db
      .insert(schema.staffCards)
      .values({ content_key: `test_reroll_${Date.now()}`, display_name: "Reroll-Test", price: 1, effects: [{ type: "draw_reroll", threshold: 13 }] })
      .returning({ id: schema.staffCards.id });
    createdStaffCardIds.push(card.id);
    await db.insert(schema.clubStaff).values({ club_id: hostClub, staff_card_id: card.id });

    // A completed draw involving the host club.
    const [participant] = await db.select({ id: schema.seasonParticipants.id }).from(schema.seasonParticipants).where(eq(schema.seasonParticipants.club_id, hostClub));
    const [fixture] = await db
      .select({ id: schema.fixtures.id })
      .from(schema.fixtures)
      .where(and(eq(schema.fixtures.game_id, gameId), sql`${participant.id} in (${schema.fixtures.home_participant_id}, ${schema.fixtures.away_participant_id})`))
      .limit(1);
    await db.update(schema.fixtures).set({ status: "completed", match_state: "completed", home_score: 1, away_score: 1 }).where(eq(schema.fixtures.id, fixture.id));

    const params = { gameId, clubId: hostClub, fixtureId: fixture.id };
    assert.equal(await triggerDrawReroll(db, { ...params, userId: guest.userId }), false, "fremder Club");
    // Threshold 13 can never be reached with two dice: the attempt fails ...
    const results = await Promise.all([1, 2].map(() => triggerDrawReroll(db, { ...params, userId: host.userId })));
    assert.equal(results.filter(Boolean).length, 1, "genau ein Versuch");
    // ... and cannot simply be repeated until it works.
    assert.equal(await triggerDrawReroll(db, { ...params, userId: host.userId, random: () => 0.99 }), false);
    const [row] = await db.select({ home: schema.fixtures.home_score, away: schema.fixtures.away_score }).from(schema.fixtures).where(eq(schema.fixtures.id, fixture.id));
    assert.deepEqual(row, { home: 1, away: 1 });
  });

  it("zahlt den Comeback-Bonus nur einmal aus", async () => {
    const { gameId, hostClub } = await twoClubGame("off_season");
    await db
      .update(schema.clubs)
      .set({ prestige_state: { last_place_bonus_season: 1, consecutive_last_manager_seasons: 1 } })
      .where(eq(schema.clubs.id, hostClub));

    assert.equal(await claimLastPlaceBonus(db, { gameId, userId: guest.userId, bonusType: "money" }), "not_eligible");
    const results = await Promise.all([1, 2].map(() => claimLastPlaceBonus(db, { gameId, userId: host.userId, bonusType: "money" })));
    assert.deepEqual(results.sort(), [null, "not_eligible"].sort());

    const [club] = await db.select({ money: schema.clubs.money }).from(schema.clubs).where(eq(schema.clubs.id, hostClub));
    assert.equal(Number(club.money), 5_000_000);
    assert.equal(await claimLastPlaceBonus(db, { gameId, userId: host.userId, bonusType: "training" }), "not_eligible");
  });

  it("lost die Kartenwahl des Comeback-Bonus genau einmal auf", async () => {
    const { gameId, hostClub } = await twoClubGame("off_season");
    await db
      .update(schema.clubs)
      .set({ prestige_state: { last_place_bonus_season: 1, consecutive_last_manager_seasons: 1 } })
      .where(eq(schema.clubs.id, hostClub));

    assert.equal(await claimLastPlaceBonus(db, { gameId, userId: host.userId, bonusType: "game_changer" }), null);
    assert.equal(await claimLastPlaceBonus(db, { gameId, userId: host.userId, bonusType: "game_changer" }), "choice_open");

    const [pending] = await db.select().from(schema.clubGameChangers).where(eq(schema.clubGameChangers.club_id, hostClub));
    const candidates = (pending.choice_payload as { candidates: Array<{ card_id: string }> }).candidates;
    const choice = { type: "pick_offseason_card" as const, cardId: candidates[0].card_id };
    const results = await Promise.all([1, 2].map(() => resolveGameChangerChoice(db, { gameId, userId: host.userId, clubGameChangerId: pending.id, choice })));
    assert.equal(results.filter(Boolean).length, 1, "genau eine Auflosung");

    const news = await db.select().from(schema.matchNews).where(and(eq(schema.matchNews.game_id, gameId), eq(schema.matchNews.club_game_changer_id, pending.id)));
    assert.equal(news.length, 1);
    assert.equal(await claimLastPlaceBonus(db, { gameId, userId: host.userId, bonusType: "money" }), "not_eligible", "Bonus verbraucht");
  });
});
