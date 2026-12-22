import { and, eq, inArray, ne, or } from "drizzle-orm";
import type { Database, Queryable } from "@/db/client";
import { adjustClubMoney, appendGameEvent, withGameTx } from "@/db/game-tx";
import { jsonbContains, pick } from "@/db/query-helpers";
import { clubPlayers, clubs, players, poachRequests, transactions, transferOffers } from "@/db/schema";
import { DRAFT_PLAYER_COLUMNS } from "./draft";
import { resolvePoachAttractivenessStars } from "./club-status";
import { loadGameClubContext, touchGameSave } from "./game-context";
import { getActivePendingEffects } from "./pending-effects-server";
import { getClubPlayerMarketValues } from "./player-market";
import { ownedSkillMax } from "@/lib/lobby/owned-skill-max";
import { getClubPlayerDisplayNameFromRow, normalizeClubPlayerCustomName } from "./player-names";
import { canAcceptPoachRequest, canCreatePoachRequest, getPoachUnavailableSeason, resolvePoachMinimumBid } from "./poach";
import { isPrestigeEnabled } from "./prestige";
import { recordQualifiedTransferSale } from "./prestige-server";
import { canSellClubPlayer, isOffseasonPhase, isOffseasonTransfersBlocked, resolveClubPlayerSaleValue } from "./scouting";
import { getClubSquadCount } from "./scouting-server";
import { isSponsoringEnabled } from "./sponsoring";
import { onSponsorPlayerSold } from "./sponsoring-server";
import { syncClubSquadCache } from "./squad-cache";
import {
  buildTransferOfferClosePayload,
  canAcceptTransferOffer,
  canCreateTransferOffer,
  getTransferOfferCreatorClubId,
  getTransferOfferResponderClubId,
  type TransferOfferCloseStatus,
} from "./transfers";
import { hasPendingContract } from "./reserved-players";

/**
 * Selling, renaming, manager transfer offers and poach requests. Every action
 * runs locked on the game: two clicks, or both managers clicking at the same
 * moment, are processed one after the other.
 *
 * `{ ok: false }` without an error: not allowed right now, the page just reloads.
 */
export type TransferResult = { ok: true } | { ok: false; error?: string };
const rejected: TransferResult = { ok: false };

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

async function isClubTransferBlocked(db: Queryable, clubId: string, phase: string) {
  return isOffseasonTransfersBlocked(await getActivePendingEffects(db, clubId), phase);
}

async function eitherClubTransferBlocked(db: Queryable, clubIds: [string, string], phase: string) {
  return (await isClubTransferBlocked(db, clubIds[0], phase)) || (await isClubTransferBlocked(db, clubIds[1], phase));
}

/**
 * Closes open swap offers that reference a club player before the row is deleted.
 * Required because `offered_club_player_id` uses ON DELETE SET NULL while
 * `offered_player_id` would remain set and violate `transfer_offers` checks.
 */
export async function cancelOpenSwapTransferOffersForClubPlayer(
  db: Queryable,
  clubPlayerId: string,
  status: "cancelled" | "expired" = "expired",
) {
  await db
    .update(transferOffers)
    .set(buildTransferOfferClosePayload(status))
    .where(and(eq(transferOffers.offered_club_player_id, clubPlayerId), eq(transferOffers.status, "open")));
}

export async function expireOpenTransferOffers(db: Queryable, gameId: string, seasonNumber: number) {
  await db
    .update(transferOffers)
    .set(buildTransferOfferClosePayload("expired"))
    .where(and(eq(transferOffers.game_id, gameId), eq(transferOffers.season_number, seasonNumber), eq(transferOffers.status, "open")));
}

async function closeOffer(db: Queryable, offerId: string, status: TransferOfferCloseStatus) {
  const closed = await db
    .update(transferOffers)
    .set(buildTransferOfferClosePayload(status))
    .where(and(eq(transferOffers.id, offerId), eq(transferOffers.status, "open")))
    .returning({ id: transferOffers.id });
  return closed.length > 0;
}

const OFFER_COLUMNS = [
  "id", "game_id", "season_number", "parent_offer_id", "created_by_club_id", "responder_club_id", "from_club_id",
  "to_club_id", "target_club_player_id", "target_player_id", "offered_club_player_id", "offered_player_id", "cash_amount",
  "status",
] as const;

async function loadOffer(db: Queryable, offerId: string, gameId: string) {
  const [offer] = await db
    .select(pick(transferOffers, OFFER_COLUMNS))
    .from(transferOffers)
    .where(and(eq(transferOffers.id, offerId), eq(transferOffers.game_id, gameId)));
  return offer;
}
type OfferRow = NonNullable<Awaited<ReturnType<typeof loadOffer>>>;

async function loadOwnedPlayer(db: Queryable, clubPlayerId: string) {
  const [row] = await db
    .select({ id: clubPlayers.id, club_id: clubPlayers.club_id, player_id: clubPlayers.player_id, current_stars: clubPlayers.current_stars })
    .from(clubPlayers)
    .where(eq(clubPlayers.id, clubPlayerId));
  return row;
}

/** Players a club gave away by manager transfer this season (see MANAGER_TRANSFER_DEPARTURE_LIMIT). */
async function getManagerTransferDepartureCount(db: Queryable, gameId: string, clubId: string, seasonNumber: number) {
  const rows = await db
    .select({
      from_club_id: transferOffers.from_club_id,
      to_club_id: transferOffers.to_club_id,
      offered_club_player_id: transferOffers.offered_club_player_id,
    })
    .from(transferOffers)
    .where(
      and(
        eq(transferOffers.game_id, gameId),
        eq(transferOffers.season_number, seasonNumber),
        eq(transferOffers.status, "accepted"),
        or(eq(transferOffers.from_club_id, clubId), eq(transferOffers.to_club_id, clubId)),
      ),
    );
  return rows.reduce(
    (count, row) => count + (row.to_club_id === clubId ? 1 : 0) + (row.from_club_id === clubId && row.offered_club_player_id ? 1 : 0),
    0,
  );
}

function transferMetadata(offer: OfferRow, role: "buyer" | "seller") {
  return {
    cash_amount: Number(offer.cash_amount),
    from_club_id: offer.from_club_id,
    offered_club_player_id: offer.offered_club_player_id ?? null,
    offered_player_id: offer.offered_player_id ?? null,
    role,
    season_number: offer.season_number,
    target_club_player_id: offer.target_club_player_id,
    target_player_id: offer.target_player_id,
    to_club_id: offer.to_club_id,
    transfer_offer_id: offer.id,
  };
}

/** Moves a player to another club: bench, no lineup slot, fresh tenure; clears the old club's captain. */
async function movePlayer(
  db: Queryable,
  params: {
    clubPlayerId: string;
    fromClubId: string;
    toClubId: string;
    currentStars: number | string;
    purchasePrice?: number;
    clearUnavailable?: boolean;
  },
) {
  await db
    .update(clubs)
    .set({ captain_club_player_id: null })
    .where(and(eq(clubs.id, params.fromClubId), eq(clubs.captain_club_player_id, params.clubPlayerId)));
  await db
    .update(clubPlayers)
    .set({
      acquired_at: new Date().toISOString(),
      club_id: params.toClubId,
      current_zone: "bench",
      lineup_slot: null,
      seasons_at_club: 1,
      stars_at_acquisition: Math.trunc(Number(params.currentStars)),
      ...(params.purchasePrice !== undefined ? { purchase_price: params.purchasePrice } : {}),
      ...(params.clearUnavailable ? { unavailable_until_season: null } : {}),
    })
    .where(and(eq(clubPlayers.id, params.clubPlayerId), eq(clubPlayers.club_id, params.fromClubId)));
}

// ---------------------------------------------------------------------------
// Selling and renaming
// ---------------------------------------------------------------------------

export async function sellClubPlayer(
  db: Database,
  params: { gameId: string; userId: string; clubPlayerId: string },
): Promise<TransferResult> {
  const { gameId, userId, clubPlayerId } = params;

  return withGameTx(db, gameId, async (tx): Promise<TransferResult> => {
    const { game, ownClub } = await loadGameClubContext(tx, gameId, userId);
    const [owned] = await tx
      .select({
        id: clubPlayers.id,
        club_id: clubPlayers.club_id,
        current_stars: clubPlayers.current_stars,
        player_id: clubPlayers.player_id,
        purchase_price: clubPlayers.purchase_price,
        base_stars: players.base_stars,
        potential_stars: players.potential_stars,
        skill_max: ownedSkillMax,
        metadata: players.metadata,
      })
      .from(clubPlayers)
      .innerJoin(players, eq(players.id, clubPlayers.player_id))
      .where(eq(clubPlayers.id, clubPlayerId));

    if (!owned || owned.club_id !== ownClub.id || !isOffseasonPhase(game.phase)) {
      return rejected;
    }
    if (await hasPendingContract(tx, game.settings, [owned.id])) {
      return { ok: false, error: "contract_pending" };
    }

    const lockedByEffect = (await getActivePendingEffects(tx, ownClub.id, "current_offseason")).some(
      (effect) =>
        effect.effect_type === "offseason_lock" && ((effect.payload as { blocks?: string[] }).blocks ?? []).includes("transfers"),
    );
    if (lockedByEffect) {
      return rejected;
    }

    const seasonNumber = Number(game.settings?.seasonNumber ?? 1);
    const [saleRows, squadCount] = await Promise.all([
      tx
        .select({ id: transactions.id })
        .from(transactions)
        .where(
          and(
            eq(transactions.game_id, gameId),
            eq(transactions.club_id, ownClub.id),
            eq(transactions.reason, "player_sale"),
            jsonbContains(transactions.metadata, { season_number: seasonNumber }),
          ),
        ),
      getClubSquadCount(tx, ownClub.id),
    ]);
    const saleCheck = canSellClubPlayer({ isOffseason: true, salesCount: saleRows.length, squadSize: squadCount });
    if (!saleCheck.ok) {
      return rejected;
    }

    const isRelease = saleCheck.mode === "release";
    const saleValue = resolveClubPlayerSaleValue({
      scoutingPrice: getClubPlayerMarketValues({
        current_stars: owned.current_stars,
        player: { base_stars: owned.base_stars, potential_stars: owned.potential_stars, skill_max: owned.skill_max },
      }).scoutingPrice,
      squadSize: squadCount,
    });

    if (isPrestigeEnabled(game.settings) && !isRelease) {
      await recordQualifiedTransferSale(
        tx,
        ownClub.id,
        saleValue,
        owned.purchase_price == null ? null : Number(owned.purchase_price),
        owned.metadata as Record<string, unknown> | null,
      );
    }

    await cancelOpenSwapTransferOffersForClubPlayer(tx, owned.id, "cancelled");
    await tx.delete(clubPlayers).where(and(eq(clubPlayers.id, owned.id), eq(clubPlayers.club_id, ownClub.id)));
    const squadStats = (await syncClubSquadCache(tx, ownClub.id)).get(ownClub.id);

    const money = await adjustClubMoney(tx, {
      gameId,
      clubId: ownClub.id,
      delta: saleValue,
      reason: isRelease ? "player_release" : "player_sale",
      metadata: {
        club_player_id: owned.id,
        player_id: owned.player_id,
        release_reason: isRelease ? "squad_over_capacity" : null,
        season_number: seasonNumber,
      },
    });

    if (isSponsoringEnabled(game.settings)) {
      await onSponsorPlayerSold(tx, ownClub.id, seasonNumber);
    }

    await touchGameSave(tx, gameId, userId);
    await appendGameEvent(tx, {
      gameId,
      type: "SAVE_UPDATED",
      actorClerkUserId: userId,
      payload: { clubId: ownClub.id, money, needsRefetch: false, squadSize: squadStats?.squad_size, squadStars: squadStats?.squad_stars },
    });
    return { ok: true };
  });
}

export async function renameClubPlayer(
  db: Database,
  params: { gameId: string; userId: string; clubPlayerId: string; customName: unknown },
): Promise<TransferResult> {
  const { gameId, userId, clubPlayerId } = params;
  const normalized = normalizeClubPlayerCustomName(params.customName);
  if (!normalized.ok) {
    return rejected;
  }

  return withGameTx(db, gameId, async (tx): Promise<TransferResult> => {
    const { ownClub } = await loadGameClubContext(tx, gameId, userId);
    const [owned] = await tx
      .select({ club_id: clubPlayers.club_id, display_name: players.display_name })
      .from(clubPlayers)
      .innerJoin(players, eq(players.id, clubPlayers.player_id))
      .where(eq(clubPlayers.id, clubPlayerId));
    if (!owned || owned.club_id !== ownClub.id) {
      return rejected;
    }

    await tx
      .update(clubPlayers)
      .set({ custom_name: normalized.value })
      .where(and(eq(clubPlayers.id, clubPlayerId), eq(clubPlayers.club_id, ownClub.id)));
    await touchGameSave(tx, gameId, userId);
    await appendGameEvent(tx, {
      gameId,
      type: "SAVE_UPDATED",
      actorClerkUserId: userId,
      payload: {
        clubId: ownClub.id,
        clubPlayerId,
        customName: normalized.value,
        displayName: normalized.value || getClubPlayerDisplayNameFromRow({ player: { display_name: owned.display_name } }),
        needsRefetch: true,
      },
    });
    return { ok: true };
  });
}

// ---------------------------------------------------------------------------
// Manager transfer offers
// ---------------------------------------------------------------------------

type OfferInput = { offeredClubPlayerId: string | null; cashAmount: number };

/**
 * Checks the terms of a new offer (or counter offer) from `fromClubId` for the
 * target player. Returns the offered player's catalog id, or null when not allowed.
 */
async function validateOfferTerms(
  tx: Queryable,
  params: OfferInput & { phase: string; fromClubId: string; toClubId: string; targetClubPlayerId: string; replacesOfferId?: string },
): Promise<{ offeredPlayerId: string | null } | null> {
  let offeredPlayerId: string | null = null;
  if (params.offeredClubPlayerId) {
    const offered = await loadOwnedPlayer(tx, params.offeredClubPlayerId);
    if (!offered || offered.club_id !== params.fromClubId) {
      return null;
    }
    offeredPlayerId = offered.player_id;
  }

  const check = canCreateTransferOffer({
    cashAmount: params.cashAmount,
    hasOfferedPlayer: Boolean(params.offeredClubPlayerId),
    isOffseason: isOffseasonPhase(params.phase),
    targetOwnClub: params.toClubId === params.fromClubId,
    transfersBlocked: await eitherClubTransferBlocked(tx, [params.fromClubId, params.toClubId], params.phase),
  });
  if (!check.ok) {
    return null;
  }

  const notReplaced = params.replacesOfferId ? [ne(transferOffers.id, params.replacesOfferId)] : [];
  const [sameTarget, sameOffered] = await Promise.all([
    tx
      .select({ id: transferOffers.id })
      .from(transferOffers)
      .where(
        and(
          eq(transferOffers.from_club_id, params.fromClubId),
          eq(transferOffers.target_club_player_id, params.targetClubPlayerId),
          eq(transferOffers.status, "open"),
          ...notReplaced,
        ),
      )
      .limit(1),
    params.offeredClubPlayerId
      ? tx
          .select({ id: transferOffers.id })
          .from(transferOffers)
          .where(
            and(eq(transferOffers.offered_club_player_id, params.offeredClubPlayerId), eq(transferOffers.status, "open"), ...notReplaced),
          )
          .limit(1)
      : Promise.resolve([]),
  ]);
  if (sameTarget.length > 0 || sameOffered.length > 0) {
    return null;
  }
  return { offeredPlayerId };
}

export async function createTransferOffer(
  db: Database,
  params: OfferInput & { gameId: string; userId: string; targetClubPlayerId: string },
): Promise<TransferResult> {
  const { gameId, userId, targetClubPlayerId, offeredClubPlayerId, cashAmount } = params;

  return withGameTx(db, gameId, async (tx): Promise<TransferResult> => {
    const { game, clubs: gameClubs, ownClub } = await loadGameClubContext(tx, gameId, userId);
    const target = await loadOwnedPlayer(tx, targetClubPlayerId);
    if (!target || !gameClubs.some((club) => club.id === target.club_id)) {
      return rejected;
    }
    if (await hasPendingContract(tx, game.settings, [target.id, offeredClubPlayerId])) {
      return rejected;
    }

    const terms = await validateOfferTerms(tx, {
      phase: game.phase,
      fromClubId: ownClub.id,
      toClubId: target.club_id,
      targetClubPlayerId: target.id,
      offeredClubPlayerId,
      cashAmount,
    });
    if (!terms) {
      return rejected;
    }

    const [inserted] = await tx
      .insert(transferOffers)
      .values({
        cash_amount: cashAmount,
        created_by_club_id: ownClub.id,
        from_club_id: ownClub.id,
        game_id: gameId,
        offered_club_player_id: offeredClubPlayerId,
        offered_player_id: terms.offeredPlayerId,
        responder_club_id: target.club_id,
        season_number: Number(game.settings?.seasonNumber ?? 1),
        target_club_player_id: target.id,
        target_player_id: target.player_id,
        to_club_id: target.club_id,
      })
      .returning({ id: transferOffers.id });

    await touchGameSave(tx, gameId, userId);
    await appendGameEvent(tx, {
      gameId,
      type: "TRANSFER_OFFER_CREATED",
      actorClerkUserId: userId,
      payload: { fromClubId: ownClub.id, needsRefetch: true, offerId: inserted.id, toClubId: target.club_id },
    });
    return { ok: true };
  });
}

/** The selling club answers with other terms; the old offer is closed as "countered". */
export async function counterTransferOffer(
  db: Database,
  params: OfferInput & { gameId: string; userId: string; offerId: string },
): Promise<TransferResult> {
  const { gameId, userId, offerId, offeredClubPlayerId, cashAmount } = params;

  return withGameTx(db, gameId, async (tx): Promise<TransferResult> => {
    const { game, ownClub } = await loadGameClubContext(tx, gameId, userId);
    const offer = await loadOffer(tx, offerId, gameId);
    if (!offer || offer.status !== "open" || offer.to_club_id !== ownClub.id) {
      return rejected;
    }

    const terms = await validateOfferTerms(tx, {
      phase: game.phase,
      fromClubId: offer.from_club_id,
      toClubId: offer.to_club_id,
      targetClubPlayerId: offer.target_club_player_id,
      offeredClubPlayerId,
      cashAmount,
      replacesOfferId: offer.id,
    });
    if (!terms || !(await closeOffer(tx, offer.id, "countered"))) {
      return rejected;
    }

    const [inserted] = await tx
      .insert(transferOffers)
      .values({
        cash_amount: cashAmount,
        created_by_club_id: ownClub.id,
        from_club_id: offer.from_club_id,
        game_id: gameId,
        offered_club_player_id: offeredClubPlayerId,
        offered_player_id: terms.offeredPlayerId,
        parent_offer_id: offer.id,
        responder_club_id: offer.from_club_id,
        season_number: offer.season_number,
        target_club_player_id: offer.target_club_player_id,
        target_player_id: offer.target_player_id,
        to_club_id: offer.to_club_id,
      })
      .returning({ id: transferOffers.id });

    await touchGameSave(tx, gameId, userId);
    const clubsPayload = { fromClubId: offer.from_club_id, toClubId: offer.to_club_id, needsRefetch: true };
    await appendGameEvent(tx, {
      gameId,
      type: "TRANSFER_OFFER_RESOLVED",
      actorClerkUserId: userId,
      payload: { ...clubsPayload, offerId: offer.id, status: "countered" },
    });
    await appendGameEvent(tx, {
      gameId,
      type: "TRANSFER_OFFER_CREATED",
      actorClerkUserId: userId,
      payload: { ...clubsPayload, offerId: inserted.id, parentOfferId: offer.id },
    });
    return { ok: true };
  });
}

export async function acceptTransferOffer(
  db: Database,
  params: { gameId: string; userId: string; offerId: string },
): Promise<TransferResult> {
  const { gameId, userId, offerId } = params;

  return withGameTx(db, gameId, async (tx): Promise<TransferResult> => {
    const { game, ownClub } = await loadGameClubContext(tx, gameId, userId);
    const offer = await loadOffer(tx, offerId, gameId);
    if (!offer || offer.status !== "open" || getTransferOfferResponderClubId(offer) !== ownClub.id) {
      return rejected;
    }
    if (await hasPendingContract(tx, game.settings, [offer.target_club_player_id, offer.offered_club_player_id])) {
      return rejected;
    }

    const [[target], offered, clubRows, buyerSquadSize, sellerSquadSize, buyerDepartures, sellerDepartures] = await Promise.all([
      tx
        .select({
          club_id: clubPlayers.club_id,
          current_stars: clubPlayers.current_stars,
          purchase_price: clubPlayers.purchase_price,
          metadata: players.metadata,
        })
        .from(clubPlayers)
        .innerJoin(players, eq(players.id, clubPlayers.player_id))
        .where(eq(clubPlayers.id, offer.target_club_player_id)),
      offer.offered_club_player_id ? loadOwnedPlayer(tx, offer.offered_club_player_id) : Promise.resolve(undefined),
      tx.select({ id: clubs.id, money: clubs.money }).from(clubs).where(inArray(clubs.id, [offer.from_club_id, offer.to_club_id])),
      getClubSquadCount(tx, offer.from_club_id),
      getClubSquadCount(tx, offer.to_club_id),
      getManagerTransferDepartureCount(tx, gameId, offer.from_club_id, offer.season_number),
      getManagerTransferDepartureCount(tx, gameId, offer.to_club_id, offer.season_number),
    ]);

    // A player in the deal has moved since the offer was made.
    if (!target || target.club_id !== offer.to_club_id || (offer.offered_club_player_id && offered?.club_id !== offer.from_club_id)) {
      await closeOffer(tx, offer.id, "expired");
      return rejected;
    }

    const buyer = clubRows.find((club) => club.id === offer.from_club_id);
    if (!buyer || !clubRows.some((club) => club.id === offer.to_club_id)) {
      return rejected;
    }

    const cash = Number(offer.cash_amount);
    const acceptCheck = canAcceptTransferOffer({
      buyerDepartureCount: buyerDepartures,
      buyerGivesPlayer: Boolean(offer.offered_club_player_id),
      buyerMoney: Number(buyer.money),
      buyerSquadSize,
      cashAmount: cash,
      isOffseason: isOffseasonPhase(game.phase),
      sellerDepartureCount: sellerDepartures,
      sellerSquadSize,
      transfersBlocked: await eitherClubTransferBlocked(tx, [offer.from_club_id, offer.to_club_id], game.phase),
    });
    if (!acceptCheck.ok) {
      return rejected;
    }

    await movePlayer(tx, {
      clubPlayerId: offer.target_club_player_id,
      fromClubId: offer.to_club_id,
      toClubId: offer.from_club_id,
      currentStars: target.current_stars,
      purchasePrice: cash,
    });
    if (offer.offered_club_player_id && offered) {
      await movePlayer(tx, {
        clubPlayerId: offer.offered_club_player_id,
        fromClubId: offer.from_club_id,
        toClubId: offer.to_club_id,
        currentStars: offered.current_stars,
      });
    }
    await tx
      .update(transferOffers)
      .set({ resolved_at: new Date().toISOString(), status: "accepted" })
      .where(eq(transferOffers.id, offer.id));

    await adjustClubMoney(tx, {
      gameId,
      clubId: offer.from_club_id,
      delta: -cash,
      reason: "manager_transfer",
      metadata: transferMetadata(offer, "buyer"),
    });
    await adjustClubMoney(tx, {
      gameId,
      clubId: offer.to_club_id,
      delta: cash,
      reason: "manager_transfer",
      metadata: transferMetadata(offer, "seller"),
    });

    if (isPrestigeEnabled(game.settings)) {
      await recordQualifiedTransferSale(
        tx,
        offer.to_club_id,
        cash,
        target.purchase_price == null ? null : Number(target.purchase_price),
        target.metadata as Record<string, unknown> | null,
      );
    }

    await syncClubSquadCache(tx, [offer.from_club_id, offer.to_club_id]);

    // Other open offers involving one of the moved players can no longer be fulfilled.
    const moved = [offer.target_club_player_id, offer.offered_club_player_id].filter((id): id is string => Boolean(id));
    await tx
      .update(transferOffers)
      .set(buildTransferOfferClosePayload("expired"))
      .where(
        and(
          eq(transferOffers.game_id, gameId),
          eq(transferOffers.season_number, offer.season_number),
          eq(transferOffers.status, "open"),
          ne(transferOffers.id, offer.id),
          or(inArray(transferOffers.target_club_player_id, moved), inArray(transferOffers.offered_club_player_id, moved)),
        ),
      );

    await touchGameSave(tx, gameId, userId);
    await appendGameEvent(tx, {
      gameId,
      type: "TRANSFER_OFFER_RESOLVED",
      actorClerkUserId: userId,
      payload: { fromClubId: offer.from_club_id, needsRefetch: true, offerId: offer.id, status: "accepted", toClubId: offer.to_club_id },
    });
    return { ok: true };
  });
}

/** Declining (by the responder) or cancelling (by the creator) an open offer. */
export async function closeTransferOffer(
  db: Database,
  params: { gameId: string; userId: string; offerId: string; status: "declined" | "cancelled" },
): Promise<TransferResult> {
  const { gameId, userId, offerId, status } = params;

  return withGameTx(db, gameId, async (tx): Promise<TransferResult> => {
    const { ownClub } = await loadGameClubContext(tx, gameId, userId);
    const offer = await loadOffer(tx, offerId, gameId);
    if (!offer || offer.status !== "open") {
      return rejected;
    }
    const allowedClubId = status === "declined" ? getTransferOfferResponderClubId(offer) : getTransferOfferCreatorClubId(offer);
    if (allowedClubId !== ownClub.id || !(await closeOffer(tx, offer.id, status))) {
      return rejected;
    }

    await touchGameSave(tx, gameId, userId);
    await appendGameEvent(tx, {
      gameId,
      type: "TRANSFER_OFFER_RESOLVED",
      actorClerkUserId: userId,
      payload: { fromClubId: offer.from_club_id, needsRefetch: false, offerId: offer.id, status, toClubId: offer.to_club_id },
    });
    return { ok: true };
  });
}

// ---------------------------------------------------------------------------
// Poach requests
// ---------------------------------------------------------------------------

export async function createPoachRequest(
  db: Database,
  params: { gameId: string; userId: string; targetClubPlayerId: string; cashAmount: number },
): Promise<TransferResult> {
  const { gameId, userId, targetClubPlayerId, cashAmount } = params;

  return withGameTx(db, gameId, async (tx): Promise<TransferResult> => {
    const { game, clubs: gameClubs, ownClub } = await loadGameClubContext(tx, gameId, userId);
    const [target] = await tx
      .select({
        id: clubPlayers.id,
        club_id: clubPlayers.club_id,
        player_id: clubPlayers.player_id,
        current_stars: clubPlayers.current_stars,
        unavailable_until_season: clubPlayers.unavailable_until_season,
        player: pick(players, DRAFT_PLAYER_COLUMNS),
      })
      .from(clubPlayers)
      .innerJoin(players, eq(players.id, clubPlayers.player_id))
      .where(eq(clubPlayers.id, targetClubPlayerId));
    const targetClub = target ? gameClubs.find((club) => club.id === target.club_id) : undefined;
    if (!target || !targetClub || target.club_id === ownClub.id) {
      return { ok: false, error: "invalid_target" };
    }
    if (await hasPendingContract(tx, game.settings, [target.id])) {
      return { ok: false, error: "contract_pending" };
    }

    const seasonNumber = Number(game.settings?.seasonNumber ?? 1);
    const activeStatuses = ["open", "accepted", "declined"];
    const [buyerSquadSize, pairRequests, lastSeasonRequests, openTargetRequests] = await Promise.all([
      getClubSquadCount(tx, ownClub.id),
      tx
        .select({ id: poachRequests.id })
        .from(poachRequests)
        .where(
          and(
            eq(poachRequests.game_id, gameId),
            eq(poachRequests.season_number, seasonNumber),
            eq(poachRequests.from_club_id, ownClub.id),
            eq(poachRequests.to_club_id, target.club_id),
            inArray(poachRequests.status, activeStatuses),
          ),
        )
        .limit(1),
      tx
        .select({ id: poachRequests.id })
        .from(poachRequests)
        .where(
          and(
            eq(poachRequests.game_id, gameId),
            eq(poachRequests.season_number, seasonNumber - 1),
            eq(poachRequests.target_club_player_id, target.id),
            inArray(poachRequests.status, activeStatuses),
          ),
        )
        .limit(1),
      tx
        .select({ id: poachRequests.id })
        .from(poachRequests)
        .where(
          and(eq(poachRequests.from_club_id, ownClub.id), eq(poachRequests.target_club_player_id, target.id), eq(poachRequests.status, "open")),
        )
        .limit(1),
    ]);

    const createCheck = canCreatePoachRequest({
      buyerAttractivenessStars: resolvePoachAttractivenessStars(ownClub, seasonNumber),
      buyerClubId: ownClub.id,
      buyerMoney: Number(ownClub.money),
      buyerSquadSize,
      cashAmount,
      currentSeason: seasonNumber,
      hasOpenRequestForPair: pairRequests.length > 0,
      hasPoachRequestLastSeason: lastSeasonRequests.length > 0,
      isOffseason: isOffseasonPhase(game.phase),
      minimumMarketValue: resolvePoachMinimumBid(target),
      playerStars: Number(target.current_stars),
      sellerAttractivenessStars: resolvePoachAttractivenessStars(targetClub, seasonNumber),
      sellerClubId: target.club_id,
      targetClubId: target.club_id,
      transfersBlocked: await eitherClubTransferBlocked(tx, [ownClub.id, target.club_id], game.phase),
      unavailableUntilSeason: target.unavailable_until_season,
    });
    if (!createCheck.ok) {
      return { ok: false, error: createCheck.reason };
    }
    if (openTargetRequests.length > 0) {
      return { ok: false, error: "pair_request_exists" };
    }

    await tx.insert(poachRequests).values({
      cash_amount: createCheck.cashAmount,
      from_club_id: ownClub.id,
      game_id: gameId,
      season_number: seasonNumber,
      target_club_player_id: target.id,
      target_player_id: target.player_id,
      to_club_id: target.club_id,
    });
    await touchGameSave(tx, gameId, userId);
    return { ok: true };
  });
}

async function loadPoachRequest(db: Queryable, requestId: string, gameId: string) {
  const [request] = await db
    .select(
      pick(poachRequests, [
        "id", "game_id", "season_number", "from_club_id", "to_club_id", "target_club_player_id", "target_player_id",
        "cash_amount", "status",
      ]),
    )
    .from(poachRequests)
    .where(and(eq(poachRequests.id, requestId), eq(poachRequests.game_id, gameId)));
  return request;
}

export async function acceptPoachRequest(
  db: Database,
  params: { gameId: string; userId: string; requestId: string },
): Promise<TransferResult> {
  const { gameId, userId, requestId } = params;

  return withGameTx(db, gameId, async (tx): Promise<TransferResult> => {
    const { game, ownClub } = await loadGameClubContext(tx, gameId, userId);
    const request = await loadPoachRequest(tx, requestId, gameId);
    if (!request || request.status !== "open" || request.to_club_id !== ownClub.id) {
      return rejected;
    }
    if (await hasPendingContract(tx, game.settings, [request.target_club_player_id])) {
      return rejected;
    }

    const [target, buyerRows, buyerSquadSize] = await Promise.all([
      loadOwnedPlayer(tx, request.target_club_player_id),
      tx.select({ money: clubs.money }).from(clubs).where(eq(clubs.id, request.from_club_id)),
      getClubSquadCount(tx, request.from_club_id),
    ]);
    const buyer = buyerRows[0];
    if (!target || target.club_id !== request.to_club_id || !buyer) {
      return rejected;
    }

    const cash = Number(request.cash_amount);
    const acceptCheck = canAcceptPoachRequest({
      buyerMoney: Number(buyer.money),
      buyerSquadSize,
      cashAmount: cash,
      isOffseason: isOffseasonPhase(game.phase),
      sellerClubId: request.to_club_id,
      status: request.status,
      targetClubId: target.club_id,
      transfersBlocked: await eitherClubTransferBlocked(tx, [request.from_club_id, request.to_club_id], game.phase),
    });
    if (!acceptCheck.ok) {
      return rejected;
    }

    await movePlayer(tx, {
      clubPlayerId: request.target_club_player_id,
      fromClubId: request.to_club_id,
      toClubId: request.from_club_id,
      currentStars: target.current_stars,
      purchasePrice: cash,
      clearUnavailable: true,
    });
    await tx
      .update(poachRequests)
      .set({ resolved_at: new Date().toISOString(), status: "accepted" })
      .where(eq(poachRequests.id, request.id));

    const metadata = (role: "buyer" | "seller") => ({
      poach_request_id: request.id,
      role,
      season_number: request.season_number,
      target_club_player_id: request.target_club_player_id,
      target_player_id: request.target_player_id,
      to_club_id: request.to_club_id,
    });
    await adjustClubMoney(tx, { gameId, clubId: request.from_club_id, delta: -cash, reason: "manager_transfer", metadata: metadata("buyer") });
    await adjustClubMoney(tx, { gameId, clubId: request.to_club_id, delta: cash, reason: "manager_transfer", metadata: metadata("seller") });

    await syncClubSquadCache(tx, [request.from_club_id, request.to_club_id]);
    await touchGameSave(tx, gameId, userId);
    return { ok: true };
  });
}

/** Declining (by the club asked) benches the player for a season; cancelling is done by the requesting club. */
export async function closePoachRequest(
  db: Database,
  params: { gameId: string; userId: string; requestId: string; status: "declined" | "cancelled" },
): Promise<TransferResult> {
  const { gameId, userId, requestId, status } = params;

  return withGameTx(db, gameId, async (tx): Promise<TransferResult> => {
    const { game, ownClub } = await loadGameClubContext(tx, gameId, userId);
    const request = await loadPoachRequest(tx, requestId, gameId);
    if (!request || request.status !== "open") {
      return rejected;
    }
    const allowedClubId = status === "declined" ? request.to_club_id : request.from_club_id;
    if (allowedClubId !== ownClub.id) {
      return rejected;
    }

    if (status === "declined") {
      await tx
        .update(clubPlayers)
        .set({
          current_zone: "bench",
          lineup_slot: null,
          unavailable_until_season: getPoachUnavailableSeason(Number(game.settings?.seasonNumber ?? 1)),
        })
        .where(and(eq(clubPlayers.id, request.target_club_player_id), eq(clubPlayers.club_id, request.to_club_id)));
    }
    await tx.update(poachRequests).set({ resolved_at: new Date().toISOString(), status }).where(eq(poachRequests.id, request.id));
    await touchGameSave(tx, gameId, userId);
    return { ok: true };
  });
}
