import type { SeasonFixtureSnapshot } from "./types";

type SummaryFixture = Pick<
  SeasonFixtureSnapshot,
  | "id"
  | "matchday"
  | "status"
  | "home_participant_id"
  | "away_participant_id"
  | "home_score"
  | "away_score"
  | "home_third_points"
  | "away_third_points"
> & {
  home_participant: { display_name: string; club_id?: string | null };
  away_participant: { display_name: string; club_id?: string | null };
};

export type MatchdaySummaryResult = {
  fixtureId: string;
  homeName: string;
  awayName: string;
  homeThirds: number;
  awayThirds: number;
  isOwn: boolean;
};

export type MatchdaySummaryRow = {
  participantId: string;
  name: string;
  rank: number;
  previousRank: number | null;
  points: number;
  isOwn: boolean;
};

export type MatchdaySummary = {
  matchday: number;
  results: MatchdaySummaryResult[];
  table: MatchdaySummaryRow[];
};

type TableRow = { participantId: string; name: string; points: number; thirdsFor: number; thirdsAgainst: number };

/** Same order as the season table: match points, third difference, thirds scored. */
function rankTable(fixtures: SummaryFixture[], upToMatchday: number) {
  const rows = new Map<string, TableRow>();
  const row = (id: string, name: string) => {
    const existing = rows.get(id);
    if (existing) return existing;
    const created = { participantId: id, name, points: 0, thirdsFor: 0, thirdsAgainst: 0 };
    rows.set(id, created);
    return created;
  };

  for (const fixture of fixtures) {
    const home = row(fixture.home_participant_id, fixture.home_participant.display_name);
    const away = row(fixture.away_participant_id, fixture.away_participant.display_name);
    if (fixture.status !== "completed" || fixture.matchday > upToMatchday) continue;
    const homeThirds = Number(fixture.home_third_points ?? 0);
    const awayThirds = Number(fixture.away_third_points ?? 0);
    home.points += Number(fixture.home_score ?? 0);
    away.points += Number(fixture.away_score ?? 0);
    home.thirdsFor += homeThirds;
    home.thirdsAgainst += awayThirds;
    away.thirdsFor += awayThirds;
    away.thirdsAgainst += homeThirds;
  }

  const sorted = [...rows.values()].sort(
    (a, b) =>
      b.points - a.points ||
      b.thirdsFor - b.thirdsAgainst - (a.thirdsFor - a.thirdsAgainst) ||
      b.thirdsFor - a.thirdsFor,
  );
  return new Map(sorted.map((entry, index) => [entry.participantId, { ...entry, rank: index + 1 }]));
}

/**
 * Results of the last fully played matchday and how the table moved, or null
 * when no matchday is complete yet.
 */
export function getMatchdaySummary(fixtures: SummaryFixture[], ownClubId: string | null | undefined): MatchdaySummary | null {
  const matchdays = [...new Set(fixtures.map((fixture) => fixture.matchday))].sort((a, b) => b - a);
  const matchday = matchdays.find((day) =>
    fixtures.filter((fixture) => fixture.matchday === day).every((fixture) => fixture.status === "completed"),
  );
  if (matchday == null) return null;

  const isOwnParticipant = (participant: { club_id?: string | null }) => Boolean(ownClubId && participant.club_id === ownClubId);
  const results = fixtures
    .filter((fixture) => fixture.matchday === matchday)
    .map((fixture) => ({
      fixtureId: fixture.id,
      homeName: fixture.home_participant.display_name,
      awayName: fixture.away_participant.display_name,
      homeThirds: Number(fixture.home_third_points ?? 0),
      awayThirds: Number(fixture.away_third_points ?? 0),
      isOwn: isOwnParticipant(fixture.home_participant) || isOwnParticipant(fixture.away_participant),
    }))
    .sort((a, b) => Number(b.isOwn) - Number(a.isOwn));

  const ownParticipantIds = new Set(
    fixtures.flatMap((fixture) => [
      ...(isOwnParticipant(fixture.home_participant) ? [fixture.home_participant_id] : []),
      ...(isOwnParticipant(fixture.away_participant) ? [fixture.away_participant_id] : []),
    ]),
  );
  const now = rankTable(fixtures, matchday);
  const before = matchday > Math.min(...matchdays) ? rankTable(fixtures, matchday - 1) : null;
  const table = [...now.values()].map((entry) => ({
    participantId: entry.participantId,
    name: entry.name,
    rank: entry.rank,
    previousRank: before?.get(entry.participantId)?.rank ?? null,
    points: entry.points,
    isOwn: ownParticipantIds.has(entry.participantId),
  }));

  return { matchday, results, table };
}
