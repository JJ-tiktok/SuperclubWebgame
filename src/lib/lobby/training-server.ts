import { and, desc, eq } from "drizzle-orm";
import type { Database } from "@/db/client";
import { appendGameEvent, withGameTx } from "@/db/game-tx";
import { jsonbContains, pick } from "@/db/query-helpers";
import { clubPlayers, clubs, games, players, transactions } from "@/db/schema";
import { getTrainingCapacity } from "@/lib/game/rules";
import {
  computeTrainingExtraPlayers,
  isOffseasonPendingEffectWindow,
  isOffseasonPendingScopeActive,
} from "./offseason-pending-effects";
import { getActivePendingEffects, transitionPendingEffectsToOffseason } from "./pending-effects-server";
import { resolvePlayerPotentialCeiling, resolvePlayerSkillDisplayMax } from "./player-market";
import { ownedSkillMax } from "@/lib/lobby/owned-skill-max";
import { isSuperclub2 } from "./ruleset";
import { isSponsoringEnabled } from "./sponsoring";
import { hasActiveTrainingLock, onSponsorPlayerGrowth, onSponsorTrainingUsed } from "./sponsoring-server";
import { syncClubSquadCache } from "./squad-cache";
import { loadClubStaffEffects } from "./staff-effects";
import {
  applyNlzTrainingGuarantee,
  canTrainOwnedPlayer,
  filterTrainingEventsForWindow,
  getTrainingStatus,
  parseTrainingEvent,
  resolveTrainingAttempt,
  type TrainingEventMetadata,
} from "./training";
import { isNlzOriginPlayer } from "./youth-generator";
import type { LobbyGame } from "./types";

/** `ok: false` without a reason: not allowed right now, just reload the page. */
export type TrainingResult = { ok: true; success: boolean; afterStars: number } | { ok: false; reason?: "training_locked" };

const rollD6 = () => Math.floor(Math.random() * 6) + 1;

/**
 * One training attempt for an owned player. Locked on the game, so a double
 * click cannot roll the dice twice for the same player or exceed capacity.
 */
export async function trainPlayer(
  db: Database,
  params: { gameId: string; userId: string; clubPlayerId: string; allowTestMode?: boolean; rollDie?: () => number },
): Promise<TrainingResult> {
  const { gameId, userId, clubPlayerId, allowTestMode = false, rollDie = rollD6 } = params;

  return withGameTx(db, gameId, async (tx): Promise<TrainingResult> => {
    const [[gameRow], [owned]] = await Promise.all([
      tx.select(pick(games, ["id", "phase", "host_clerk_user_id", "settings"])).from(games).where(eq(games.id, gameId)),
      tx
        .select({
          id: clubPlayers.id,
          club_id: clubPlayers.club_id,
          player_id: clubPlayers.player_id,
          current_stars: clubPlayers.current_stars,
          injured: clubPlayers.injured,
          club_game_id: clubs.game_id,
          clerk_user_id: clubs.clerk_user_id,
          training_level: clubs.training_level,
          offseason_training_capacity: clubs.offseason_training_capacity,
          youth_academy_level: clubs.youth_academy_level,
          base_stars: players.base_stars,
          skill_max: ownedSkillMax,
          potential_stars: players.potential_stars,
          metadata: players.metadata,
        })
        .from(clubPlayers)
        .innerJoin(clubs, eq(clubs.id, clubPlayers.club_id))
        .innerJoin(players, eq(players.id, clubPlayers.player_id))
        .where(eq(clubPlayers.id, clubPlayerId)),
    ]);
    const game = gameRow as unknown as Pick<LobbyGame, "id" | "phase" | "host_clerk_user_id" | "settings">;

    if (!owned || owned.club_game_id !== gameId || owned.clerk_user_id !== userId) {
      throw new Error("Du kannst nur Spieler aus deinem eigenen Club trainieren.");
    }

    const isHostTestMode = allowTestMode && game.host_clerk_user_id === userId;
    if (game.phase !== "off_season" && game.phase !== "offseason_training" && !isHostTestMode) {
      return { ok: false };
    }

    const sponsoring = isSponsoringEnabled(game.settings);
    if (sponsoring && (await hasActiveTrainingLock(tx, owned.club_id))) {
      return { ok: false, reason: "training_locked" };
    }

    const seasonNumber = Number(game.settings?.seasonNumber ?? 1);
    if (isOffseasonPendingEffectWindow(game.phase)) {
      await transitionPendingEffectsToOffseason(tx, gameId);
    }

    const [transactionRows, staffEffects, pendingRows] = await Promise.all([
      tx
        .select(pick(transactions, ["id", "created_at", "metadata"]))
        .from(transactions)
        .where(
          and(
            eq(transactions.game_id, gameId),
            eq(transactions.club_id, owned.club_id),
            eq(transactions.reason, "training"),
            jsonbContains(transactions.metadata, { season_number: seasonNumber }),
          ),
        )
        .orderBy(desc(transactions.created_at))
        .limit(80),
      loadClubStaffEffects(tx, owned.club_id),
      getActivePendingEffects(tx, owned.club_id),
    ]);

    const trainingEvents = filterTrainingEventsForWindow(
      transactionRows
        .map(parseTrainingEvent)
        .filter((event): event is NonNullable<ReturnType<typeof parseTrainingEvent>> => Boolean(event)),
      { gamePhase: game.phase, seasonNumber },
    );

    const extraPlayers = computeTrainingExtraPlayers({
      baseCapacity: getTrainingCapacity(owned.training_level).players,
      offseasonTrainingCapacity: owned.offseason_training_capacity,
      staffEffects,
      pendingEffects: pendingRows.filter((effect) => isOffseasonPendingScopeActive(effect.scope, game.phase)),
      phase: game.phase,
    });
    const trainingStatus = getTrainingStatus({ events: trainingEvents, trainingLevel: owned.training_level, extraPlayers });
    const currentStars = Math.trunc(Number(owned.current_stars));
    const playerStars = {
      baseStars: owned.base_stars,
      currentStars,
      potentialStars: owned.potential_stars,
      skillMax: owned.skill_max,
    };
    const skillMax = resolvePlayerSkillDisplayMax(playerStars);
    const eligibility = canTrainOwnedPlayer({
      alreadyTrained: trainingEvents.some((event) => event.club_player_id === owned.id),
      attemptsUsed: trainingStatus.attempts_used,
      capacityPlayers: trainingStatus.capacity_players,
      currentStars,
      injured: owned.injured,
      skillMax,
    });
    if (!eligibility.ok) {
      return { ok: false };
    }

    // Superclub 2.0: the academy guarantees each talent only one star.
    const guaranteeUsedUp =
      isSuperclub2(game.settings) &&
      (
        await tx
          .select({ id: transactions.id })
          .from(transactions)
          .where(
            and(
              eq(transactions.game_id, gameId),
              eq(transactions.reason, "training"),
              jsonbContains(transactions.metadata, { club_player_id: owned.id, nlz_guaranteed_used: true }),
            ),
          )
          .limit(1)
      ).length > 0;
    const nlzGuaranteed =
      !guaranteeUsedUp &&
      (owned.youth_academy_level ?? 0) >= 3 &&
      isNlzOriginPlayer(owned.metadata as Record<string, unknown> | null) &&
      currentStars < resolvePlayerPotentialCeiling(playerStars);

    const resolution = applyNlzTrainingGuarantee(
      resolveTrainingAttempt({
        currentStars,
        diceRoll: rollDie(),
        guaranteedBonusAvailable: trainingStatus.guaranteed_bonus_available,
        skillMax,
        trainingLevel: owned.training_level ?? 1,
      }),
      { enabled: nlzGuaranteed, skillMax },
    );
    const metadata: TrainingEventMetadata = {
      after_stars: resolution.afterStars,
      before_stars: resolution.beforeStars,
      club_player_id: owned.id,
      dice_roll: resolution.diceRoll,
      game_phase: game.phase,
      guaranteed_bonus_used: resolution.guaranteedBonusUsed,
      nlz_guaranteed_used: resolution.nlzGuaranteedUsed,
      player_id: owned.player_id,
      season_number: seasonNumber,
      success: resolution.success,
      training_level: owned.training_level,
    };

    const starsGained = resolution.afterStars - resolution.beforeStars;
    let squadStars: number | undefined;
    if (starsGained !== 0) {
      await tx.update(clubPlayers).set({ current_stars: resolution.afterStars }).where(eq(clubPlayers.id, owned.id));
      squadStars = (await syncClubSquadCache(tx, owned.club_id)).get(owned.club_id)?.squad_stars;
    }

    await tx.insert(transactions).values({ amount: 0, club_id: owned.club_id, game_id: gameId, metadata, reason: "training" });

    if (sponsoring) {
      await onSponsorTrainingUsed(tx, owned.club_id, seasonNumber);
      if (starsGained > 0) {
        await onSponsorPlayerGrowth(tx, owned.club_id, seasonNumber, starsGained);
      }
    }

    await tx
      .update(games)
      .set({ last_saved_at: new Date().toISOString(), last_saved_by_clerk_user_id: userId, save_status: "active" })
      .where(eq(games.id, gameId));

    if (starsGained > 0) {
      await appendGameEvent(tx, {
        gameId,
        type: "SAVE_UPDATED",
        actorClerkUserId: userId,
        payload: { clubId: owned.club_id, clubPlayerId: owned.id, currentStars: resolution.afterStars, needsRefetch: false, squadStars },
      });
    }

    return { ok: true, success: resolution.success, afterStars: resolution.afterStars };
  });
}
