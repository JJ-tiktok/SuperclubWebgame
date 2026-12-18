import { and, asc, eq, inArray, isNull, lt } from "drizzle-orm";
import type { Queryable } from "@/db/client";
import { clubPendingEffects, clubs, games } from "@/db/schema";
import type { PartialResult } from "@/lib/game/game-changer-effects";
import { getOffseasonPromotionTargetSeason } from "@/lib/lobby/offseason-pending-effects";

/**
 * club_pending_effects: one-off effects (game changers, sponsor rewards)
 * waiting for a later moment, such as the next match or the next offseason.
 */

export type PendingEffectRow = {
  id: string;
  club_id: string;
  effect_type: string;
  payload: Record<string, unknown>;
  scope: string;
  consumed_at: string | null;
};

const gameClubIds = (db: Queryable, gameId: string) => db.select({ id: clubs.id }).from(clubs).where(eq(clubs.game_id, gameId));

export async function getActivePendingEffects(db: Queryable, clubId: string, scope?: string): Promise<PendingEffectRow[]> {
  const conditions = [eq(clubPendingEffects.club_id, clubId), isNull(clubPendingEffects.consumed_at)];
  if (scope) {
    conditions.push(eq(clubPendingEffects.scope, scope));
  }
  const rows = await db
    .select({
      id: clubPendingEffects.id,
      club_id: clubPendingEffects.club_id,
      effect_type: clubPendingEffects.effect_type,
      payload: clubPendingEffects.payload,
      scope: clubPendingEffects.scope,
      consumed_at: clubPendingEffects.consumed_at,
    })
    .from(clubPendingEffects)
    .where(and(...conditions))
    .orderBy(asc(clubPendingEffects.created_at), asc(clubPendingEffects.id));
  return rows as PendingEffectRow[];
}

export async function consumePendingEffects(db: Queryable, effectIds: string[]): Promise<void> {
  if (effectIds.length === 0) return;
  await db
    .update(clubPendingEffects)
    .set({ consumed_at: new Date().toISOString() })
    .where(inArray(clubPendingEffects.id, effectIds));
}

/**
 * Promotes next_offseason → current_offseason for all clubs of a game when entering off_season.
 * Also repairs legacy rows that still use the draw season instead of the target offseason season.
 */
export async function transitionPendingEffectsToOffseason(db: Queryable, gameId: string): Promise<void> {
  const [game] = await db.select({ settings: games.settings }).from(games).where(eq(games.id, gameId));
  if (!game) {
    throw new Error("Spiel nicht gefunden.");
  }

  const currentSeasonNumber = Number((game.settings as { seasonNumber?: number } | null)?.seasonNumber ?? 1);
  const promotionTargetSeason = getOffseasonPromotionTargetSeason(currentSeasonNumber);
  const pendingRows = await db
    .select({ id: clubPendingEffects.id, season_number: clubPendingEffects.season_number })
    .from(clubPendingEffects)
    .where(
      and(
        inArray(clubPendingEffects.club_id, gameClubIds(db, gameId)),
        eq(clubPendingEffects.scope, "next_offseason"),
        isNull(clubPendingEffects.consumed_at),
      ),
    );

  for (const row of pendingRows) {
    if (row.season_number > promotionTargetSeason) {
      continue;
    }
    await db
      .update(clubPendingEffects)
      .set({ scope: "current_offseason", season_number: Math.max(row.season_number, promotionTargetSeason) })
      .where(eq(clubPendingEffects.id, row.id));
  }

  await db
    .update(clubPendingEffects)
    .set({ season_number: currentSeasonNumber })
    .where(
      and(
        inArray(clubPendingEffects.club_id, gameClubIds(db, gameId)),
        inArray(clubPendingEffects.scope, ["current_offseason", "next_offseason"]),
        isNull(clubPendingEffects.consumed_at),
        lt(clubPendingEffects.season_number, currentSeasonNumber),
      ),
    );
}

/** Expires all current_offseason pending effects when leaving off_season. */
export async function expireCurrentOffseasonEffects(db: Queryable, gameId: string): Promise<void> {
  await db
    .update(clubPendingEffects)
    .set({ consumed_at: new Date().toISOString() })
    .where(
      and(
        inArray(clubPendingEffects.club_id, gameClubIds(db, gameId)),
        eq(clubPendingEffects.scope, "current_offseason"),
        isNull(clubPendingEffects.consumed_at),
      ),
    );
}

/**
 * Loads next_match effects for both clubs participating in a fixture and translates
 * them into zone modifiers / partial_result flags. Used at match start.
 */
export async function injectNextMatchEffects(
  db: Queryable,
  params: {
    fixtureId: string;
    homeClubId: string | null;
    awayClubId: string | null;
    currentPartial: PartialResult | null;
  },
): Promise<{ updatedPartial: PartialResult; staffDisabled: { home: boolean; away: boolean }; drawDiceBonus: { home: number; away: number }; lineupLocked: { home: boolean; away: boolean }; consumedIds: string[] }> {
  const base: PartialResult = params.currentPartial ?? { thirds: [], pending_modifiers: [] };
  const consumedIds: string[] = [];
  const newMods = [...base.pending_modifiers];
  const staffDisabled = { home: false, away: false };
  const drawDiceBonus = { home: 0, away: 0 };
  const lineupLocked = { home: false, away: false };

  for (const side of ["home", "away"] as const) {
    const clubId = side === "home" ? params.homeClubId : params.awayClubId;
    if (!clubId) continue;
    const effects = await getActivePendingEffects(db, clubId, "next_match");
    for (const eff of effects) {
      consumedIds.push(eff.id);
      switch (eff.effect_type) {
        case "next_match_zone_delta": {
          const zone = (eff.payload.zone ?? null) as "ATT" | "MID" | "DEF" | null;
          const delta = Number(eff.payload.delta ?? 0);
          if (zone) {
            newMods.push({ zone, delta, for: side, source_club_game_changer_id: "" });
          }
          break;
        }
        case "next_match_staff_disabled":
          staffDisabled[side] = true;
          break;
        case "next_match_draw_dice_bonus":
          drawDiceBonus[side] += Number(eff.payload.bonus ?? 0);
          break;
        case "next_match_lineup_locked":
          lineupLocked[side] = true;
          break;
        default:
          break;
      }
    }
  }

  const meta = ((base as unknown) as Record<string, unknown>).meta ?? {};
  const updatedPartial: PartialResult = {
    ...base,
    pending_modifiers: newMods,
  };
  (updatedPartial as unknown as Record<string, unknown>).meta = {
    ...(meta as Record<string, unknown>),
    staff_disabled_home: staffDisabled.home,
    staff_disabled_away: staffDisabled.away,
    draw_dice_bonus_home: drawDiceBonus.home,
    draw_dice_bonus_away: drawDiceBonus.away,
  };

  return { updatedPartial, staffDisabled, drawDiceBonus, lineupLocked, consumedIds };
}

