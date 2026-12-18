import { and, asc, count, eq, inArray, ne } from "drizzle-orm";
import type { Database, Queryable } from "@/db/client";
import { adjustClubMoney, appendGameEvent, withGameTx } from "@/db/game-tx";
import { embedOne, pick } from "@/db/query-helpers";
import { clubPendingEffects, clubPlayers, clubs, investments, players, scoutingDraws } from "@/db/schema";
import { getScoutingCapacity } from "@/lib/game/rules";
import { DRAFT_PLAYER_COLUMNS } from "./draft";
import { touchGameSave, loadGameClubContext } from "./game-context";
import { isOffseasonPendingEffectWindow, isOffseasonPendingScopeActive } from "./offseason-pending-effects";
import { consumePendingEffects, getActivePendingEffects, transitionPendingEffectsToOffseason } from "./pending-effects-server";
import { computePlayerMarketValues, resolvePlayerMarketMax, syncOwnedPlayerRowMarketValues } from "./player-market";
import { isMarketPoolPlayer } from "./player-pool";
import {
  canBuyScoutedPlayer,
  canDrawScoutingPlayer,
  canResolveScoutedPlayer,
  computeOffseasonScoutingBaseCapacity,
  getEffectiveScoutingDrawCapacity,
  getFreeScoutingDrawCount,
  getScoutingPurchasePrice,
  isOffseasonTransfersBlocked,
  isScoutingPileKey,
  sumStaffScoutingBonus,
} from "./scouting";
import { isSponsoringEnabled } from "./sponsoring";
import { onSponsorNewSigning } from "./sponsoring-server";
import { syncClubSquadCache } from "./squad-cache";
import { loadClubStaffEffects } from "./staff-effects";
import type { DraftPlayerRow, LobbyClub, LobbyPhase, ScoutingDrawSnapshot } from "./types";

// ---------------------------------------------------------------------------
// Shared queries (also used by transfers and game changers)
// ---------------------------------------------------------------------------

export async function getScoutingDraws(db: Queryable, gameId: string, seasonNumber: number): Promise<ScoutingDrawSnapshot[]> {
  const rows = await db
    .select(
      pick(scoutingDraws, [
        "id", "game_id", "club_id", "season_number", "pile_key", "draw_index", "player_id", "status", "created_at", "resolved_at",
      ]),
    )
    .from(scoutingDraws)
    .where(and(eq(scoutingDraws.game_id, gameId), eq(scoutingDraws.season_number, seasonNumber)))
    .orderBy(asc(scoutingDraws.draw_index), asc(scoutingDraws.id));
  const withPlayers = await embedOne(db, rows, { fk: "player_id", as: "player", table: players, columns: DRAFT_PLAYER_COLUMNS });
  return withPlayers as unknown as ScoutingDrawSnapshot[];
}

export async function getClubSquadCount(db: Queryable, clubId: string): Promise<number> {
  const [row] = await db.select({ value: count() }).from(clubPlayers).where(eq(clubPlayers.club_id, clubId));
  return Number(row?.value ?? 0);
}

const gameClubIds = (db: Queryable, gameId: string) => db.select({ id: clubs.id }).from(clubs).where(eq(clubs.game_id, gameId));

export async function assertPlayerNotOwnedInGame(db: Queryable, gameId: string, playerId: string) {
  const [owned] = await db
    .select({ id: clubPlayers.id })
    .from(clubPlayers)
    .where(and(inArray(clubPlayers.club_id, gameClubIds(db, gameId)), eq(clubPlayers.player_id, playerId)))
    .limit(1);
  if (owned) {
    throw new Error("Dieser Spieler ist in diesem Spielstand bereits vergeben.");
  }
}

/** A random market player nobody in this game owns and nobody has open on the scouting table. */
export async function pickAvailableScoutingPlayer(params: {
  db: Queryable;
  gameId: string;
  draws: ScoutingDrawSnapshot[];
  random?: () => number;
}): Promise<DraftPlayerRow | null> {
  const { db, gameId, draws, random = Math.random } = params;
  const openPlayerIds = new Set(draws.filter((draw) => draw.status === "drawn").map((draw) => draw.player_id));
  const [ownedRows, candidates] = await Promise.all([
    db.select({ player_id: clubPlayers.player_id }).from(clubPlayers).where(inArray(clubPlayers.club_id, gameClubIds(db, gameId))),
    db
      .select(pick(players, DRAFT_PLAYER_COLUMNS))
      .from(players)
      .where(and(inArray(players.visibility, ["public", "room"]), ne(players.region, "academy")))
      .orderBy(asc(players.id)),
  ]);
  const ownedPlayerIds = new Set(ownedRows.map((row) => row.player_id));
  const available = (candidates as unknown as DraftPlayerRow[]).filter(
    (player) => isMarketPoolPlayer(player) && !openPlayerIds.has(player.id) && !ownedPlayerIds.has(player.id),
  );
  if (available.length === 0) {
    return null;
  }
  return available[Math.floor(random() * available.length)];
}

/** After a Game Changer scouting upgrade, raise the frozen off-season draw cap if needed. */
export async function refreshOffseasonScoutingSnapshot(db: Queryable, clubId: string, scoutingLevel: number) {
  const [club] = await db
    .select({ offseason_scouting_capacity: clubs.offseason_scouting_capacity })
    .from(clubs)
    .where(eq(clubs.id, clubId));
  if (club?.offseason_scouting_capacity == null) {
    return;
  }
  const live = getScoutingCapacity(scoutingLevel).players + sumStaffScoutingBonus(await loadClubStaffEffects(db, clubId));
  if (live > club.offseason_scouting_capacity) {
    await db.update(clubs).set({ offseason_scouting_capacity: live }).where(eq(clubs.id, clubId));
  }
}

/**
 * Base scouting draws for this off-season (facility snapshot at phase start).
 * If no snapshot exists yet but the club already drew cards, grandfather the
 * count so mid-off-season upgrades do not block buy/pass.
 */
async function resolveScoutingBaseCapacity(db: Queryable, club: LobbyClub, drawnCount: number, seasonNumber: number) {
  const [staffEffects, [scoutingInvestment]] = await Promise.all([
    loadClubStaffEffects(db, club.id),
    db
      .select({ id: investments.id })
      .from(investments)
      .where(and(eq(investments.club_id, club.id), eq(investments.season_number, seasonNumber), eq(investments.action, "scouting")))
      .limit(1),
  ]);

  const hadScoutingInvestment = Boolean(scoutingInvestment);
  const baseCapacity = computeOffseasonScoutingBaseCapacity({
    scoutingLevel: club.scouting_level ?? 1,
    snapshotCapacity: club.offseason_scouting_capacity,
    staffBonus: sumStaffScoutingBonus(staffEffects),
    drawnCount,
    hadScoutingInvestmentThisSeason: hadScoutingInvestment,
  });

  if (club.offseason_scouting_capacity != null && baseCapacity > club.offseason_scouting_capacity && !hadScoutingInvestment) {
    await db.update(clubs).set({ offseason_scouting_capacity: baseCapacity }).where(eq(clubs.id, club.id));
  } else if (club.offseason_scouting_capacity == null && drawnCount > 0 && baseCapacity > drawnCount) {
    await db.update(clubs).set({ offseason_scouting_capacity: drawnCount }).where(eq(clubs.id, club.id));
    return drawnCount;
  }

  return baseCapacity;
}

// ---------------------------------------------------------------------------
// Player actions (each runs locked on the game)
// ---------------------------------------------------------------------------

/** `ok: false` without an error code: not allowed right now, just reload the page. */
export type ScoutingResult = { ok: true } | { ok: false; error?: string };

const isScoutingPhase = (phase: LobbyPhase) => phase === "off_season" || phase === "offseason_scouting";

async function loadScoutingContext(tx: Queryable, gameId: string, userId: string) {
  const context = await loadGameClubContext(tx, gameId, userId);
  if (isScoutingPhase(context.game.phase) && isOffseasonPendingEffectWindow(context.game.phase)) {
    await transitionPendingEffectsToOffseason(tx, gameId);
  }
  return { ...context, seasonNumber: Number(context.game.settings?.seasonNumber ?? 1) };
}

export async function drawScoutingPlayer(
  db: Database,
  params: { gameId: string; userId: string; clubId: string; pileKey: string; random?: () => number },
): Promise<ScoutingResult> {
  const { gameId, userId, clubId, pileKey } = params;
  if (!isScoutingPileKey(pileKey)) {
    return { ok: false };
  }

  return withGameTx(db, gameId, async (tx): Promise<ScoutingResult> => {
    const { game, ownClub, seasonNumber } = await loadScoutingContext(tx, gameId, userId);
    if (!isScoutingPhase(game.phase) || ownClub.id !== clubId) {
      return { ok: false };
    }

    const pendingEffects = (await getActivePendingEffects(tx, ownClub.id)).filter((effect) =>
      isOffseasonPendingScopeActive(effect.scope, game.phase),
    );
    const scoutingBlocked = pendingEffects.some(
      (effect) =>
        effect.effect_type === "offseason_lock" && ((effect.payload as { blocks?: string[] }).blocks ?? []).includes("scouting"),
    );

    const draws = await getScoutingDraws(tx, gameId, seasonNumber);
    const ownDrawCount = draws.filter((draw) => draw.club_id === ownClub.id).length;
    const baseCapacity = await resolveScoutingBaseCapacity(tx, ownClub, ownDrawCount, seasonNumber);
    const freeDrawCount = getFreeScoutingDrawCount(pendingEffects, game.phase);
    const drawCheck = canDrawScoutingPlayer({
      drawnCount: ownDrawCount,
      ownClubId: ownClub.id,
      scoutingCapacity: getEffectiveScoutingDrawCapacity(baseCapacity, pendingEffects, game.phase),
    });

    if ((scoutingBlocked && ownDrawCount >= baseCapacity && freeDrawCount === 0) || !drawCheck.ok) {
      return { ok: false };
    }

    // A draw beyond the base capacity uses up one free draw.
    const freeDrawEffect = pendingEffects.find(
      (effect) => effect.effect_type === "free_scouting_draw" && Number((effect.payload as { count?: number }).count ?? 0) > 0,
    );
    if (freeDrawEffect && ownDrawCount >= baseCapacity) {
      const remaining = freeDrawCount - 1;
      if (remaining <= 0) {
        await consumePendingEffects(tx, [freeDrawEffect.id]);
      } else {
        await tx
          .update(clubPendingEffects)
          .set({ payload: { ...freeDrawEffect.payload, count: remaining } })
          .where(eq(clubPendingEffects.id, freeDrawEffect.id));
      }
    }

    const selectedPlayer = await pickAvailableScoutingPlayer({ db: tx, gameId, draws, random: params.random });
    if (!selectedPlayer) {
      throw new Error("Kein verfuegbarer Spieler fuer Scouting gefunden.");
    }

    const [insertedDraw] = await tx
      .insert(scoutingDraws)
      .values({
        club_id: ownClub.id,
        draw_index: ownDrawCount,
        game_id: gameId,
        pile_key: pileKey,
        player_id: selectedPlayer.id,
        season_number: seasonNumber,
        status: "drawn",
      })
      .returning({ id: scoutingDraws.id, created_at: scoutingDraws.created_at });

    await touchGameSave(tx, gameId, userId);
    await appendGameEvent(tx, {
      gameId,
      type: "SCOUTING_CARD_DRAWN",
      actorClerkUserId: userId,
      payload: {
        clubId: ownClub.id,
        createdAt: insertedDraw.created_at,
        drawId: insertedDraw.id,
        drawIndex: ownDrawCount,
        pileKey,
        player: selectedPlayer,
        playerId: selectedPlayer.id,
        seasonNumber,
      },
    });
    return { ok: true };
  });
}

export async function buyScoutedPlayer(
  db: Database,
  params: { gameId: string; userId: string; drawId: string },
): Promise<ScoutingResult> {
  const { gameId, userId, drawId } = params;

  return withGameTx(db, gameId, async (tx): Promise<ScoutingResult> => {
    const { game, ownClub, seasonNumber } = await loadScoutingContext(tx, gameId, userId);
    if (!isScoutingPhase(game.phase)) {
      return { ok: false };
    }

    const [draws, squadCount, staffEffects, pendingEffects] = await Promise.all([
      getScoutingDraws(tx, gameId, seasonNumber),
      getClubSquadCount(tx, ownClub.id),
      loadClubStaffEffects(tx, ownClub.id),
      getActivePendingEffects(tx, ownClub.id),
    ]);
    const draw = draws.find((item) => item.id === drawId);
    if (!draw || draw.club_id !== ownClub.id || draw.status !== "drawn") {
      return { ok: false, error: "invalid_draw" };
    }

    const ownDrawCount = draws.filter((item) => item.club_id === ownClub.id).length;
    const drawBaseStars = Number(draw.player.base_stars ?? 1);
    const baseScoutingPrice = computePlayerMarketValues({
      potentialCeiling: resolvePlayerMarketMax({
        baseStars: drawBaseStars,
        currentStars: drawBaseStars,
        potentialStars: draw.player.potential_stars,
        skillMax: draw.player.skill_max,
      }),
      stars: drawBaseStars,
    }).scoutingPrice;
    const activeOffseasonEffects = pendingEffects.filter((effect) => isOffseasonPendingScopeActive(effect.scope, game.phase));
    const baseCapacity = await resolveScoutingBaseCapacity(tx, ownClub, ownDrawCount, seasonNumber);

    const transfersBlocked = isOffseasonTransfersBlocked(pendingEffects, game.phase);
    if (transfersBlocked) {
      return { ok: false, error: "transfers_blocked" };
    }

    const price = getScoutingPurchasePrice(baseScoutingPrice, pendingEffects);
    const buyCheck = canBuyScoutedPlayer({
      drawnCount: ownDrawCount,
      money: Number(ownClub.money),
      ownClubId: ownClub.id,
      playerPrice: price,
      scoutingCapacity: getEffectiveScoutingDrawCapacity(baseCapacity, activeOffseasonEffects, game.phase),
      squadSize: squadCount,
      transfersBlocked,
    });
    if (!buyCheck.ok) {
      return { ok: false, error: buyCheck.reason };
    }

    const newSigningBonus = staffEffects
      .filter((effect) => effect.type === "new_signing_star_bonus")
      .reduce((sum, effect) => sum + Number(effect.stars ?? 0), 0);
    const newSigningStars = Math.min(Number(draw.player.skill_max ?? draw.player.base_stars), draw.player.base_stars + newSigningBonus);

    await assertPlayerNotOwnedInGame(tx, gameId, draw.player_id);
    await tx.insert(clubPlayers).values({
      club_id: ownClub.id,
      current_stars: newSigningStars,
      current_zone: "bench",
      player_id: draw.player_id,
      purchase_price: price,
      stars_at_acquisition: newSigningStars,
    });
    const squadStats = await syncClubSquadCache(tx, ownClub.id);
    await syncOwnedPlayerRowMarketValues(tx, draw.player_id, { current_stars: newSigningStars, player: draw.player });

    await adjustClubMoney(tx, {
      gameId,
      clubId: ownClub.id,
      delta: -price,
      reason: "scouting_purchase",
      metadata: { draw_id: draw.id, player_id: draw.player_id, season_number: seasonNumber },
    });

    const resolvedAt = new Date().toISOString();
    await tx
      .update(scoutingDraws)
      .set({ resolved_at: resolvedAt, status: "bought" })
      .where(and(eq(scoutingDraws.id, draw.id), eq(scoutingDraws.status, "drawn")));

    if (isSponsoringEnabled(game.settings)) {
      await onSponsorNewSigning(tx, ownClub.id, seasonNumber, price);
    }

    // One-shot transfer effects are used up by a successful buy.
    const freeBuyEffect = pendingEffects.find(
      (effect) =>
        effect.effect_type === "free_scouting_buy_next" &&
        effect.scope === "next_transfer" &&
        Number((effect.payload as { count?: number }).count ?? 0) > 0,
    );
    const transferDeltaEffect = pendingEffects.find(
      (effect) => effect.effect_type === "next_transfer_price_delta" && effect.scope === "next_transfer",
    );
    const toConsume = [freeBuyEffect?.id, transferDeltaEffect?.id].filter((id): id is string => Boolean(id));
    await consumePendingEffects(tx, toConsume);

    await touchGameSave(tx, gameId, userId);
    await appendGameEvent(tx, {
      gameId,
      type: "SCOUTING_CARD_BOUGHT",
      actorClerkUserId: userId,
      payload: {
        clubId: ownClub.id,
        drawId: draw.id,
        playerId: draw.player_id,
        price,
        resolvedAt,
        seasonNumber,
        squadStars: squadStats.get(ownClub.id)?.squad_stars,
      },
    });
    return { ok: true };
  });
}

export async function passScoutedPlayer(
  db: Database,
  params: { gameId: string; userId: string; drawId: string },
): Promise<ScoutingResult> {
  const { gameId, userId, drawId } = params;

  return withGameTx(db, gameId, async (tx): Promise<ScoutingResult> => {
    const { game, ownClub, seasonNumber } = await loadScoutingContext(tx, gameId, userId);
    if (!isScoutingPhase(game.phase)) {
      return { ok: false };
    }

    const draws = await getScoutingDraws(tx, gameId, seasonNumber);
    const draw = draws.find((item) => item.id === drawId);
    const ownDrawCount = draws.filter((item) => item.club_id === ownClub.id).length;
    const pendingEffects = (await getActivePendingEffects(tx, ownClub.id)).filter((effect) =>
      isOffseasonPendingScopeActive(effect.scope, game.phase),
    );
    const baseCapacity = await resolveScoutingBaseCapacity(tx, ownClub, ownDrawCount, seasonNumber);
    const resolveCheck = canResolveScoutedPlayer({
      drawnCount: ownDrawCount,
      ownClubId: ownClub.id,
      scoutingCapacity: getEffectiveScoutingDrawCapacity(baseCapacity, pendingEffects, game.phase),
    });

    if (!draw || draw.club_id !== ownClub.id || draw.status !== "drawn" || !resolveCheck.ok) {
      return { ok: false, error: resolveCheck.ok ? "invalid_draw" : resolveCheck.reason };
    }

    const resolvedAt = new Date().toISOString();
    await tx
      .update(scoutingDraws)
      .set({ resolved_at: resolvedAt, status: "passed" })
      .where(and(eq(scoutingDraws.id, draw.id), eq(scoutingDraws.status, "drawn")));

    await touchGameSave(tx, gameId, userId);
    await appendGameEvent(tx, {
      gameId,
      type: "SCOUTING_CARD_PASSED",
      actorClerkUserId: userId,
      payload: { clubId: ownClub.id, drawId: draw.id, playerId: draw.player_id, resolvedAt, seasonNumber },
    });
    return { ok: true };
  });
}

export async function passAllScoutedPlayers(db: Database, params: { gameId: string; userId: string }): Promise<ScoutingResult> {
  const { gameId, userId } = params;

  return withGameTx(db, gameId, async (tx): Promise<ScoutingResult> => {
    const { game, ownClub } = await loadGameClubContext(tx, gameId, userId);
    if (!isScoutingPhase(game.phase)) {
      return { ok: false };
    }

    const seasonNumber = Number(game.settings?.seasonNumber ?? 1);
    const openDrawIds = (await getScoutingDraws(tx, gameId, seasonNumber))
      .filter((draw) => draw.club_id === ownClub.id && draw.status === "drawn")
      .map((draw) => draw.id);
    if (openDrawIds.length === 0) {
      return { ok: false };
    }

    await tx
      .update(scoutingDraws)
      .set({ resolved_at: new Date().toISOString(), status: "passed" })
      .where(and(inArray(scoutingDraws.id, openDrawIds), eq(scoutingDraws.status, "drawn")));

    await touchGameSave(tx, gameId, userId);
    await appendGameEvent(tx, {
      gameId,
      type: "SCOUTING_STATUS_CHANGED",
      actorClerkUserId: userId,
      payload: { clubId: ownClub.id, drawIds: openDrawIds, needsRefetch: true, seasonNumber },
    });
    return { ok: true };
  });
}
