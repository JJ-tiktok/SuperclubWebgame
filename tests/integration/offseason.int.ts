/** Offseason actions against a real Neon branch: investments, training, scouting, sponsoring. */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { and, asc, eq, inArray, lte } from "drizzle-orm";
import * as schema from "../../src/db/schema";
import { upgradeInvestment } from "../../src/lib/lobby/investments-server";
import { createLobbyGame } from "../../src/lib/lobby/lobby-server";
import { DEFAULT_LOBBY_SETTINGS } from "../../src/lib/lobby/rules";
import { buyScoutedPlayer, drawScoutingPlayer, passScoutedPlayer } from "../../src/lib/lobby/scouting-server";
import { processSponsorContractsAtSeasonEnd, signSponsorDeal } from "../../src/lib/lobby/sponsoring-server";
import {
  healInjuredPlayerByMedicalCenter,
  healInjuredPlayerByStaff,
  openStaffOffer,
  resolveStaffOffer,
} from "../../src/lib/lobby/staff-server";
import { trainPlayer } from "../../src/lib/lobby/training-server";
import { openTestDb } from "./_db";

const { db, pool } = openTestDb();
const user = { userId: "offseason-host", displayName: "Host", imageUrl: null };
const createdGameIds: string[] = [];

/** A one-club game already in the off-season with five low-star players. */
async function offseasonGame() {
  const game = await createLobbyGame(db, {
    user,
    settings: { ...DEFAULT_LOBBY_SETTINGS, sponsoring_enabled: true },
    clubSelection: { kind: "custom", club_name: "Offseason FC", club_color: "#445566" },
  });
  createdGameIds.push(game.id);
  await db
    .update(schema.games)
    .set({ phase: "off_season", settings: { ...game.settings, seasonNumber: 1 } })
    .where(eq(schema.games.id, game.id));
  // Draw limit as snapshotted at the start of the off-season (scouting level 2).
  const [club] = await db
    .update(schema.clubs)
    .set({ scouting_level: 2, offseason_scouting_capacity: 2 })
    .where(eq(schema.clubs.game_id, game.id))
    .returning();
  const catalog = await db
    .select({ id: schema.players.id, base_stars: schema.players.base_stars })
    .from(schema.players)
    .where(and(lte(schema.players.base_stars, 2), inArray(schema.players.visibility, ["public", "room"])))
    .orderBy(asc(schema.players.id))
    .limit(5);
  const owned = await db
    .insert(schema.clubPlayers)
    .values(catalog.map((p) => ({ club_id: club.id, player_id: p.id, current_stars: p.base_stars, stars_at_acquisition: p.base_stars, current_zone: "bench" as const, purchase_price: 0 })))
    .returning({ id: schema.clubPlayers.id });
  return { game, club, ownedIds: owned.map((row) => row.id) };
}

async function clubRow(clubId: string) {
  const [club] = await db.select().from(schema.clubs).where(eq(schema.clubs.id, clubId));
  return club;
}

describe("offseason", () => {
  let ctx: Awaited<ReturnType<typeof offseasonGame>>;
  before(async () => {
    ctx = await offseasonGame();
  });
  after(async () => {
    if (createdGameIds.length) await db.delete(schema.games).where(inArray(schema.games.id, createdGameIds));
    await pool.end();
  });

  it("baut bei Dreifachklick nur einmal aus und bucht das Geld einmal ab", async () => {
    const before = await clubRow(ctx.club.id);
    const params = { gameId: ctx.game.id, userId: user.userId, clubId: ctx.club.id, action: "training" };
    const results = await Promise.all([1, 2, 3].map(() => upgradeInvestment(db, params)));
    assert.equal(results.filter((r) => r.ok).length, 1);

    const after = await clubRow(ctx.club.id);
    assert.equal(after.training_level, (before.training_level ?? 1) + 1);
    const rows = await db.select().from(schema.investments).where(eq(schema.investments.club_id, ctx.club.id));
    assert.equal(rows.length, 1);
    assert.equal(Number(after.money), Number(before.money) - Number(rows[0].cost));
  });

  it("trainiert einen Spieler bei Dreifachklick nur einmal", async () => {
    const params = { gameId: ctx.game.id, userId: user.userId, clubPlayerId: ctx.ownedIds[0], rollDie: () => 6 };
    const results = await Promise.all([1, 2, 3].map(() => trainPlayer(db, params)));
    assert.equal(results.filter((r) => r.ok).length, 1);
    const trainings = await db
      .select()
      .from(schema.transactions)
      .where(and(eq(schema.transactions.club_id, ctx.club.id), eq(schema.transactions.reason, "training")));
    assert.equal(trainings.length, 1);
  });

  it("lehnt fremde Spieler beim Training ab", async () => {
    const other = await offseasonGame();
    await assert.rejects(
      trainPlayer(db, { gameId: ctx.game.id, userId: user.userId, clubPlayerId: other.ownedIds[0] }),
      /eigenen Club/,
    );
  });

  it("zieht, kauft (nur einmal) und passt Scouting-Karten", async () => {
    const base = { gameId: ctx.game.id, userId: user.userId };
    assert.equal((await drawScoutingPlayer(db, { ...base, clubId: ctx.club.id, pileKey: "europe", random: () => 0 })).ok, true);
    assert.equal((await drawScoutingPlayer(db, { ...base, clubId: ctx.club.id, pileKey: "asia", random: () => 0.5 })).ok, true);
    assert.equal((await drawScoutingPlayer(db, { ...base, clubId: ctx.club.id, pileKey: "africa" })).ok, false, "Limit von 2 Karten");
    const draws = await db.select().from(schema.scoutingDraws).where(eq(schema.scoutingDraws.club_id, ctx.club.id)).orderBy(asc(schema.scoutingDraws.draw_index));
    assert.equal(draws.length, 2);
    assert.notEqual(draws[0].player_id, draws[1].player_id);

    const moneyBefore = Number((await clubRow(ctx.club.id)).money);
    const buys = await Promise.all([1, 2, 3].map(() => buyScoutedPlayer(db, { ...base, drawId: draws[0].id })));
    assert.equal(buys.filter((r) => r.ok).length, 1);
    assert.ok(buys.some((r) => !r.ok && r.error === "invalid_draw"));

    const purchases = await db
      .select()
      .from(schema.transactions)
      .where(and(eq(schema.transactions.club_id, ctx.club.id), eq(schema.transactions.reason, "scouting_purchase")));
    assert.equal(purchases.length, 1);
    const after = await clubRow(ctx.club.id);
    assert.equal(Number(after.money), moneyBefore + Number(purchases[0].amount));
    assert.equal(after.squad_size, 6);

    assert.equal((await passScoutedPlayer(db, { ...base, drawId: draws[1].id })).ok, true);
    const [passed] = await db.select().from(schema.scoutingDraws).where(eq(schema.scoutingDraws.id, draws[1].id));
    assert.equal(passed.status, "passed");
  });

  it("schliesst einen Sponsorenvertrag bei Doppelklick nur einmal ab", async () => {
    const params = { gameId: ctx.game.id, userId: user.userId, dealId: "bockwurst_behrens" };
    const results = await Promise.all([signSponsorDeal(db, params), signSponsorDeal(db, params)]);
    assert.equal(results.filter((r) => r.ok).length, 1);
    assert.ok(results.some((r) => !r.ok && r.error === "Bereits ein aktiver Sponsorenvertrag"));
    const contracts = await db.select().from(schema.clubSponsorContracts).where(eq(schema.clubSponsorContracts.club_id, ctx.club.id));
    assert.equal(contracts.length, 1);
  });

  it("Nadidos Performance Programm: ein Spieler mit +2 pro Jahr genügt, schwächeres Training schadet nicht", async () => {
    const { game, club, ownedIds } = await offseasonGame();
    await db.update(schema.clubs).set({ training_level: 4, status: "established" }).where(eq(schema.clubs.id, club.id));
    await db.update(schema.clubPlayers).set({ current_stars: 1, skill_max_bonus: 5 }).where(eq(schema.clubPlayers.club_id, club.id));
    const train = async (index: number, die: number, gained: number) => {
      const result = await trainPlayer(db, { gameId: game.id, userId: user.userId, clubPlayerId: ownedIds[index], rollDie: () => die });
      assert.equal(result.ok && result.afterStars, 1 + gained);
    };
    const contract = async () => {
      const [row] = await db.select().from(schema.clubSponsorContracts).where(eq(schema.clubSponsorContracts.club_id, club.id));
      return { status: row.status, years: (row.progress as { player_growth_streak?: number }).player_growth_streak };
    };

    await train(0, 3, 2); // before signing, same summer
    assert.equal((await signSponsorDeal(db, { gameId: game.id, userId: user.userId, dealId: "nadidos_performance_programm" })).ok, true);
    await train(1, 2, 1);
    assert.deepEqual(await contract(), { status: "active", years: 1 });
    await train(2, 3, 2);
    assert.deepEqual(await contract(), { status: "active", years: 1 }, "zwei Spieler sind trotzdem ein Jahr");

    // A contract damaged by the old counting repairs itself.
    await db.update(schema.clubSponsorContracts).set({ progress: { player_growth_streak: 0 } }).where(eq(schema.clubSponsorContracts.club_id, club.id));
    await processSponsorContractsAtSeasonEnd(db, game.id, 1);
    assert.deepEqual(await contract(), { status: "active", years: 1 });

    await db.update(schema.games).set({ settings: { ...game.settings, seasonNumber: 2 } }).where(eq(schema.games.id, game.id));
    await train(3, 3, 2);
    await train(4, 2, 1);
    assert.deepEqual(await contract(), { status: "active", years: 2 });
    await processSponsorContractsAtSeasonEnd(db, game.id, 2);
    assert.deepEqual(await contract(), { status: "awaiting_reward_pick", years: 2 });
  });

  it("öffnet ein Staff-Angebot einmal und stellt die gewählte Karte einmal ein", async () => {
    const staffCtx = await offseasonGame();
    const base = { gameId: staffCtx.game.id, userId: user.userId, clubId: staffCtx.club.id };
    const opened = await Promise.all([openStaffOffer(db, base), openStaffOffer(db, base)]);
    assert.deepEqual(opened.sort(), [false, true]);

    const [offer] = await db.select().from(schema.staffOffers).where(eq(schema.staffOffers.club_id, staffCtx.club.id));
    assert.equal(offer.offered_card_ids.length, 2);
    assert.notEqual(offer.offered_card_ids[0], offer.offered_card_ids[1]);
    const slots = await db.select().from(schema.investments).where(eq(schema.investments.club_id, staffCtx.club.id));
    assert.deepEqual(slots.map((row) => row.action), ["staff"]);

    assert.equal(await resolveStaffOffer(db, { ...base, offerId: offer.id, chosenCardId: staffCtx.club.id }), false, "nur angebotene Karten");

    const moneyBefore = Number((await clubRow(staffCtx.club.id)).money);
    const chosenCardId = offer.offered_card_ids[0];
    const resolved = await Promise.all([1, 2, 3].map(() => resolveStaffOffer(db, { ...base, offerId: offer.id, chosenCardId })));
    assert.equal(resolved.filter(Boolean).length, 1);

    const hired = await db.select().from(schema.clubStaff).where(eq(schema.clubStaff.club_id, staffCtx.club.id));
    assert.equal(hired.length, 1);
    const [card] = await db.select().from(schema.staffCards).where(eq(schema.staffCards.id, chosenCardId));
    assert.equal(Number((await clubRow(staffCtx.club.id)).money), moneyBefore - Number(card.price));
  });

  it("heilt nur mit Mira bzw. freien Heilungen des Medical Centers", async () => {
    const healCtx = await offseasonGame();
    const base = { gameId: healCtx.game.id, userId: user.userId, clubId: healCtx.club.id, clubPlayerId: healCtx.ownedIds[0] };
    await db.update(schema.clubPlayers).set({ injured: true, injured_until_matchday: 3 }).where(eq(schema.clubPlayers.id, base.clubPlayerId));

    assert.equal(await healInjuredPlayerByStaff(db, base), false, "ohne Mira keine Heilung");
    assert.equal(await healInjuredPlayerByMedicalCenter(db, base), false, "ohne Medical Center keine Heilung");

    await db.update(schema.clubs).set({ medical_center_level: 1 }).where(eq(schema.clubs.id, healCtx.club.id));
    const heals = await Promise.all([healInjuredPlayerByMedicalCenter(db, base), healInjuredPlayerByMedicalCenter(db, base)]);
    assert.equal(heals.filter(Boolean).length, 1);
    const [player] = await db.select().from(schema.clubPlayers).where(eq(schema.clubPlayers.id, base.clubPlayerId));
    assert.equal(player.injured, false);
    assert.equal((await clubRow(healCtx.club.id)).medical_heals_used_season, 1);
  });
});
