import { and, eq, gt, inArray, lte } from "drizzle-orm";
import type { Queryable } from "@/db/client";
import { clubPlayers } from "@/db/schema";

export async function applyClubPlayerInjury(
  db: Queryable,
  params: {
    clubId: string;
    clubPlayerId: string;
    untilMatchday: number;
  },
) {
  await db
    .update(clubPlayers)
    .set({
      current_zone: "bench",
      injured: true,
      injured_until_matchday: params.untilMatchday,
      lineup_slot: null,
    })
    .where(and(eq(clubPlayers.id, params.clubPlayerId), eq(clubPlayers.club_id, params.clubId)));
}

export function getFixtureParticipantClubIds(participants: {
  home: { club_id?: string | null };
  away: { club_id?: string | null };
}): string[] {
  return [participants.home.club_id, participants.away.club_id].filter(
    (clubId): clubId is string => typeof clubId === "string" && clubId.length > 0,
  );
}

/**
 * injured_until_matchday > 0: injured through that matchday (inclusive).
 * Heals after the club completes a fixture on completedMatchday when until <= completedMatchday.
 * Season-long injuries (-1) never auto-heal here.
 */
export function isInjuryExpiredAfterMatchday(
  injuredUntilMatchday: number | null | undefined,
  completedMatchday: number,
): boolean {
  if (injuredUntilMatchday == null || injuredUntilMatchday <= 0) {
    return false;
  }
  return injuredUntilMatchday <= completedMatchday;
}

/** Heals expired injuries only for clubs that just finished a fixture. */
export async function healExpiredInjuriesForClubs(
  db: Queryable,
  currentMatchday: number,
  clubIds: string[],
): Promise<void> {
  if (clubIds.length === 0) {
    return;
  }

  await db
    .update(clubPlayers)
    .set({ injured: false, injured_until_matchday: null })
    .where(
      and(
        gt(clubPlayers.injured_until_matchday, 0),
        lte(clubPlayers.injured_until_matchday, currentMatchday),
        inArray(clubPlayers.club_id, clubIds),
      ),
    );
}
