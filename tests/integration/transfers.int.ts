/** Selling, manager transfers and poach requests against a real Neon branch. */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { and, asc, eq, inArray, lte } from "drizzle-orm";
import * as schema from "../../src/db/schema";
import { createLobbyGame, joinLobbyGame } from "../../src/lib/lobby/lobby-server";
import { DEFAULT_LOBBY_SETTINGS } from "../../src/lib/lobby/rules";
import {
  acceptPoachRequest,
  acceptTransferOffer,
  closePoachRequest,
  closeTransferOffer,
  counterTransferOffer,
  createPoachRequest,
  createTransferOffer,
  sellClubPlayer,
} from "../../src/lib/lobby/transfers-server";
import { openTestDb } from "./_db";

const { db, pool } = openTestDb();
const buyer = { userId: "transfer-buyer", displayName: "Kaeufer", imageUrl: null };
const seller = { userId: "transfer-seller", displayName: "Verkaeufer", imageUrl: null };
const createdGameIds: string[] = [];
const M = 1_000_000;

/** Two clubs in the off-season, six players each, plenty of money. */
async function twoClubGame() {
  const game = await createLobbyGame(db, {
    user: buyer,
    settings: { ...DEFAULT_LOBBY_SETTINGS, sponsoring_enabled: false },
    clubSelection: { kind: "custom", club_name: "Kaeufer FC", club_color: "#113355" },
  });
  createdGameIds.push(game.id);
  await joinLobbyGame(db, { roomCode: game.room_code, user: seller, clubSelection: { kind: "custom", club_name: "Verkaeufer FC", club_color: "#553311" } });
  await db.update(schema.games).set({ phase: "off_season", settings: { ...game.settings, seasonNumber: 1 } }).where(eq(schema.games.id, game.id));
  await db.update(schema.clubs).set({ money: 300 * M }).where(eq(schema.clubs.game_id, game.id));

  const clubRows = await db.select().from(schema.clubs).where(eq(schema.clubs.game_id, game.id));
  const buyerClub = clubRows.find((club) => club.clerk_user_id === buyer.userId)!;
  const sellerClub = clubRows.find((club) => club.clerk_user_id === seller.userId)!;
  const catalog = await db
    .select({ id: schema.players.id })
    .from(schema.players)
    .where(and(lte(schema.players.base_stars, 3), inArray(schema.players.visibility, ["public", "room"])))
    .orderBy(asc(schema.players.id))
    .limit(12);
  const insert = (clubId: string, ids: string[]) =>
    db
      .insert(schema.clubPlayers)
      .values(ids.map((id) => ({ club_id: clubId, player_id: id, current_stars: 3, stars_at_acquisition: 3, current_zone: "bench" as const, purchase_price: 0 })))
      .returning({ id: schema.clubPlayers.id });
  const buyerPlayers = await insert(buyerClub.id, catalog.slice(0, 6).map((p) => p.id));
  const sellerPlayers = await insert(sellerClub.id, catalog.slice(6, 12).map((p) => p.id));
  return {
    gameId: game.id,
    buyerClub,
    sellerClub,
    buyerPlayerIds: buyerPlayers.map((p) => p.id),
    sellerPlayerIds: sellerPlayers.map((p) => p.id),
  };
}

const money = async (clubId: string) => Number((await db.select({ money: schema.clubs.money }).from(schema.clubs).where(eq(schema.clubs.id, clubId)))[0].money);
const ownerOf = async (clubPlayerId: string) =>
  (await db.select({ club_id: schema.clubPlayers.club_id }).from(schema.clubPlayers).where(eq(schema.clubPlayers.id, clubPlayerId)))[0]?.club_id;
const offersFor = (gameId: string) => db.select().from(schema.transferOffers).where(eq(schema.transferOffers.game_id, gameId)).orderBy(asc(schema.transferOffers.created_at));

describe("transfers", () => {
  after(async () => {
    if (createdGameIds.length) await db.delete(schema.games).where(inArray(schema.games.id, createdGameIds));
    await pool.end();
  });

  it("verkauft einen Spieler bei Doppelklick nur einmal", async () => {
    const ctx = await twoClubGame();
    const before = await money(ctx.sellerClub.id);
    const params = { gameId: ctx.gameId, userId: seller.userId, clubPlayerId: ctx.sellerPlayerIds[0] };
    const results = await Promise.all([sellClubPlayer(db, params), sellClubPlayer(db, params)]);
    assert.equal(results.filter((r) => r.ok).length, 1);
    assert.equal(await ownerOf(params.clubPlayerId), undefined);

    const sales = await db
      .select()
      .from(schema.transactions)
      .where(and(eq(schema.transactions.club_id, ctx.sellerClub.id), eq(schema.transactions.reason, "player_sale")));
    assert.equal(sales.length, 1);
    assert.ok(Number(sales[0].amount) > 0);
    assert.equal(await money(ctx.sellerClub.id), before + Number(sales[0].amount));
  });

  it("nimmt ein Angebot bei Dreifachklick nur einmal an und bucht beide Seiten", async () => {
    const ctx = await twoClubGame();
    const target = ctx.sellerPlayerIds[1];
    const create = { gameId: ctx.gameId, userId: buyer.userId, targetClubPlayerId: target, offeredClubPlayerId: null, cashAmount: 20 * M };
    const created = await Promise.all([createTransferOffer(db, create), createTransferOffer(db, create)]);
    assert.equal(created.filter((r) => r.ok).length, 1, "kein doppeltes Angebot");

    const [offer] = await offersFor(ctx.gameId);
    const buyerBefore = await money(ctx.buyerClub.id);
    const sellerBefore = await money(ctx.sellerClub.id);
    const accepted = await Promise.all([1, 2, 3].map(() => acceptTransferOffer(db, { gameId: ctx.gameId, userId: seller.userId, offerId: offer.id })));
    assert.equal(accepted.filter((r) => r.ok).length, 1);

    assert.equal(await ownerOf(target), ctx.buyerClub.id);
    assert.equal(await money(ctx.buyerClub.id), buyerBefore - 20 * M);
    assert.equal(await money(ctx.sellerClub.id), sellerBefore + 20 * M);
    const bookings = await db.select().from(schema.transactions).where(and(eq(schema.transactions.game_id, ctx.gameId), eq(schema.transactions.reason, "manager_transfer")));
    assert.equal(bookings.length, 2);
  });

  it("verhandelt per Gegenangebot und tauscht Spieler", async () => {
    const ctx = await twoClubGame();
    const target = ctx.sellerPlayerIds[2];
    const swap = ctx.buyerPlayerIds[0];
    assert.equal((await createTransferOffer(db, { gameId: ctx.gameId, userId: buyer.userId, targetClubPlayerId: target, offeredClubPlayerId: null, cashAmount: 5 * M })).ok, true);
    const [first] = await offersFor(ctx.gameId);

    // Only the club asked may counter, and not with someone else's player.
    assert.equal((await counterTransferOffer(db, { gameId: ctx.gameId, userId: buyer.userId, offerId: first.id, offeredClubPlayerId: null, cashAmount: 9 * M })).ok, false);
    assert.equal((await counterTransferOffer(db, { gameId: ctx.gameId, userId: seller.userId, offerId: first.id, offeredClubPlayerId: target, cashAmount: 9 * M })).ok, false);
    assert.equal((await counterTransferOffer(db, { gameId: ctx.gameId, userId: seller.userId, offerId: first.id, offeredClubPlayerId: swap, cashAmount: 2 * M })).ok, true);

    const [old, counter] = await offersFor(ctx.gameId);
    assert.equal(old.status, "countered");
    assert.equal(counter.parent_offer_id, first.id);
    assert.equal((await acceptTransferOffer(db, { gameId: ctx.gameId, userId: seller.userId, offerId: counter.id })).ok, false, "Gegenangebot nimmt der Kaeufer an");
    assert.equal((await acceptTransferOffer(db, { gameId: ctx.gameId, userId: buyer.userId, offerId: counter.id })).ok, true);
    assert.equal(await ownerOf(target), ctx.buyerClub.id);
    assert.equal(await ownerOf(swap), ctx.sellerClub.id);
  });

  it("laesst bei gleichzeitigem Annehmen und Zurueckziehen nur eins gelten", async () => {
    const ctx = await twoClubGame();
    const target = ctx.sellerPlayerIds[3];
    await createTransferOffer(db, { gameId: ctx.gameId, userId: buyer.userId, targetClubPlayerId: target, offeredClubPlayerId: null, cashAmount: 10 * M });
    const [offer] = await offersFor(ctx.gameId);
    const buyerBefore = await money(ctx.buyerClub.id);

    const [acceptResult, cancelResult] = await Promise.all([
      acceptTransferOffer(db, { gameId: ctx.gameId, userId: seller.userId, offerId: offer.id }),
      closeTransferOffer(db, { gameId: ctx.gameId, userId: buyer.userId, offerId: offer.id, status: "cancelled" }),
    ]);
    assert.equal(Number(acceptResult.ok) + Number(cancelResult.ok), 1);
    const [after] = await offersFor(ctx.gameId);
    if (acceptResult.ok) {
      assert.equal(after.status, "accepted");
      assert.equal(await money(ctx.buyerClub.id), buyerBefore - 10 * M);
    } else {
      assert.equal(after.status, "cancelled");
      assert.equal(await money(ctx.buyerClub.id), buyerBefore);
      assert.equal(await ownerOf(target), ctx.sellerClub.id);
    }
  });

  it("wirbt einen Spieler ab, und eine Ablehnung sperrt ihn fuer die Saison", async () => {
    const ctx = await twoClubGame();
    await db.update(schema.clubs).set({ attractiveness_stars: 6 }).where(eq(schema.clubs.id, ctx.buyerClub.id));
    await db.update(schema.clubs).set({ attractiveness_stars: 1 }).where(eq(schema.clubs.id, ctx.sellerClub.id));
    const base = { gameId: ctx.gameId, userId: buyer.userId, cashAmount: 100 * M };

    const created = await Promise.all([
      createPoachRequest(db, { ...base, targetClubPlayerId: ctx.sellerPlayerIds[4] }),
      createPoachRequest(db, { ...base, targetClubPlayerId: ctx.sellerPlayerIds[4] }),
    ]);
    assert.equal(created.filter((r) => r.ok).length, 1);
    assert.ok(created.some((r) => !r.ok && r.error === "pair_request_exists"));

    const [request] = await db.select().from(schema.poachRequests).where(eq(schema.poachRequests.game_id, ctx.gameId));
    const sellerBefore = await money(ctx.sellerClub.id);
    const accepted = await Promise.all([
      acceptPoachRequest(db, { gameId: ctx.gameId, userId: seller.userId, requestId: request.id }),
      acceptPoachRequest(db, { gameId: ctx.gameId, userId: seller.userId, requestId: request.id }),
    ]);
    assert.equal(accepted.filter((r) => r.ok).length, 1);
    assert.equal(await ownerOf(ctx.sellerPlayerIds[4]), ctx.buyerClub.id);
    assert.equal(await money(ctx.sellerClub.id), sellerBefore + 100 * M);

    // Second season: a new request, this time declined.
    await db.update(schema.games).set({ settings: { ...DEFAULT_LOBBY_SETTINGS, seasonNumber: 2 } }).where(eq(schema.games.id, ctx.gameId));
    assert.equal((await createPoachRequest(db, { ...base, targetClubPlayerId: ctx.sellerPlayerIds[5] })).ok, true);
    const [, second] = await db.select().from(schema.poachRequests).where(eq(schema.poachRequests.game_id, ctx.gameId)).orderBy(asc(schema.poachRequests.created_at));
    assert.equal((await closePoachRequest(db, { gameId: ctx.gameId, userId: buyer.userId, requestId: second.id, status: "declined" })).ok, false, "nur der gefragte Club lehnt ab");
    assert.equal((await closePoachRequest(db, { gameId: ctx.gameId, userId: seller.userId, requestId: second.id, status: "declined" })).ok, true);
    const [declinedPlayer] = await db.select().from(schema.clubPlayers).where(eq(schema.clubPlayers.id, ctx.sellerPlayerIds[5]));
    assert.equal(declinedPlayer.club_id, ctx.sellerClub.id);
    assert.ok(declinedPlayer.unavailable_until_season != null);
  });
});
