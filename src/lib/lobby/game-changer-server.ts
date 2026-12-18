import { and, eq, inArray } from "drizzle-orm";
import type { Database, Queryable } from "@/db/client";
import { adjustClubMoney, appendGameEvent, withGameTx } from "@/db/game-tx";
import { jsonbContains } from "@/db/query-helpers";
import {
  clubGameChangers,
  clubPendingEffects,
  clubPlayers,
  clubs,
  fixtures,
  gameChangerCards,
  matchNews,
  seasonParticipants,
  transactions,
} from "@/db/schema";
import { dispatchGameChangerEffects } from "@/lib/game/dispatch-game-changer-effects";
import {
  applyImmediateEffect,
  enqueuePendingEffect,
  getOffseasonCardCandidates,
  isOffseasonCardChoicePayload,
  parseEffects,
  pickWeightedIndex,
  type GameChangerEffect,
} from "@/lib/game/game-changer-effects";
import { loadGameClubContext, touchGameSave } from "./game-context";
import {
  canClaimLastPlaceBonus,
  LAST_PLACE_BONUS_MONEY,
  markLastPlaceBonusClaimed,
  OFFSEASON_GAME_CHANGER_CATEGORIES,
  type LastPlaceBonusType,
  type OffseasonGameChangerCandidate,
} from "./last-place-bonus";
import { rebuildSeasonStandings } from "./match-server";
import { normalizePrestigeState } from "./prestige";
import { isOffseasonPhase } from "./scouting";
import { loadClubStaffEffects } from "./staff-effects";
import type { GameChangerCategory } from "./types";

/**
 * Game changer choices, the draw reroll (staff effect) and the comeback bonus
 * for the last-placed manager. Each action runs in one locked transaction.
 */

// ---------------------------------------------------------------------------
// Draw reroll
// ---------------------------------------------------------------------------

/**
 * After a draw, a club with a "draw_reroll" staff member rolls two dice; at or
 * above the threshold the draw becomes a win. One attempt per club and match.
 */
export async function triggerDrawReroll(
  db: Database,
  params: { gameId: string; userId: string; clubId: string; fixtureId: string; random?: () => number },
): Promise<boolean> {
  const { gameId, userId, clubId, fixtureId, random = Math.random } = params;

  return withGameTx(db, gameId, async (tx) => {
    const [club] = await tx
      .select({ clerk_user_id: clubs.clerk_user_id })
      .from(clubs)
      .where(and(eq(clubs.id, clubId), eq(clubs.game_id, gameId)));
    if (!club || club.clerk_user_id !== userId) return false;

    const threshold = (await loadClubStaffEffects(tx, clubId))
      .filter((effect) => effect.type === "draw_reroll")
      .reduce((min, effect) => Math.min(min, Number(effect.threshold ?? 8)), Infinity);
    if (!Number.isFinite(threshold)) return false;

    const [fixture] = await tx
      .select({
        season_number: fixtures.season_number,
        home_participant_id: fixtures.home_participant_id,
        away_participant_id: fixtures.away_participant_id,
        home_score: fixtures.home_score,
        away_score: fixtures.away_score,
        status: fixtures.status,
        result: fixtures.result,
      })
      .from(fixtures)
      .where(and(eq(fixtures.id, fixtureId), eq(fixtures.game_id, gameId)));
    if (!fixture || fixture.status !== "completed" || fixture.home_score !== fixture.away_score) return false;

    const result = (fixture.result ?? {}) as Record<string, unknown>;
    const attempts = (result.draw_rerolls ?? {}) as Record<string, unknown>;
    if (attempts[clubId]) return false;

    const sides = await tx
      .select({ id: seasonParticipants.id, club_id: seasonParticipants.club_id })
      .from(seasonParticipants)
      .where(inArray(seasonParticipants.id, [fixture.home_participant_id, fixture.away_participant_id]));
    const sideClub = (participantId: string) => sides.find((side) => side.id === participantId)?.club_id;
    const ownSide = sideClub(fixture.home_participant_id) === clubId ? "home" : sideClub(fixture.away_participant_id) === clubId ? "away" : null;
    if (!ownSide) return false;

    const dice: [number, number] = [Math.floor(random() * 6) + 1, Math.floor(random() * 6) + 1];
    const success = dice[0] + dice[1] >= threshold;
    const fixturePatch = success
      ? {
          home_score: Number(fixture.home_score ?? 0) + (ownSide === "home" ? 1 : 0),
          away_score: Number(fixture.away_score ?? 0) + (ownSide === "away" ? 1 : 0),
        }
      : null;

    await tx
      .update(fixtures)
      .set({
        ...(fixturePatch ?? {}),
        result: { ...result, draw_rerolls: { ...attempts, [clubId]: { dice, success, threshold } } },
      })
      .where(eq(fixtures.id, fixtureId));
    if (success) {
      await rebuildSeasonStandings(tx, gameId, fixture.season_number);
    }

    await touchGameSave(tx, gameId, userId);
    await appendGameEvent(tx, {
      gameId,
      type: "DRAW_REROLL_TRIGGERED",
      actorClerkUserId: userId,
      payload: { clubId, dice, fixtureId, fixturePatch, needsRefetch: true, success, threshold },
    });
    return true;
  });
}

// ---------------------------------------------------------------------------
// Game changer choices
// ---------------------------------------------------------------------------

export type GameChangerChoice =
  | { type: "pick_player"; clubPlayerId: string }
  | { type: "pick_release_players"; clubPlayerIds: string[] }
  | { type: "pick_offseason_card"; cardId: string }
  | { type: "pick_zone"; zone: string };

/** Resolves a pending game changer that waits for the player's choice. */
export async function resolveGameChangerChoice(
  db: Database,
  params: { gameId: string; userId: string; clubGameChangerId: string; choice: GameChangerChoice },
): Promise<boolean> {
  const { gameId, userId, clubGameChangerId, choice } = params;

  return withGameTx(db, gameId, async (tx) => {
    const { game, ownClub } = await loadGameClubContext(tx, gameId, userId);
    const [cgc] = await tx
      .select({
        id: clubGameChangers.id,
        status: clubGameChangers.status,
        choice_payload: clubGameChangers.choice_payload,
        card_display_name: gameChangerCards.display_name,
        card_category: gameChangerCards.category,
        card_effects: gameChangerCards.effects,
      })
      .from(clubGameChangers)
      .leftJoin(gameChangerCards, eq(gameChangerCards.id, clubGameChangers.game_changer_card_id))
      .where(and(eq(clubGameChangers.id, clubGameChangerId), eq(clubGameChangers.club_id, ownClub.id)));
    if (!cgc || cgc.status !== "pending" || !cgc.choice_payload) return false;

    const choicePayload = cgc.choice_payload as Record<string, unknown>;
    const seasonNumber = Number(game.settings?.seasonNumber ?? 1);

    if (choice.type === "pick_offseason_card") {
      const chosen = getOffseasonCardCandidates(choicePayload).find((candidate) => candidate.card_id === choice.cardId);
      if (!chosen) return false;

      if (isOffseasonCardChoicePayload(choicePayload) && choicePayload.last_place_bonus === true) {
        const nextState = markLastPlaceBonusClaimed(normalizePrestigeState(ownClub.prestige_state), seasonNumber);
        await tx.update(clubs).set({ prestige_state: nextState }).where(eq(clubs.id, ownClub.id));
      }
      const dispatched = await dispatchGameChangerEffects({
        db: tx,
        clubId: ownClub.id,
        clubGameChangerId: cgc.id,
        effects: parseEffects(chosen.effects),
        emitCtx: { actorClerkUserId: userId, gameId },
        ctx: { seasonNumber, matchday: 0, gamePhase: game.phase },
      });
      const stillPending = dispatched.status === "pending";
      await tx
        .update(clubGameChangers)
        .set({
          game_changer_card_id: choice.cardId,
          status: stillPending ? "pending" : "resolved",
          resolved_payload: stillPending ? null : { type: "pick_offseason_card", card_id: choice.cardId },
          used_at: stillPending ? null : new Date().toISOString(),
        })
        .where(eq(clubGameChangers.id, cgc.id));

      const detail = dispatched.details.join("; ") || chosen.display_name;
      await tx.insert(matchNews).values({
        game_id: gameId,
        club_id: ownClub.id,
        category: chosen.category,
        headline: `Comeback-Bonus: ${chosen.display_name}`,
        detail,
        club_game_changer_id: cgc.id,
      });
      await touchGameSave(tx, gameId, userId);
      return true;
    }

    // The other choices belong to a drawn card.
    if (isOffseasonCardChoicePayload(choicePayload) || !cgc.card_display_name) return false;
    const effects = parseEffects(cgc.card_effects);
    let resolvedPayload: Record<string, unknown>;
    let detail: string | undefined;

    if (choice.type === "pick_player") {
      const [player] = await tx
        .select({ id: clubPlayers.id })
        .from(clubPlayers)
        .where(and(eq(clubPlayers.id, choice.clubPlayerId), eq(clubPlayers.club_id, ownClub.id)));
      const effect = effects.find((candidate) => candidate.type === "player_potential_bonus");
      if (!player || !effect) return false;
      resolvedPayload = { type: "pick_player", club_player_id: choice.clubPlayerId };
      detail = (await applyImmediateEffect(tx, ownClub.id, effect, { resolvedPayload, seasonNumber })).detail;
    } else if (choice.type === "pick_release_players") {
      const effect = effects.find((candidate) => candidate.type === "force_release_stars");
      if (choice.clubPlayerIds.length === 0 || !effect) return false;
      resolvedPayload = { club_player_ids: choice.clubPlayerIds, type: "pick_release_players" };
      const applied = await applyImmediateEffect(tx, ownClub.id, effect, { resolvedPayload, seasonNumber });
      if (!applied.applied) return false;
      detail = applied.detail;
    } else {
      const zone = choice.zone.toUpperCase();
      const effect = effects.find((candidate) => candidate.type === "next_match_zone_delta");
      if (!["ATT", "MID", "DEF"].includes(zone) || !effect || effect.type !== "next_match_zone_delta") return false;
      resolvedPayload = { type: "pick_zone", zone };
      const concreteEffect: GameChangerEffect = { ...effect, zone: zone as "ATT" | "MID" | "DEF" };
      await enqueuePendingEffect(tx, ownClub.id, concreteEffect, { seasonNumber, sourceClubGameChangerId: cgc.id });
      detail = `Zone ${zone} im naechsten Spiel ${effect.delta >= 0 ? "+" : ""}${effect.delta}`;
    }

    await tx
      .update(clubGameChangers)
      .set({ status: "resolved", resolved_payload: resolvedPayload, used_at: new Date().toISOString() })
      .where(eq(clubGameChangers.id, cgc.id));
    if (detail) {
      await tx.insert(matchNews).values({
        game_id: gameId,
        club_id: ownClub.id,
        category: cgc.card_category as GameChangerCategory,
        headline: `Game Changer aufgeloest: ${cgc.card_display_name}`,
        detail,
      });
    }
    await touchGameSave(tx, gameId, userId);
    return true;
  });
}

// ---------------------------------------------------------------------------
// Comeback bonus for the last-placed manager
// ---------------------------------------------------------------------------

/** Draws distinct good-news / secret-weapon cards, weighted by draw_weight. */
export async function drawOffseasonGameChangerCandidates(db: Queryable, count = 2, random = Math.random): Promise<OffseasonGameChangerCandidate[]> {
  const pool = await db
    .select({
      id: gameChangerCards.id,
      category: gameChangerCards.category,
      effects: gameChangerCards.effects,
      display_name: gameChangerCards.display_name,
      description: gameChangerCards.description,
      draw_weight: gameChangerCards.draw_weight,
    })
    .from(gameChangerCards)
    .where(inArray(gameChangerCards.category, OFFSEASON_GAME_CHANGER_CATEGORIES))
    .limit(120);

  const picked: typeof pool = [];
  const targetCount = Math.min(Math.max(1, count), pool.length);
  while (picked.length < targetCount && pool.length > 0) {
    const index = pickWeightedIndex(pool.map((card) => Math.max(1, Math.trunc(Number(card.draw_weight ?? 1)))), random);
    picked.push(pool.splice(index >= 0 ? index : 0, 1)[0]);
  }
  return picked.map((card) => ({
    card_id: card.id,
    display_name: card.display_name,
    description: card.description,
    category: card.category as GameChangerCategory,
    effects: parseEffects(card.effects),
  }));
}

export type ClaimLastPlaceBonusError = "wrong_phase" | "not_eligible" | "choice_open" | "no_cards" | "invalid_type";

/**
 * The last-placed manager picks one comeback bonus per season: an extra
 * training slot, money, or a choice of two game changer cards.
 */
export async function claimLastPlaceBonus(
  db: Database,
  params: { gameId: string; userId: string; bonusType: string },
): Promise<ClaimLastPlaceBonusError | null> {
  const { gameId, userId } = params;
  const bonusType = params.bonusType as LastPlaceBonusType;

  return withGameTx(db, gameId, async (tx) => {
    const { game, ownClub } = await loadGameClubContext(tx, gameId, userId);
    const seasonNumber = Number(game.settings?.seasonNumber ?? 1);
    if (!isOffseasonPhase(game.phase)) return "wrong_phase";

    const state = normalizePrestigeState(ownClub.prestige_state);
    if (!canClaimLastPlaceBonus(state, seasonNumber)) return "not_eligible";

    if (bonusType === "training") {
      await tx.insert(clubPendingEffects).values({
        club_id: ownClub.id,
        season_number: seasonNumber,
        effect_type: "training_capacity_delta",
        payload: { delta: 1 },
        scope: "current_offseason",
      });
    } else if (bonusType === "money") {
      const [existing] = await tx
        .select({ id: transactions.id })
        .from(transactions)
        .where(
          and(
            eq(transactions.game_id, gameId),
            eq(transactions.club_id, ownClub.id),
            eq(transactions.reason, "last_place_bonus"),
            jsonbContains(transactions.metadata, { season_number: seasonNumber }),
          ),
        )
        .limit(1);
      if (!existing) {
        await adjustClubMoney(tx, {
          gameId,
          clubId: ownClub.id,
          delta: LAST_PLACE_BONUS_MONEY,
          reason: "last_place_bonus",
          metadata: { season_number: seasonNumber },
        });
      }
    } else if (bonusType === "game_changer") {
      // Claimed only once a card is picked; until then the choice stays open.
      const pending = await tx
        .select({ choice_payload: clubGameChangers.choice_payload })
        .from(clubGameChangers)
        .where(and(eq(clubGameChangers.club_id, ownClub.id), eq(clubGameChangers.status, "pending")))
        .limit(20);
      if (pending.some((row) => isOffseasonCardChoicePayload(row.choice_payload as Record<string, unknown> | null))) {
        return "choice_open";
      }
      const candidates = await drawOffseasonGameChangerCandidates(tx, 2);
      if (candidates.length === 0) return "no_cards";
      await tx.insert(clubGameChangers).values({
        club_id: ownClub.id,
        game_changer_card_id: candidates[0].card_id,
        season_number: seasonNumber,
        status: "pending",
        choice_payload: { type: "pick_offseason_card", candidates, last_place_bonus: true },
      });
      await touchGameSave(tx, gameId, userId);
      return null;
    } else {
      return "invalid_type";
    }

    await tx.update(clubs).set({ prestige_state: markLastPlaceBonusClaimed(state, seasonNumber) }).where(eq(clubs.id, ownClub.id));
    await touchGameSave(tx, gameId, userId);
    return null;
  });
}
