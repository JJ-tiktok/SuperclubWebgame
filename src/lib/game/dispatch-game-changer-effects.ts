import {
  applyImmediateEffect,
  buildPendingChoice,
  effectToPendingScope,
  enqueuePendingEffect,
  injuryDurationMatchday,
  selectInjuryTarget,
  type GameChangerEffect,
  type ImmediateContext,
  type InjuryCandidate,
  type PendingChoice,
} from "@/lib/game/game-changer-effects";
import { getClubPlayerDisplayNameFromRow } from "@/lib/lobby/player-names";
import { applyClubPlayerInjury } from "@/lib/lobby/injury";
import { emitGameEvent } from "@/lib/lobby/emit-game-event";
import { and, eq } from "drizzle-orm";
import type { Queryable } from "@/db/client";
import { clubGameChangers, clubPlayers, players } from "@/db/schema";

const PENDING_SCOPE_LABEL: Record<string, string> = {
  next_match: "im nächsten Spiel",
  next_transfer: "beim nächsten Transfer",
  next_offseason: "in der nächsten Saisonpause",
  current_offseason: "in dieser Saisonpause",
  this_season: "in dieser Saison",
};

async function loadInjuryCandidates(db: Queryable, clubId: string): Promise<InjuryCandidate[]> {
  const rows = await db
    .select({
      id: clubPlayers.id,
      custom_name: clubPlayers.custom_name,
      current_stars: clubPlayers.current_stars,
      current_zone: clubPlayers.current_zone,
      display_name: players.display_name,
      position: players.position,
    })
    .from(clubPlayers)
    .innerJoin(players, eq(players.id, clubPlayers.player_id))
    .where(and(eq(clubPlayers.club_id, clubId), eq(clubPlayers.injured, false)));
  return rows.map((row) => ({
    id: row.id,
    current_stars: Number(row.current_stars),
    current_zone: row.current_zone,
    position: row.position ?? null,
    display_name: getClubPlayerDisplayNameFromRow({ custom_name: row.custom_name, player: { display_name: row.display_name } }),
  }));
}

async function applyTargetedInjury(
  db: Queryable,
  clubId: string,
  effect: Extract<GameChangerEffect, { type: "targeted_injury" }>,
  ctx: { matchday: number },
): Promise<{ applied: boolean; detail?: string; clubPlayerId?: string }> {
  const candidates = await loadInjuryCandidates(db, clubId);
  const target = selectInjuryTarget(effect, candidates);
  if (!target) return { applied: false };
  const until = injuryDurationMatchday(effect, ctx.matchday);
  await applyClubPlayerInjury(db, {
    clubId,
    clubPlayerId: target.id,
    untilMatchday: until,
  });
  const durationLabel = effect.duration === "season" ? "Rest der Saison" : "nächstes Spiel";
  return { applied: true, detail: `${target.display_name} verletzt (${durationLabel})`, clubPlayerId: target.id };
}

export type DispatchGameChangerResult = {
  status: "resolved" | "pending";
  choice: PendingChoice | null;
  details: string[];
};

/**
 * Central dispatcher for a newly drawn Good/Bad News card.
 */
export async function dispatchGameChangerEffects(params: {
  db: Queryable;
  clubId: string;
  clubGameChangerId: string | null;
  effects: GameChangerEffect[];
  ctx: ImmediateContext & { matchday: number };
  emitCtx?: { actorClerkUserId: string; gameId: string };
}): Promise<DispatchGameChangerResult> {
  const { db, clubId, clubGameChangerId, effects, ctx, emitCtx } = params;
  const details: string[] = [];
  let pendingChoice: PendingChoice | null = null;
  let pendingChoiceEffectIdx = -1;

  for (let i = 0; i < effects.length; i++) {
    const choice = buildPendingChoice(effects[i]);
    if (choice) {
      pendingChoice = choice;
      pendingChoiceEffectIdx = i;
      break;
    }
  }

  for (let i = 0; i < effects.length; i++) {
    if (i === pendingChoiceEffectIdx) continue;
    const effect = effects[i];

    if (effect.type === "targeted_injury") {
      const result = await applyTargetedInjury(db, clubId, effect, { matchday: ctx.matchday });
      if (result.detail) details.push(result.detail);
      if (result.applied && result.clubPlayerId && emitCtx) {
        await emitGameEvent(db, {
          actorClerkUserId: emitCtx.actorClerkUserId,
          gameId: emitCtx.gameId,
          payload: {
            clubId,
            clubPlayerId: result.clubPlayerId,
            currentZone: "bench",
            injured: true,
          },
          type: "PLAYER_INJURED",
        });
      }
      continue;
    }

    const persistent = effectToPendingScope(effect);
    if (persistent) {
      await enqueuePendingEffect(db, clubId, effect, {
        ...ctx,
        sourceClubGameChangerId: clubGameChangerId ?? undefined,
      });
      details.push(`Wirkt: ${PENDING_SCOPE_LABEL[persistent.scope] ?? persistent.scope}`);
      continue;
    }

    const result = await applyImmediateEffect(db, clubId, effect, ctx);
    if (result.detail && result.detail !== "persistent") details.push(result.detail);
  }

  if (pendingChoice && clubGameChangerId) {
    await db
      .update(clubGameChangers)
      .set({ status: "pending", choice_payload: pendingChoice as unknown as Record<string, unknown> })
      .where(eq(clubGameChangers.id, clubGameChangerId));
    return { status: "pending", choice: pendingChoice, details };
  }

  if (clubGameChangerId) {
    await db
      .update(clubGameChangers)
      .set({ status: "resolved", used_at: new Date().toISOString(), fixture_id: ctx.fixtureId ?? null })
      .where(eq(clubGameChangers.id, clubGameChangerId));
  }

  return { status: "resolved", choice: null, details };
}
