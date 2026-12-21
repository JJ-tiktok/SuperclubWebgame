import type { OwnFixtureDigest, OwnFixtureDigestEntry } from "./types";

export type DigestFixtureRow = {
  id: string;
  matchday: number;
  home_participant_id: string;
  away_participant_id: string;
  home_lineup_locked: boolean;
  away_lineup_locked: boolean;
  status: string;
  match_state: string | null;
  current_third: number | null;
  home_ready_for_next_third: boolean;
  away_ready_for_next_third: boolean;
  home_score: number | null;
  away_score: number | null;
  home_third_points: number | null;
  away_third_points: number | null;
};

export type DigestParticipantRow = {
  id: string;
  kind: string;
  club_id: string | null;
  display_name: string;
};

function toEntry(fixture: DigestFixtureRow, side: "home" | "away", byId: Map<string, DigestParticipantRow>): OwnFixtureDigestEntry {
  const home = side === "home";
  const opponent = byId.get(home ? fixture.away_participant_id : fixture.home_participant_id);
  const matchState = fixture.match_state === "in_progress" || fixture.match_state === "completed" ? fixture.match_state : "scheduled";
  return {
    id: fixture.id,
    matchday: fixture.matchday,
    side,
    opponent_name: opponent?.display_name ?? "Gegner",
    opponent_kind: opponent?.kind === "human" ? "human" : "cpu",
    opponent_club_id: opponent?.club_id ?? null,
    own_locked: home ? fixture.home_lineup_locked : fixture.away_lineup_locked,
    opponent_locked: home ? fixture.away_lineup_locked : fixture.home_lineup_locked,
    status: fixture.status,
    match_state: fixture.status === "completed" ? "completed" : matchState,
    current_third: Number(fixture.current_third ?? 1),
    own_ready: home ? fixture.home_ready_for_next_third : fixture.away_ready_for_next_third,
    opponent_ready: home ? fixture.away_ready_for_next_third : fixture.home_ready_for_next_third,
    own_score: home ? fixture.home_score : fixture.away_score,
    opponent_score: home ? fixture.away_score : fixture.home_score,
    own_third_points: home ? fixture.home_third_points : fixture.away_third_points,
    opponent_third_points: home ? fixture.away_third_points : fixture.home_third_points,
  };
}

/** Reduces the season fixtures to the own next and last fixture plus season progress. Pure. */
export function buildOwnFixtureDigest(params: {
  seasonNumber: number;
  ownClubId: string;
  fixtures: DigestFixtureRow[];
  participants: DigestParticipantRow[];
}): OwnFixtureDigest {
  const { fixtures, participants, ownClubId, seasonNumber } = params;
  const byId = new Map(participants.map((p) => [p.id, p]));
  const ownParticipantIds = new Set(participants.filter((p) => p.club_id === ownClubId).map((p) => p.id));
  const sorted = [...fixtures].sort((a, b) => a.matchday - b.matchday || a.id.localeCompare(b.id));
  const open = sorted.filter((f) => f.status !== "completed");

  const own = sorted
    .map((fixture) => {
      if (ownParticipantIds.has(fixture.home_participant_id)) return toEntry(fixture, "home", byId);
      if (ownParticipantIds.has(fixture.away_participant_id)) return toEntry(fixture, "away", byId);
      return null;
    })
    .filter((entry): entry is OwnFixtureDigestEntry => entry !== null);

  const finished = own.filter((entry) => entry.status === "completed");
  return {
    season_number: seasonNumber,
    schedule_ready: sorted.length > 0,
    current_matchday: open[0]?.matchday ?? null,
    open_fixtures: open.length,
    next: own.find((entry) => entry.status !== "completed") ?? null,
    last: finished.at(-1) ?? null,
  };
}
