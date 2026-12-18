/** Deadline day auctions against a real Neon branch. */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { and, asc, eq, inArray } from "drizzle-orm";
import * as schema from "../../src/db/schema";
import { initializeDeadlineDay, passDeadlineBid, placeDeadlineBid, resolveDeadlineAuctionByHost } from "../../src/lib/lobby/deadline-server";
import { createLobbyGame, joinLobbyGame } from "../../src/lib/lobby/lobby-server";
import { DEFAULT_LOBBY_SETTINGS } from "../../src/lib/lobby/rules";
import { openTestDb } from "./_db";

const { db, pool } = openTestDb();
const host = { userId: "deadline-host", displayName: "Gastgeber", imageUrl: null };
const guest = { userId: "deadline-guest", displayName: "Gast", imageUrl: null };
const createdGameIds: string[] = [];
const M = 1_000_000;

/** Two clubs on deadline day with plenty of money; auctions already created. */
async function deadlineGame() {
  const game = await createLobbyGame(db, {
    user: host,
    settings: { ...DEFAULT_LOBBY_SETTINGS, sponsoring_enabled: false },
    clubSelection: { kind: "custom", club_name: "Host FC", club_color: "#113355" },
  });
  createdGameIds.push(game.id);
  await joinLobbyGame(db, { roomCode: game.room_code, user: guest, clubSelection: { kind: "custom", club_name: "Gast FC", club_color: "#553311" } });
  await db.update(schema.games).set({ phase: "deadline_day", settings: { ...game.settings, seasonNumber: 1 } }).where(eq(schema.games.id, game.id));
  await db.update(schema.clubs).set({ money: 200 * M }).where(eq(schema.clubs.game_id, game.id));
  const clubRows = await db.select().from(schema.clubs).where(eq(schema.clubs.game_id, game.id));
  const userOf = (clubId: string | null) => clubRows.find((club) => club.id === clubId)?.clerk_user_id ?? "";
  return { gameId: game.id, userOf };
}

const auctionsOf = (gameId: string) => db.select().from(schema.auctions).where(eq(schema.auctions.game_id, gameId)).orderBy(asc(schema.auctions.auction_index));
const money = async (clubId: string) => Number((await db.select({ money: schema.clubs.money }).from(schema.clubs).where(eq(schema.clubs.id, clubId)))[0].money);

describe("deadline day", () => {
  after(async () => {
    if (createdGameIds.length) await db.delete(schema.games).where(inArray(schema.games.id, createdGameIds));
    await pool.end();
  });

  it("legt die Auktionen bei Doppelklick nur einmal an, nur der Host darf", async () => {
    const ctx = await deadlineGame();
    assert.equal(await initializeDeadlineDay(db, { gameId: ctx.gameId, userId: guest.userId }), false);
    const results = await Promise.all([1, 2].map(() => initializeDeadlineDay(db, { gameId: ctx.gameId, userId: host.userId })));
    assert.equal(results.filter(Boolean).length, 1);

    const rows = await auctionsOf(ctx.gameId);
    assert.equal(rows.length, 3, "Clubs + 1 Auktionen");
    assert.equal(new Set(rows.map((row) => row.player_id)).size, 3);
    assert.deepEqual(rows.map((row) => row.status), ["open", "scheduled", "scheduled"]);
  });

  it("Gebot, Passen, Zuschlag: Spieler und Geld wechseln genau einmal", async () => {
    const ctx = await deadlineGame();
    await initializeDeadlineDay(db, { gameId: ctx.gameId, userId: host.userId });
    const [first] = await auctionsOf(ctx.gameId);
    const bidder = first.current_bid_club_id!;
    const amountMillions = Math.ceil(Number(first.minimum_bid) / M) + 1;

    const bids = await Promise.all([1, 2].map(() => placeDeadlineBid(db, { gameId: ctx.gameId, userId: ctx.userOf(bidder), auctionId: first.id, amountMillions })));
    assert.equal(bids.filter(Boolean).length, 1, "zweites Gebot: nicht mehr am Zug");

    const [afterBid] = await auctionsOf(ctx.gameId);
    const other = afterBid.current_bid_club_id!;
    assert.notEqual(other, bidder);
    const moneyBefore = await money(bidder);

    // The other club passes while the host forces the resolution at the same moment.
    const results = await Promise.all([
      passDeadlineBid(db, { gameId: ctx.gameId, userId: ctx.userOf(other), auctionId: first.id }),
      resolveDeadlineAuctionByHost(db, { gameId: ctx.gameId, userId: host.userId, auctionId: first.id }),
    ]);
    assert.ok(results.some(Boolean));

    const owned = await db.select().from(schema.clubPlayers).where(and(eq(schema.clubPlayers.club_id, bidder), eq(schema.clubPlayers.player_id, first.player_id)));
    assert.equal(owned.length, 1);
    assert.equal(await money(bidder), moneyBefore - amountMillions * M);
    const purchases = await db.select().from(schema.transactions).where(and(eq(schema.transactions.game_id, ctx.gameId), eq(schema.transactions.reason, "deadline_purchase")));
    assert.equal(purchases.length, 1);

    const [resolved, next] = await auctionsOf(ctx.gameId);
    assert.equal(resolved.status, "resolved");
    assert.equal(next.status, "open");
  });

  it("schliesst eine Auktion ohne Gebote, wenn alle passen", async () => {
    const ctx = await deadlineGame();
    await initializeDeadlineDay(db, { gameId: ctx.gameId, userId: host.userId });
    const [first] = await auctionsOf(ctx.gameId);
    const firstClub = first.current_bid_club_id!;
    assert.equal(await passDeadlineBid(db, { gameId: ctx.gameId, userId: ctx.userOf(firstClub), auctionId: first.id }), true);
    assert.equal(await passDeadlineBid(db, { gameId: ctx.gameId, userId: ctx.userOf(firstClub), auctionId: first.id }), false, "nicht mehr am Zug");

    const [afterPass] = await auctionsOf(ctx.gameId);
    assert.equal(await passDeadlineBid(db, { gameId: ctx.gameId, userId: ctx.userOf(afterPass.current_bid_club_id), auctionId: first.id }), true);

    const [closed, next] = await auctionsOf(ctx.gameId);
    assert.equal(closed.status, "passed");
    assert.equal(next.status, "open");
    const sold = await db.select().from(schema.clubPlayers).where(eq(schema.clubPlayers.player_id, first.player_id));
    assert.equal(sold.filter((row) => row.club_id === firstClub).length, 0);
  });
});
