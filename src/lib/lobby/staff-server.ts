import { and, eq, notInArray, sql } from "drizzle-orm";
import type { Database, Queryable } from "@/db/client";
import { withGameTx } from "@/db/game-tx";
import { clubPlayers, clubs, clubStaff, games, investments, players, staffCards, staffOffers } from "@/db/schema";
import { normalizePlayerArchetype } from "./archetypes";
import { getMedicalHealsRemaining, hasAutoMedicalCenter } from "./endgame-facilities";
import { touchGameSave } from "./game-context";
import { canRecruitStaff } from "./investments";
import { consumePendingEffects, getActivePendingEffects } from "./pending-effects-server";
import { isInvestmentPhase } from "./phases";
import { isOffseasonPhase } from "./scouting";
import { loadClubStaffEffects } from "./staff-effects";
import { getStaffHealsPerMatchday, getStaffHealsRemaining, getStaffHealWindow } from "./staff-heals";
import { isNlzOriginPlayer } from "./youth-generator";
import type { LobbyPhase } from "./types";

/**
 * Staff (recruit, choose, dismiss) and the medical actions. Each runs locked
 * on the game. `false` means "not allowed right now": the page just reloads.
 */

async function requireOwnClub(tx: Queryable, gameId: string, clubId: string, userId: string) {
  const [club] = await tx
    .select({
      clerk_user_id: clubs.clerk_user_id,
      money: clubs.money,
      medical_center_level: clubs.medical_center_level,
      medical_heals_used_season: clubs.medical_heals_used_season,
      staff_heals_window: clubs.staff_heals_window,
      staff_heals_used: clubs.staff_heals_used,
      youth_academy_level: clubs.youth_academy_level,
      nlz_archetype_respecs_used_season: clubs.nlz_archetype_respecs_used_season,
    })
    .from(clubs)
    .where(and(eq(clubs.id, clubId), eq(clubs.game_id, gameId)));
  if (!club || club.clerk_user_id !== userId) {
    throw new Error("Unauthorized");
  }
  return club;
}

async function loadGame(tx: Queryable, gameId: string) {
  const [game] = await tx.select({ phase: games.phase, settings: games.settings }).from(games).where(eq(games.id, gameId));
  return {
    phase: game.phase as LobbyPhase,
    seasonNumber: Number((game.settings as { seasonNumber?: number } | null)?.seasonNumber ?? 1),
  };
}

/** Opens a staff offer with up to two cards nobody in this game has hired yet. */
export async function openStaffOffer(
  db: Database,
  params: { gameId: string; userId: string; clubId: string; random?: () => number },
): Promise<boolean> {
  const { gameId, userId, clubId, random = Math.random } = params;

  return withGameTx(db, gameId, async (tx) => {
    await requireOwnClub(tx, gameId, clubId, userId);
    const { phase, seasonNumber } = await loadGame(tx, gameId);
    if (!isInvestmentPhase(phase)) {
      return false;
    }

    const [investmentRows, staffRows, openOffers, staffEffects, pendingEffects] = await Promise.all([
      tx.select({ action: investments.action }).from(investments).where(and(eq(investments.club_id, clubId), eq(investments.season_number, seasonNumber))),
      tx.select({ id: clubStaff.id }).from(clubStaff).where(eq(clubStaff.club_id, clubId)),
      tx
        .select({ id: staffOffers.id })
        .from(staffOffers)
        .where(and(eq(staffOffers.club_id, clubId), eq(staffOffers.season_number, seasonNumber), eq(staffOffers.status, "open")))
        .limit(1),
      loadClubStaffEffects(tx, clubId),
      getActivePendingEffects(tx, clubId, "current_offseason"),
    ]);

    const check = canRecruitStaff({
      actionsThisSeason: investmentRows.map((row) => row.action),
      currentStaffCount: staffRows.length,
      hasOpenOffer: openOffers.length > 0,
      extraActionBonus: staffEffects
        .filter((effect) => effect.type === "investment_action_bonus")
        .reduce((sum, effect) => sum + Number(effect.extra ?? 0), 0),
    });
    if (!check.ok) {
      return false;
    }

    const hiredInGame = tx
      .select({ id: clubStaff.staff_card_id })
      .from(clubStaff)
      .innerJoin(clubs, eq(clubs.id, clubStaff.club_id))
      .where(eq(clubs.game_id, gameId));
    const pool = await tx
      .select({ id: staffCards.id })
      .from(staffCards)
      .where(and(eq(staffCards.visibility, "room"), notInArray(staffCards.id, hiredInGame)))
      .orderBy(staffCards.id);
    if (pool.length === 0) {
      return false;
    }

    // Fisher-Yates: pick two different cards.
    const ids = pool.map((card) => card.id);
    for (let i = ids.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }

    await tx.insert(staffOffers).values({
      game_id: gameId,
      club_id: clubId,
      season_number: seasonNumber,
      offered_card_ids: ids.slice(0, 2),
      status: "open",
    });

    // A free staff offer (sponsor reward) uses no investment slot.
    const freeOffer = pendingEffects.find((effect) => effect.effect_type === "free_staff_offer");
    if (freeOffer) {
      await consumePendingEffects(tx, [freeOffer.id]);
    } else {
      await tx.insert(investments).values({ action: "staff", club_id: clubId, cost: 0, game_id: gameId, season_number: seasonNumber });
    }

    await touchGameSave(tx, gameId, userId);
    return true;
  });
}

/** Hires one of the offered cards, or declines the offer when no card is chosen. */
export async function resolveStaffOffer(
  db: Database,
  params: { gameId: string; userId: string; clubId: string; offerId: string; chosenCardId: string | null },
): Promise<boolean> {
  const { gameId, userId, clubId, offerId, chosenCardId } = params;

  return withGameTx(db, gameId, async (tx) => {
    const club = await requireOwnClub(tx, gameId, clubId, userId);
    const [offer] = await tx
      .select({ id: staffOffers.id, offered_card_ids: staffOffers.offered_card_ids })
      .from(staffOffers)
      .where(and(eq(staffOffers.id, offerId), eq(staffOffers.club_id, clubId), eq(staffOffers.status, "open")));
    if (!offer) {
      return false;
    }

    if (chosenCardId) {
      if (!offer.offered_card_ids.includes(chosenCardId)) {
        return false;
      }
      const [card] = await tx.select({ price: staffCards.price }).from(staffCards).where(eq(staffCards.id, chosenCardId));
      if (!card) {
        return false;
      }

      const freeSigning = (await getActivePendingEffects(tx, clubId, "current_offseason")).find(
        (effect) => effect.effect_type === "free_staff_signing",
      );
      const price = freeSigning ? 0 : Number(card.price);
      if (Number(club.money) < price) {
        return false;
      }

      await tx.insert(clubStaff).values({ club_id: clubId, staff_card_id: chosenCardId });
      if (price > 0) {
        await tx.update(clubs).set({ money: sql`${clubs.money} - ${price}` }).where(eq(clubs.id, clubId));
      }
      if (freeSigning) {
        await consumePendingEffects(tx, [freeSigning.id]);
      }
    }

    await tx
      .update(staffOffers)
      .set({ status: chosenCardId ? "resolved" : "declined", chosen_card_id: chosenCardId, resolved_at: new Date().toISOString() })
      .where(eq(staffOffers.id, offerId));
    await touchGameSave(tx, gameId, userId);
    return true;
  });
}

export async function dismissStaff(db: Database, params: { gameId: string; userId: string; clubId: string; clubStaffId: string }) {
  const { gameId, userId, clubId, clubStaffId } = params;
  await withGameTx(db, gameId, async (tx) => {
    await requireOwnClub(tx, gameId, clubId, userId);
    await tx.delete(clubStaff).where(and(eq(clubStaff.id, clubStaffId), eq(clubStaff.club_id, clubId)));
    await touchGameSave(tx, gameId, userId);
  });
}

async function healOwnPlayer(tx: Queryable, clubId: string, clubPlayerId: string) {
  const healed = await tx
    .update(clubPlayers)
    .set({ injured: false, injured_until_matchday: null })
    .where(and(eq(clubPlayers.id, clubPlayerId), eq(clubPlayers.club_id, clubId), eq(clubPlayers.injured, true)))
    .returning({ id: clubPlayers.id });
  return healed.length > 0;
}

/** Heal by the staff card "Mira" (effect injury_heal_manual), limited per matchday. */
export async function healInjuredPlayerByStaff(
  db: Database,
  params: { gameId: string; userId: string; clubId: string; clubPlayerId: string },
): Promise<boolean> {
  const { gameId, userId, clubId, clubPlayerId } = params;
  return withGameTx(db, gameId, async (tx) => {
    const club = await requireOwnClub(tx, gameId, clubId, userId);
    const perMatchday = getStaffHealsPerMatchday(await loadClubStaffEffects(tx, clubId));
    const game = await loadGame(tx, gameId);
    const seasonNumber = game?.seasonNumber ?? 1;
    const window = await getStaffHealWindow(tx, gameId, seasonNumber);
    if (getStaffHealsRemaining(perMatchday, club.staff_heals_window, club.staff_heals_used, window) <= 0) {
      return false;
    }
    if (!(await healOwnPlayer(tx, clubId, clubPlayerId))) {
      return false;
    }
    const usedBefore = club.staff_heals_window === window ? (club.staff_heals_used ?? 0) : 0;
    await tx.update(clubs).set({ staff_heals_window: window, staff_heals_used: usedBefore + 1 }).where(eq(clubs.id, clubId));
    return true;
  });
}

/** Heal by the medical center; uses one of the season's heals. */
export async function healInjuredPlayerByMedicalCenter(
  db: Database,
  params: { gameId: string; userId: string; clubId: string; clubPlayerId: string },
): Promise<boolean> {
  const { gameId, userId, clubId, clubPlayerId } = params;
  return withGameTx(db, gameId, async (tx) => {
    const club = await requireOwnClub(tx, gameId, clubId, userId);
    const level = club.medical_center_level ?? 0;
    const used = club.medical_heals_used_season ?? 0;
    if (level <= 0 || hasAutoMedicalCenter(level) || getMedicalHealsRemaining(level, used) <= 0) {
      return false;
    }
    if (!(await healOwnPlayer(tx, clubId, clubPlayerId))) {
      return false;
    }
    await tx.update(clubs).set({ medical_heals_used_season: used + 1 }).where(eq(clubs.id, clubId));
    return true;
  });
}

/** Youth academy level 2+: change the archetype of one academy player per season. */
export async function respecPlayerArchetype(
  db: Database,
  params: { gameId: string; userId: string; clubId: string; clubPlayerId: string; archetype: string },
): Promise<boolean> {
  const { gameId, userId, clubId, clubPlayerId, archetype } = params;
  return withGameTx(db, gameId, async (tx) => {
    const club = await requireOwnClub(tx, gameId, clubId, userId);
    const { phase } = await loadGame(tx, gameId);
    const respecsUsed = club.nlz_archetype_respecs_used_season ?? 0;
    if (!isOffseasonPhase(phase) || (club.youth_academy_level ?? 0) < 2 || respecsUsed >= 1) {
      return false;
    }

    const [owned] = await tx
      .select({ player_id: players.id, position: players.position, metadata: players.metadata })
      .from(clubPlayers)
      .innerJoin(players, eq(players.id, clubPlayers.player_id))
      .where(and(eq(clubPlayers.id, clubPlayerId), eq(clubPlayers.club_id, clubId)));
    const normalized = normalizePlayerArchetype(archetype);
    if (!owned || !isNlzOriginPlayer(owned.metadata as Record<string, unknown> | null) || !normalized) {
      return false;
    }

    const playerUpdate =
      owned.position === "ATT" || owned.position === "MID" ? { attacker_archetype: normalized } : { defender_archetype: normalized };
    await tx.update(players).set(playerUpdate).where(eq(players.id, owned.player_id));
    await tx.update(clubs).set({ nlz_archetype_respecs_used_season: respecsUsed + 1 }).where(eq(clubs.id, clubId));
    return true;
  });
}
