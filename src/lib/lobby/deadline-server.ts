import { and, asc, eq, inArray, ne } from "drizzle-orm";
import type { Database, Queryable } from "@/db/client";
import { adjustClubMoney, appendGameEvent, withGameTx } from "@/db/game-tx";
import { pick } from "@/db/query-helpers";
import { auctions, bids, clubPlayers, clubs, players } from "@/db/schema";
import { MAX_SQUAD_SIZE } from "@/lib/game/rules";
import {
  canPlaceDeadlineBid,
  DEADLINE_BID_STEP,
  getDeadlineAuctionCount,
  getFirstDeadlineBidClubId,
  getNextDeadlineBidClubId,
} from "./deadline";
import { DRAFT_PLAYER_COLUMNS } from "./draft";
import { loadGameClubContext, touchGameSave } from "./game-context";
import { computePlayerMarketValues, resolvePlayerMarketMax } from "./player-market";
import { isMarketPoolPlayer } from "./player-pool";
import { getClubSquadCount } from "./scouting-server";
import { isSponsoringEnabled } from "./sponsoring";
import { onSponsorNewSigning } from "./sponsoring-server";
import { syncClubSquadCache } from "./squad-cache";
import { loadClubStaffEffects } from "./staff-effects";
import type { DraftPlayerRow } from "./types";
import { loadReservedPlayerIds } from "./reserved-players";

/**
 * Deadline day: one auction after the other, clubs bid or pass in turn.
 * Every action runs locked on the game, so two bids for the same turn
 * (double click, or a bid racing the host's timeout) are handled one by one.
 * `false` means "not allowed right now": the page just reloads.
 */

const AUCTION_COLUMNS = [
  "id", "game_id", "player_id", "status", "minimum_bid", "winning_club_id", "season_number", "auction_index",
  "current_bid_club_id", "current_amount", "turn_started_at", "passed_club_ids", "bid_order_club_ids",
] as const;

async function loadAuction(db: Queryable, auctionId: string) {
  const [auction] = await db.select(pick(auctions, AUCTION_COLUMNS)).from(auctions).where(eq(auctions.id, auctionId));
  return auction;
}
type AuctionRow = NonNullable<Awaited<ReturnType<typeof loadAuction>>>;

export async function areDeadlineAuctionsComplete(db: Queryable, gameId: string, seasonNumber: number) {
  const rows = await db
    .select({ status: auctions.status })
    .from(auctions)
    .where(and(eq(auctions.game_id, gameId), eq(auctions.season_number, seasonNumber)));
  return rows.length > 0 && rows.every((row) => row.status === "resolved" || row.status === "passed");
}

function shuffle<T>(items: T[], random: () => number) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

/** Market players nobody in this game owns and that are not already up for auction this season. */
async function pickDeadlinePlayers(db: Queryable, params: { count: number; gameId: string; seasonNumber: number; random: () => number }) {
  const gameClubIds = db.select({ id: clubs.id }).from(clubs).where(eq(clubs.game_id, params.gameId));
  const [reserved, ownedRows, auctionRows, candidates] = await Promise.all([
    loadReservedPlayerIds(db, params.gameId),
    db.select({ player_id: clubPlayers.player_id }).from(clubPlayers).where(inArray(clubPlayers.club_id, gameClubIds)),
    db
      .select({ player_id: auctions.player_id })
      .from(auctions)
      .where(and(eq(auctions.game_id, params.gameId), eq(auctions.season_number, params.seasonNumber))),
    db
      .select(pick(players, DRAFT_PLAYER_COLUMNS))
      .from(players)
      .where(and(inArray(players.visibility, ["public", "room"]), ne(players.region, "academy")))
      .orderBy(asc(players.id)),
  ]);
  const taken = new Set([...ownedRows, ...auctionRows].map((row) => row.player_id));
  const available = (candidates as unknown as DraftPlayerRow[]).filter((player) => isMarketPoolPlayer(player) && !taken.has(player.id) && !reserved.has(player.id));
  return shuffle(available, params.random).slice(0, params.count);
}

async function markAuctionPassed(db: Queryable, auctionId: string, passedClubIds: string[]) {
  await db
    .update(auctions)
    .set({
      current_bid_club_id: null,
      passed_club_ids: passedClubIds,
      resolved_at: new Date().toISOString(),
      status: "passed",
      turn_started_at: null,
    })
    .where(eq(auctions.id, auctionId));
}

async function openNextAuction(db: Queryable, gameId: string, seasonNumber: number) {
  const [next] = await db
    .select({ id: auctions.id, bid_order_club_ids: auctions.bid_order_club_ids })
    .from(auctions)
    .where(and(eq(auctions.game_id, gameId), eq(auctions.season_number, seasonNumber), eq(auctions.status, "scheduled")))
    .orderBy(asc(auctions.auction_index))
    .limit(1);
  if (!next) {
    return null;
  }

  const firstClubId = next.bid_order_club_ids[0] ?? null;
  const turnStartedAt = firstClubId ? new Date().toISOString() : null;
  await db.update(auctions).set({ current_bid_club_id: firstClubId, status: "open", turn_started_at: turnStartedAt }).where(eq(auctions.id, next.id));
  return { id: next.id, firstClubId, turnStartedAt };
}

/** Closes an auction without a buyer and opens the next one. */
async function closeAuctionWithoutSale(tx: Queryable, auction: AuctionRow, passedClubIds: string[], userId: string) {
  await markAuctionPassed(tx, auction.id, passedClubIds);
  const next = await openNextAuction(tx, auction.game_id, auction.season_number);
  await touchGameSave(tx, auction.game_id, userId);
  await appendGameEvent(tx, {
    gameId: auction.game_id,
    type: "AUCTION_CLOSED",
    actorClerkUserId: userId,
    payload: {
      auctionId: auction.id,
      needsRefetch: true,
      nextAuctionId: next?.id ?? null,
      nextClubId: next?.firstClubId ?? null,
      nextTurnStartedAt: next?.turnStartedAt ?? null,
      passedClubIds,
      status: "passed",
    },
  });
}

/**
 * Hands the player to the highest bidder (if they can still pay and have room)
 * and opens the next auction. Only an open or resolving auction is resolved,
 * so resolving twice cannot hand out the player twice.
 */
async function resolveAuction(tx: Queryable, auctionId: string, gameId: string, userId: string, sponsoringEnabled: boolean) {
  const auction = await loadAuction(tx, auctionId);
  if (!auction || auction.game_id !== gameId || (auction.status !== "open" && auction.status !== "resolving")) {
    return false;
  }

  const winningClubId = auction.winning_club_id;
  const amount = Number(auction.current_amount ?? 0);
  if (!winningClubId || amount <= 0) {
    await closeAuctionWithoutSale(tx, auction, auction.passed_club_ids, userId);
    return true;
  }

  const [[club], squadCount] = await Promise.all([
    tx.select({ money: clubs.money }).from(clubs).where(eq(clubs.id, winningClubId)),
    getClubSquadCount(tx, winningClubId),
  ]);
  if (!club || Number(club.money) < amount || squadCount >= MAX_SQUAD_SIZE) {
    await closeAuctionWithoutSale(tx, auction, auction.passed_club_ids, userId);
    return true;
  }

  const [[player], staffEffects] = await Promise.all([
    tx.select({ base_stars: players.base_stars, skill_max: players.skill_max }).from(players).where(eq(players.id, auction.player_id)),
    loadClubStaffEffects(tx, winningClubId),
  ]);
  const signingBonus = staffEffects
    .filter((effect) => effect.type === "new_signing_star_bonus")
    .reduce((sum, effect) => sum + Number(effect.stars ?? 0), 0);
  const stars = Math.min(Number(player.skill_max ?? player.base_stars), Number(player.base_stars) + signingBonus);

  await tx.insert(clubPlayers).values({
    club_id: winningClubId,
    current_stars: stars,
    current_zone: "bench",
    player_id: auction.player_id,
    purchase_price: amount,
    stars_at_acquisition: stars,
  });
  await syncClubSquadCache(tx, winningClubId);
  await adjustClubMoney(tx, {
    gameId,
    clubId: winningClubId,
    delta: -amount,
    reason: "deadline_purchase",
    metadata: { auction_id: auction.id, player_id: auction.player_id, season_number: auction.season_number },
  });

  const resolvedAt = new Date().toISOString();
  await tx
    .update(auctions)
    .set({ current_bid_club_id: null, resolved_at: resolvedAt, status: "resolved", turn_started_at: null })
    .where(eq(auctions.id, auction.id));

  if (sponsoringEnabled) {
    await onSponsorNewSigning(tx, winningClubId, auction.season_number, amount);
  }

  const next = await openNextAuction(tx, gameId, auction.season_number);
  await touchGameSave(tx, gameId, userId);
  await appendGameEvent(tx, {
    gameId,
    type: "AUCTION_CLOSED",
    actorClerkUserId: userId,
    payload: {
      amount,
      auctionId: auction.id,
      needsRefetch: true,
      nextAuctionId: next?.id ?? null,
      nextClubId: next?.firstClubId ?? null,
      nextTurnStartedAt: next?.turnStartedAt ?? null,
      playerId: auction.player_id,
      resolvedAt,
      status: "resolved",
      winningClubId,
    },
  });
  return true;
}

// ---------------------------------------------------------------------------
// Player actions
// ---------------------------------------------------------------------------

/** Host: creates this season's auctions and opens the first one. */
export async function initializeDeadlineDay(
  db: Database,
  params: { gameId: string; userId: string; random?: () => number },
): Promise<boolean> {
  const { gameId, userId, random = Math.random } = params;

  return withGameTx(db, gameId, async (tx) => {
    const { game, clubs: gameClubs } = await loadGameClubContext(tx, gameId, userId);
    if (game.phase !== "deadline_day" || game.host_clerk_user_id !== userId) {
      return false;
    }

    const seasonNumber = Number(game.settings?.seasonNumber ?? 1);
    const [existing] = await tx
      .select({ id: auctions.id })
      .from(auctions)
      .where(and(eq(auctions.game_id, gameId), eq(auctions.season_number, seasonNumber)))
      .limit(1);
    if (existing) {
      return false;
    }

    const auctionCount = getDeadlineAuctionCount(gameClubs.length);
    const picked = await pickDeadlinePlayers(tx, { count: auctionCount, gameId, seasonNumber, random });
    const firstClubId = getFirstDeadlineBidClubId(gameClubs);
    if (picked.length < auctionCount || !firstClubId) {
      throw new Error("Nicht genug verfügbare Spieler für den Deadline Day gefunden.");
    }

    const now = new Date().toISOString();
    const inserted = await tx
      .insert(auctions)
      .values(
        picked.map((player, index) => ({
          auction_index: index,
          bid_order_club_ids: gameClubs.map((club) => club.id),
          current_amount: 0,
          current_bid_club_id: index === 0 ? firstClubId : null,
          game_id: gameId,
          minimum_bid: computePlayerMarketValues({
            potentialCeiling: resolvePlayerMarketMax({
              baseStars: player.base_stars,
              currentStars: player.base_stars,
              potentialStars: player.potential_stars,
              skillMax: player.skill_max,
            }),
            stars: Number(player.base_stars ?? 1),
          }).minimumBid,
          passed_club_ids: [],
          player_id: player.id,
          season_number: seasonNumber,
          status: index === 0 ? ("open" as const) : ("scheduled" as const),
          turn_started_at: index === 0 ? now : null,
        })),
      )
      .returning({ id: auctions.id, status: auctions.status });

    await touchGameSave(tx, gameId, userId);
    await appendGameEvent(tx, {
      gameId,
      type: "DEADLINE_INITIALIZED",
      actorClerkUserId: userId,
      payload: {
        activeAuctionId: inserted.find((auction) => auction.status === "open")?.id ?? null,
        auctionCount: inserted.length,
        needsRefetch: true,
      },
    });
    return true;
  });
}

async function upsertBid(tx: Queryable, auctionId: string, clubId: string, amount: number) {
  const [row] = await tx
    .insert(bids)
    .values({ amount, auction_id: auctionId, club_id: clubId, locked: true })
    .onConflictDoUpdate({ target: [bids.auction_id, bids.club_id], set: { amount, locked: true } })
    .returning({ id: bids.id });
  return row.id;
}

export async function placeDeadlineBid(
  db: Database,
  params: { gameId: string; userId: string; auctionId: string; amountMillions: number },
): Promise<boolean> {
  const { gameId, userId, auctionId, amountMillions } = params;

  return withGameTx(db, gameId, async (tx) => {
    const { game, ownClub } = await loadGameClubContext(tx, gameId, userId);
    if (game.phase !== "deadline_day") {
      return false;
    }

    const [auction, squadCount, staffEffects] = await Promise.all([
      loadAuction(tx, auctionId),
      getClubSquadCount(tx, ownClub.id),
      loadClubStaffEffects(tx, ownClub.id),
    ]);
    if (!auction || auction.game_id !== gameId || auction.status !== "open") {
      return false;
    }

    const discount = staffEffects
      .filter((effect) => effect.type === "auction_discount")
      .reduce((sum, effect) => sum + Number(effect.amount ?? 0), 0);
    const bidCheck = canPlaceDeadlineBid({
      amount: amountMillions * DEADLINE_BID_STEP,
      currentAmount: Number(auction.current_amount ?? 0),
      currentBidClubId: auction.current_bid_club_id,
      minimumBid: Math.max(0, Number(auction.minimum_bid ?? 0) - discount),
      ownClubId: ownClub.id,
      ownMoney: Number(ownClub.money),
      squadSize: squadCount,
    });
    if (!bidCheck.ok) {
      return false;
    }

    const nextClubId = getNextDeadlineBidClubId({
      bidOrderClubIds: auction.bid_order_club_ids,
      currentClubId: ownClub.id,
      highestBidClubId: ownClub.id,
      passedClubIds: auction.passed_club_ids,
    });
    const bidId = await upsertBid(tx, auction.id, ownClub.id, bidCheck.normalizedAmount);
    const turnStartedAt = nextClubId ? new Date().toISOString() : null;
    await tx
      .update(auctions)
      .set({
        current_amount: bidCheck.normalizedAmount,
        current_bid_club_id: nextClubId,
        status: nextClubId ? "open" : "resolving",
        turn_started_at: turnStartedAt,
        winning_club_id: ownClub.id,
      })
      .where(eq(auctions.id, auction.id));

    if (nextClubId) {
      await touchGameSave(tx, gameId, userId);
    } else {
      await resolveAuction(tx, auction.id, gameId, userId, isSponsoringEnabled(game.settings));
    }

    await appendGameEvent(tx, {
      gameId,
      type: "AUCTION_BID_PLACED",
      actorClerkUserId: userId,
      payload: {
        amount: bidCheck.normalizedAmount,
        auctionId: auction.id,
        bidId,
        clubId: ownClub.id,
        currentAmount: bidCheck.normalizedAmount,
        nextClubId,
        passedClubIds: auction.passed_club_ids,
        status: nextClubId ? "open" : "resolving",
        turnStartedAt,
        winningClubId: ownClub.id,
      },
    });
    return true;
  });
}

export async function passDeadlineBid(db: Database, params: { gameId: string; userId: string; auctionId: string }): Promise<boolean> {
  const { gameId, userId, auctionId } = params;

  return withGameTx(db, gameId, async (tx) => {
    const { game, ownClub } = await loadGameClubContext(tx, gameId, userId);
    const auction = await loadAuction(tx, auctionId);
    if (
      !auction ||
      game.phase !== "deadline_day" ||
      auction.game_id !== gameId ||
      auction.status !== "open" ||
      auction.current_bid_club_id !== ownClub.id
    ) {
      return false;
    }

    const passedClubIds = [...new Set([...auction.passed_club_ids, ownClub.id])];
    const highestBidClubId = auction.winning_club_id ?? null;
    const nextClubId = getNextDeadlineBidClubId({
      bidOrderClubIds: auction.bid_order_club_ids,
      currentClubId: ownClub.id,
      highestBidClubId,
      passedClubIds,
    });
    const bidId = await upsertBid(tx, auction.id, ownClub.id, 0);

    if (!highestBidClubId && !nextClubId) {
      // Everybody passed without a bid.
      await closeAuctionWithoutSale(tx, auction, passedClubIds, userId);
      return true;
    }

    if (!nextClubId) {
      // Only the highest bidder is left: they get the player.
      await tx
        .update(auctions)
        .set({ current_bid_club_id: null, passed_club_ids: passedClubIds, status: "resolving", turn_started_at: null })
        .where(eq(auctions.id, auction.id));
      await resolveAuction(tx, auction.id, gameId, userId, isSponsoringEnabled(game.settings));
      return true;
    }

    const turnStartedAt = new Date().toISOString();
    await tx
      .update(auctions)
      .set({ current_bid_club_id: nextClubId, passed_club_ids: passedClubIds, turn_started_at: turnStartedAt })
      .where(eq(auctions.id, auction.id));
    await touchGameSave(tx, gameId, userId);
    await appendGameEvent(tx, {
      gameId,
      type: "AUCTION_PASSED",
      actorClerkUserId: userId,
      payload: { auctionId: auction.id, bidId, clubId: ownClub.id, needsRefetch: false, nextClubId, passedClubIds, status: "open", turnStartedAt },
    });
    return true;
  });
}

/** Host: ends the current auction now (e.g. when a manager does not react). */
export async function resolveDeadlineAuctionByHost(
  db: Database,
  params: { gameId: string; userId: string; auctionId: string },
): Promise<boolean> {
  const { gameId, userId, auctionId } = params;

  return withGameTx(db, gameId, async (tx) => {
    const { game } = await loadGameClubContext(tx, gameId, userId);
    if (game.phase !== "deadline_day" || game.host_clerk_user_id !== userId) {
      return false;
    }
    return resolveAuction(tx, auctionId, gameId, userId, isSponsoringEnabled(game.settings));
  });
}
