import { and, asc, eq, inArray, ne } from "drizzle-orm";
import type { Database, Queryable } from "@/db/client";
import { appendGameEvent, withGameTx } from "@/db/game-tx";
import {
  clubGameChangers,
  clubPlayers,
  clubs,
  cpuLineups,
  fixtures,
  gameChangerCards,
  matchNews,
  players,
  seasonParticipants,
  seasonStandings,
} from "@/db/schema";
import { dispatchGameChangerEffects } from "@/lib/game/dispatch-game-changer-effects";
import {
  applyAndKeepUnmatchedModifiers,
  buildZoneModifiers,
  mergeModifiersIntoPartialResult,
  inZone,
  parseEffects,
  pickWeightedIndex,
  rollRetroWin,
  type MatchCardModifierPayload,
  type PartialResult,
  type ZoneModifier,
} from "@/lib/game/game-changer-effects";
import { formatGameChangerNewsDetail } from "@/lib/game/game-changer-ui";
import { areArchetypesEnabled, normalizeApplicablePlayerArchetype } from "./archetypes";
import { getActiveCpuTeams, pickCpuTeamsForSeason } from "./cpu-teams";
import { hasAutoMedicalCenter } from "./endgame-facilities";
import { loadGameClubContext, touchGameSave } from "./game-context";
import { applyClubPlayerInjury, getFixtureParticipantClubIds, healExpiredInjuriesForClubs } from "./injury";
import { applyDefaultGivenKeeperToLineupPowerPlayers, shouldUseDefaultGivenKeeper } from "./lineup-assignments";
import { getLineupLockValidation, getLineupValidationAfterSave } from "./lineup-lock-validation";
import { calculateLineupPower, type StaffEffectInput } from "./lineup-power";
import { buildLineupSnapshotFromPlayers } from "./lineup-snapshot";
import { consumePendingEffects, getActivePendingEffects, injectNextMatchEffects } from "./pending-effects-server";
import { getClubPlayerDisplayNameFromRow } from "./player-names";
import { isPlayerUnavailableForSeason } from "./poach";
import { isSuperclub2 } from "./ruleset";
import {
  buildSeasonFixtures,
  getMatchPoints,
  getMatchPointsMode,
  getRequiredCpuCount,
  getSeasonMode,
  getTargetLeagueSize,
  getThirdZones,
  resolveFixture,
  resolveOneThird,
  type FixtureSideInput,
  type MatchEventResult,
  type SeasonParticipant,
  type TacticalZone,
  type ThirdResult,
} from "./season";
import { isSponsoringEnabled } from "./sponsoring";
import { notifySponsorFixtureComplete } from "./sponsoring-server";
import { loadClubStaffEffects } from "./staff-effects";
import { buildTalkModifiers, getLeagueCpuPowers, getLeagueCpuStrengths, isTeamTalk, type TeamTalkId } from "./superclub2";
import type { GameChangerCategory, LobbyGame } from "./types";

/**
 * Lineups, the season schedule and matches. Every action runs locked on the game:
 * both managers clicking "ready" at the same moment resolve the match exactly once,
 * and a second click on an already finished match is simply ignored.
 */

type Settings = LobbyGame["settings"];
const MATCH_PHASES = new Set(["season", "prematch", "match"]);
const isMatchPhase = (phase: string) => MATCH_PHASES.has(phase);

type FixtureRow = typeof fixtures.$inferSelect;
type Participant = { id: string; kind: "cpu" | "human"; club_id: string | null; cpu_team_id: string | null; display_name: string };
type Participants = { home: Participant; away: Participant };
type Powers = { ATT: number; DEF: number; MID: number };

// ---------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------

async function loadFixture(db: Queryable, fixtureId: string, gameId: string) {
  const [fixture] = await db.select().from(fixtures).where(and(eq(fixtures.id, fixtureId), eq(fixtures.game_id, gameId)));
  return fixture;
}

const PARTICIPANT_COLUMNS = {
  id: seasonParticipants.id,
  kind: seasonParticipants.kind,
  club_id: seasonParticipants.club_id,
  cpu_team_id: seasonParticipants.cpu_team_id,
  display_name: seasonParticipants.display_name,
};

async function loadParticipants(db: Queryable, fixture: Pick<FixtureRow, "home_participant_id" | "away_participant_id">): Promise<Participants> {
  const rows = (await db
    .select(PARTICIPANT_COLUMNS)
    .from(seasonParticipants)
    .where(inArray(seasonParticipants.id, [fixture.home_participant_id, fixture.away_participant_id]))) as Participant[];
  const home = rows.find((row) => row.id === fixture.home_participant_id);
  const away = rows.find((row) => row.id === fixture.away_participant_id);
  if (!home || !away) {
    throw new Error("Fixture-Teilnehmer fehlen.");
  }
  return { home, away };
}

function sideOf(participants: Participants, clubId: string) {
  if (participants.home.club_id === clubId) return "home" as const;
  if (participants.away.club_id === clubId) return "away" as const;
  return null;
}

function getLockedPowers(fixture: FixtureRow, side: "home" | "away"): Powers | null {
  const locked = side === "home" ? fixture.home_lineup_locked : fixture.away_lineup_locked;
  const def = side === "home" ? fixture.home_locked_def : fixture.away_locked_def;
  const mid = side === "home" ? fixture.home_locked_mid : fixture.away_locked_mid;
  const att = side === "home" ? fixture.home_locked_att : fixture.away_locked_att;
  if (!locked || def == null || mid == null || att == null) {
    return null;
  }
  return { ATT: Number(att), DEF: Number(def), MID: Number(mid) };
}

function readCaptain(row: { captain_club_player_id: string | null; captain_boost_rank: number | null } | undefined) {
  return row?.captain_club_player_id
    ? { clubPlayerId: row.captain_club_player_id, boost: Math.max(0, Math.trunc(Number(row.captain_boost_rank ?? 0))) }
    : null;
}

function positionsOf(player: { position?: string | null; eligible_positions?: string[] | null }) {
  return player.eligible_positions?.length ? player.eligible_positions : player.position ? [player.position] : undefined;
}

// ---------------------------------------------------------------------------
// Power, sides and lineups
// ---------------------------------------------------------------------------

/**
 * A club's locked zone power from its current lineup, including staff bonuses
 * (unless disabled), the sponsor defence bonus and the captain boost.
 */
export async function computeClubLockedPower(
  db: Queryable,
  clubId: string,
  opts: { sponsoringEnabled?: boolean; staffDisabled?: boolean } = {},
): Promise<Powers> {
  const [squad, staffEffects, [captainRow], seasonEffects] = await Promise.all([
    db
      .select({
        id: clubPlayers.id,
        current_stars: clubPlayers.current_stars,
        current_zone: clubPlayers.current_zone,
        lineup_slot: clubPlayers.lineup_slot,
        injured: clubPlayers.injured,
        chemistry_left: players.chemistry_left,
        chemistry_right: players.chemistry_right,
        position: players.position,
        eligible_positions: players.eligible_positions,
      })
      .from(clubPlayers)
      .innerJoin(players, eq(players.id, clubPlayers.player_id))
      .where(eq(clubPlayers.club_id, clubId)),
    (opts.staffDisabled ? Promise.resolve([]) : loadClubStaffEffects(db, clubId)) as Promise<StaffEffectInput[]>,
    db.select({ captain_club_player_id: clubs.captain_club_player_id, captain_boost_rank: clubs.captain_boost_rank }).from(clubs).where(eq(clubs.id, clubId)),
    opts.sponsoringEnabled === false ? Promise.resolve([]) : getActivePendingEffects(db, clubId, "this_season"),
  ]);

  const sponsorDefBonus = seasonEffects
    .filter((effect) => effect.effect_type === "sponsor_defense_bonus")
    .reduce((sum, effect) => sum + Number((effect.payload as { delta?: number })?.delta ?? 0), 0);
  const squadPlayers = squad.map((player) => ({ ...player, player: { position: player.position, eligible_positions: player.eligible_positions } }));
  const starters = squad.filter((player) => !player.injured && player.current_zone !== "bench");
  const powers = calculateLineupPower(
    applyDefaultGivenKeeperToLineupPowerPlayers(
      starters.map((player) => ({
        id: player.id,
        chemistry_left: player.chemistry_left,
        chemistry_right: player.chemistry_right,
        current_stars: player.current_stars,
        current_zone: player.current_zone,
        lineup_slot: player.lineup_slot,
        position: player.position,
        positions: positionsOf(player),
      })),
      squadPlayers,
    ),
    staffEffects,
    readCaptain(captainRow),
  );
  return { DEF: powers.DEF.total + sponsorDefBonus, MID: powers.MID.total, ATT: powers.ATT.total };
}

function zoneIds(rows: Array<{ current_zone: string; id: string; lineup_slot: number | null }>, zone: TacticalZone | "GK") {
  return rows
    .filter((row) => row.current_zone === zone)
    .sort((a, b) => Number(a.lineup_slot ?? 999) - Number(b.lineup_slot ?? 999))
    .map((row) => row.id);
}

async function buildFixtureSide(
  db: Queryable,
  participant: Participant,
  cpuLineupId: string | null,
  opts: { lockedPowers?: Powers | null; suppressStaff?: boolean } = {},
): Promise<FixtureSideInput> {
  if (participant.kind === "cpu") {
    const [lineup] = await db.select().from(cpuLineups).where(eq(cpuLineups.id, cpuLineupId ?? ""));
    if (!lineup) {
      throw new Error(`CPU-Aufstellung für ${participant.display_name} fehlt.`);
    }
    return {
      canReceiveEvents: false,
      clubId: null,
      lineup: { ATT: [], DEF: [], GK: [], MID: [] },
      participantId: participant.id,
      // Superclub 2.0 stores the CPU strength with the fixture; classic games use the catalogue lineup.
      powers: opts.lockedPowers ?? { ATT: Number(lineup.att_stars), DEF: Number(lineup.def_stars), MID: Number(lineup.mid_stars) },
      zone_players: [],
    };
  }
  if (!participant.club_id) {
    throw new Error("Human participant without club.");
  }

  const [rows, staffEffects, [captainRow]] = await Promise.all([
    db
      .select({
        id: clubPlayers.id,
        custom_name: clubPlayers.custom_name,
        current_stars: clubPlayers.current_stars,
        current_zone: clubPlayers.current_zone,
        lineup_slot: clubPlayers.lineup_slot,
        attacker_archetype: players.attacker_archetype,
        chemistry_left: players.chemistry_left,
        chemistry_right: players.chemistry_right,
        defender_archetype: players.defender_archetype,
        display_name: players.display_name,
        position: players.position,
        eligible_positions: players.eligible_positions,
      })
      .from(clubPlayers)
      .innerJoin(players, eq(players.id, clubPlayers.player_id))
      .where(and(eq(clubPlayers.club_id, participant.club_id), ne(clubPlayers.current_zone, "bench"), eq(clubPlayers.injured, false)))
      .orderBy(asc(clubPlayers.lineup_slot)),
    (opts.suppressStaff ? Promise.resolve([]) : loadClubStaffEffects(db, participant.club_id)) as Promise<StaffEffectInput[]>,
    opts.suppressStaff
      ? Promise.resolve([])
      : db.select({ captain_club_player_id: clubs.captain_club_player_id, captain_boost_rank: clubs.captain_boost_rank }).from(clubs).where(eq(clubs.id, participant.club_id)),
  ]);

  const calculated = calculateLineupPower(
    rows.map((row) => ({
      id: row.id,
      chemistry_left: row.chemistry_left,
      chemistry_right: row.chemistry_right,
      current_stars: row.current_stars,
      current_zone: row.current_zone,
      lineup_slot: row.lineup_slot,
      position: row.position,
      positions: positionsOf(row),
    })),
    staffEffects,
    readCaptain(captainRow),
  );
  const powers = opts.lockedPowers ?? { ATT: calculated.ATT.total, DEF: calculated.DEF.total, MID: calculated.MID.total };

  return {
    canReceiveEvents: true,
    clubId: participant.club_id,
    lineup: { ATT: zoneIds(rows, "ATT"), DEF: zoneIds(rows, "DEF"), GK: zoneIds(rows, "GK"), MID: zoneIds(rows, "MID") },
    participantId: participant.id,
    powers: { ATT: powers.ATT, DEF: powers.DEF, MID: powers.MID },
    zone_players: rows
      .filter((row) => ["ATT", "DEF", "GK", "MID"].includes(row.current_zone))
      .map((row) => ({
        attacker_archetype: normalizeApplicablePlayerArchetype(row.attacker_archetype, row.position, row.eligible_positions),
        current_stars: Number(row.current_stars ?? 0),
        current_zone: row.current_zone as TacticalZone | "GK",
        defender_archetype: normalizeApplicablePlayerArchetype(row.defender_archetype, row.position, row.eligible_positions),
        display_name: getClubPlayerDisplayNameFromRow({ custom_name: row.custom_name, player: { display_name: row.display_name } }),
        id: row.id,
        lineup_slot: row.lineup_slot,
        position: row.position ?? null,
      })),
  };
}

async function loadLineupSnapshotPlayers(db: Queryable, clubId: string | null) {
  if (!clubId) {
    return [];
  }
  const rows = await db
    .select({
      custom_name: clubPlayers.custom_name,
      current_stars: clubPlayers.current_stars,
      current_zone: clubPlayers.current_zone,
      lineup_slot: clubPlayers.lineup_slot,
      attacker_archetype: players.attacker_archetype,
      defender_archetype: players.defender_archetype,
      display_name: players.display_name,
    })
    .from(clubPlayers)
    .innerJoin(players, eq(players.id, clubPlayers.player_id))
    .where(and(eq(clubPlayers.club_id, clubId), ne(clubPlayers.current_zone, "bench")))
    .orderBy(asc(clubPlayers.lineup_slot));
  return rows.map(({ attacker_archetype, defender_archetype, display_name, ...row }) => ({
    ...row,
    player: { attacker_archetype, defender_archetype, display_name },
  }));
}

async function buildLineupSnapshot(db: Queryable, participants: Participants) {
  const [home, away] = await Promise.all([
    loadLineupSnapshotPlayers(db, participants.home.club_id),
    loadLineupSnapshotPlayers(db, participants.away.club_id),
  ]);
  return { away: buildLineupSnapshotFromPlayers(away), home: buildLineupSnapshotFromPlayers(home) };
}

// ---------------------------------------------------------------------------
// Match events: news, injuries, game changers
// ---------------------------------------------------------------------------

async function writeMatchNews(
  db: Queryable,
  params: {
    gameId: string;
    fixtureId: string;
    clubId?: string | null;
    clubGameChangerId?: string | null;
    category: GameChangerCategory | "injury";
    headline: string;
    detail?: string;
  },
) {
  await db.insert(matchNews).values({
    game_id: params.gameId,
    fixture_id: params.fixtureId,
    club_id: params.clubId ?? null,
    club_game_changer_id: params.clubGameChangerId ?? null,
    category: params.category,
    headline: params.headline,
    detail: params.detail ?? null,
  });
}

async function applyFixtureInjuryEvent(
  db: Queryable,
  params: { userId: string; clubId: string; clubPlayerId: string; untilMatchday: number; fixtureId: string; gameId: string; zone: string },
) {
  const [club] = await db.select({ medical_center_level: clubs.medical_center_level }).from(clubs).where(eq(clubs.id, params.clubId));
  if (hasAutoMedicalCenter(club?.medical_center_level ?? 0)) {
    return;
  }

  await applyClubPlayerInjury(db, { clubId: params.clubId, clubPlayerId: params.clubPlayerId, untilMatchday: params.untilMatchday });
  await appendGameEvent(db, {
    gameId: params.gameId,
    type: "PLAYER_INJURED",
    actorClerkUserId: params.userId,
    payload: { clubId: params.clubId, clubPlayerId: params.clubPlayerId, currentZone: "bench", injured: true },
  });

  const [injured] = await db
    .select({ custom_name: clubPlayers.custom_name, display_name: players.display_name })
    .from(clubPlayers)
    .innerJoin(players, eq(players.id, clubPlayers.player_id))
    .where(eq(clubPlayers.id, params.clubPlayerId));
  await writeMatchNews(db, {
    gameId: params.gameId,
    fixtureId: params.fixtureId,
    clubId: params.clubId,
    category: "injury",
    headline: `Verletzung ${inZone(params.zone)}`,
    detail: injured
      ? `${getClubPlayerDisplayNameFromRow({ custom_name: injured.custom_name, player: { display_name: injured.display_name } })} verletzt`
      : undefined,
  });
}

/** Draws a weighted random card of the category and hands it to the club. */
async function assignRandomGameChanger(db: Queryable, clubId: string, seasonNumber: number, category: GameChangerCategory) {
  const cards = await db
    .select({
      id: gameChangerCards.id,
      effects: gameChangerCards.effects,
      display_name: gameChangerCards.display_name,
      description: gameChangerCards.description,
      draw_weight: gameChangerCards.draw_weight,
    })
    .from(gameChangerCards)
    .where(eq(gameChangerCards.category, category));
  if (cards.length === 0) {
    return null;
  }

  const pickedIndex = pickWeightedIndex(cards.map((card) => Math.max(1, Math.trunc(Number(card.draw_weight ?? 1)))));
  const card = cards[pickedIndex >= 0 ? pickedIndex : Math.floor(Math.random() * cards.length)];
  const [inserted] = await db
    .insert(clubGameChangers)
    .values({ club_id: clubId, game_changer_card_id: card.id, status: "resolved", season_number: seasonNumber })
    .returning({ id: clubGameChangers.id });
  return { card, clubGameChangerId: inserted.id };
}

/** Injuries and game changers rolled during a match. */
async function applyMatchEvents(
  db: Queryable,
  params: { events: MatchEventResult[]; fixture: FixtureRow; participants: Participants; seasonNumber: number; userId: string; withGameChangers: boolean },
) {
  const { fixture, participants, seasonNumber, userId } = params;
  for (const event of params.events) {
    if (event.event_type === "injury" && event.club_id) {
      await applyFixtureInjuryEvent(db, {
        userId,
        clubId: event.club_id,
        clubPlayerId: event.player_id,
        fixtureId: fixture.id,
        gameId: fixture.game_id,
        untilMatchday: Math.max(1, Math.trunc(fixture.matchday)) + 1,
        zone: event.zone,
      });
    }

    if (params.withGameChangers && event.event_type === "game_changer" && event.club_id) {
      const kind = event.participant_id === participants.home.id ? participants.home.kind : participants.away.kind;
      const categories: GameChangerCategory[] = ["good_news", "bad_news", "secret_weapon"];
      const category = kind === "cpu" ? "good_news" : categories[Math.floor(Math.random() * 3)];
      const drawn = await assignRandomGameChanger(db, event.club_id, seasonNumber, category);
      if (!drawn) continue;

      let details: string[] = [];
      if (category !== "secret_weapon") {
        const dispatched = await dispatchGameChangerEffects({
          db,
          clubId: event.club_id,
          clubGameChangerId: drawn.clubGameChangerId,
          effects: parseEffects(drawn.card.effects),
          emitCtx: { actorClerkUserId: userId, gameId: fixture.game_id },
          ctx: { fixtureId: fixture.id, matchday: fixture.matchday, seasonNumber },
        });
        details = dispatched.details;
      }
      await writeMatchNews(db, {
        gameId: fixture.game_id,
        fixtureId: fixture.id,
        clubId: event.club_id,
        clubGameChangerId: drawn.clubGameChangerId,
        category,
        headline: `Game Changer: ${drawn.card.display_name}`,
        detail: formatGameChangerNewsDetail(drawn.card.description, details),
      });
    }
  }
}

function getDoubleDiceEventsFromThird(third: ThirdResult, home: FixtureSideInput, away: FixtureSideInput) {
  const events = [];
  if (home.canReceiveEvents && third.home.dice[0] === third.home.dice[1]) {
    events.push({ participant_id: home.participantId, club_id: home.clubId, event_type: "game_changer", zone: third.home.zone, dice: third.home.dice, third_index: third.index });
  }
  if (away.canReceiveEvents && third.away.dice[0] === third.away.dice[1]) {
    events.push({ participant_id: away.participantId, club_id: away.clubId, event_type: "game_changer", zone: third.away.zone, dice: third.away.dice, third_index: third.index });
  }
  return events;
}

function scoreThirds(thirds: ThirdResult[], homeParticipantId: string, settings: Settings) {
  const scores = thirds.reduce(
    (total, third) => {
      if (!third.winner_participant_id) {
        total.home += 0.5;
        total.away += 0.5;
      } else if (third.winner_participant_id === homeParticipantId) {
        total.home += 1;
      } else {
        total.away += 1;
      }
      return total;
    },
    { away: 0, home: 0 },
  );
  const winner = scores.home === scores.away ? "draw" : scores.home > scores.away ? "home" : "away";
  return { scores, matchPoints: getMatchPoints(winner, getMatchPointsMode(settings)) };
}

/** Plays the third with the given priorThirds, applying pending zone modifiers. */
function playThird(params: {
  settings: Settings;
  partial: PartialResult;
  priorThirds: ThirdResult[];
  home: FixtureSideInput;
  away: FixtureSideInput;
  derbyDay: boolean;
  /** Team talks (Superclub 2.0); not a card effect, so a derby day does not cancel them. */
  extraModifiers?: ZoneModifier[];
}) {
  const index = (params.priorThirds.length + 1) as 1 | 2 | 3;
  const { homeZone, awayZone } = getThirdZones(index, params.priorThirds[0]?.winner_participant_id ?? null, params.home.participantId);
  const { active, updated } = applyAndKeepUnmatchedModifiers({ ...params.partial, thirds: params.priorThirds as unknown[] }, homeZone, awayZone);
  const modifiers = params.derbyDay
    ? active.filter((modifier) => !modifier.source_club_game_changer_id || modifier.source_club_game_changer_id === "pending_effect")
    : active;
  const { third, events } = resolveOneThird({
    archetypesEnabled: areArchetypesEnabled(params.settings),
    index,
    home: params.home,
    away: params.away,
    priorThirds: params.priorThirds,
    zoneModifiers: [...modifiers, ...(params.extraModifiers ?? [])],
  });
  return { index, third, events, partialAfter: updated };
}

async function notifySponsors(
  db: Queryable,
  settings: Settings,
  fixture: FixtureRow,
  participants: Participants,
  result: { homeMatchPoints: number; awayMatchPoints: number; homeThirdPoints: number; awayThirdPoints: number },
) {
  if (!isSponsoringEnabled(settings)) return;
  await notifySponsorFixtureComplete(db, {
    seasonNumber: fixture.season_number,
    homeClubId: participants.home.club_id,
    awayClubId: participants.away.club_id,
    homeKind: participants.home.kind,
    awayKind: participants.away.kind,
    ...result,
  });
}

// ---------------------------------------------------------------------------
// Standings and schedule
// ---------------------------------------------------------------------------

export async function rebuildSeasonStandings(db: Queryable, gameId: string, seasonNumber: number) {
  const [fixtureRows, participantRows] = await Promise.all([
    db
      .select({
        home_participant_id: fixtures.home_participant_id,
        away_participant_id: fixtures.away_participant_id,
        home_score: fixtures.home_score,
        away_score: fixtures.away_score,
        home_third_points: fixtures.home_third_points,
        away_third_points: fixtures.away_third_points,
        status: fixtures.status,
      })
      .from(fixtures)
      .where(and(eq(fixtures.game_id, gameId), eq(fixtures.season_number, seasonNumber))),
    db
      .select({ id: seasonParticipants.id, kind: seasonParticipants.kind, club_id: seasonParticipants.club_id })
      .from(seasonParticipants)
      .where(and(eq(seasonParticipants.game_id, gameId), eq(seasonParticipants.season_number, seasonNumber))),
  ]);

  const rows = new Map(
    participantRows.map((participant) => [
      participant.id,
      {
        draws: 0,
        fixture_points_against: 0,
        fixture_points_for: 0,
        game_id: gameId,
        losses: 0,
        manager_match_points: 0,
        match_points: 0,
        participant_id: participant.id,
        played: 0,
        rank: 1,
        season_number: seasonNumber,
        third_points_against: 0,
        third_points_for: 0,
        wins: 0,
      },
    ]),
  );
  const humanIds = new Set(participantRows.filter((p) => p.kind === "human").map((p) => p.id));

  for (const fixture of fixtureRows) {
    if (fixture.status !== "completed") continue;
    const home = rows.get(fixture.home_participant_id);
    const away = rows.get(fixture.away_participant_id);
    if (!home || !away) continue;

    const homeScore = Number(fixture.home_score ?? 0);
    const awayScore = Number(fixture.away_score ?? 0);
    const homeThirds = Number(fixture.home_third_points ?? 0);
    const awayThirds = Number(fixture.away_third_points ?? 0);
    home.played += 1;
    away.played += 1;
    home.match_points += homeScore;
    away.match_points += awayScore;
    if (humanIds.has(fixture.home_participant_id) && humanIds.has(fixture.away_participant_id)) {
      home.manager_match_points += homeScore;
      away.manager_match_points += awayScore;
    }
    home.third_points_for += homeThirds;
    home.third_points_against += awayThirds;
    away.third_points_for += awayThirds;
    away.third_points_against += homeThirds;
    home.fixture_points_for += homeScore;
    home.fixture_points_against += awayScore;
    away.fixture_points_for += awayScore;
    away.fixture_points_against += homeScore;
    if (homeScore === awayScore) {
      home.draws += 1;
      away.draws += 1;
    } else if (homeScore > awayScore) {
      home.wins += 1;
      away.losses += 1;
    } else {
      away.wins += 1;
      home.losses += 1;
    }
  }

  const sorted = [...rows.values()].sort((a, b) => {
    const pointsDiff = b.match_points - a.match_points;
    if (pointsDiff !== 0) return pointsDiff;
    const thirdDiff = b.third_points_for - b.third_points_against - (a.third_points_for - a.third_points_against);
    if (thirdDiff !== 0) return thirdDiff;
    return b.third_points_for - a.third_points_for;
  });
  if (sorted.length === 0) return;

  const now = new Date().toISOString();
  const upsertRows = sorted.map((row, index) => ({ ...row, rank: index + 1, updated_at: now }));
  for (const row of upsertRows) {
    const values = Object.fromEntries(
      Object.entries(row).filter(([key]) => key !== "game_id" && key !== "season_number" && key !== "participant_id"),
    );
    await db
      .insert(seasonStandings)
      .values(row)
      .onConflictDoUpdate({ target: [seasonStandings.game_id, seasonStandings.season_number, seasonStandings.participant_id], set: values });
  }

  for (const row of upsertRows) {
    const participant = participantRows.find((p) => p.id === row.participant_id);
    if (participant?.club_id && participant.kind === "human") {
      await db.update(clubs).set({ season_rank: row.rank }).where(eq(clubs.id, participant.club_id));
    }
  }
}

/** A manager's zone strength for the CPU league: the current lineup, but never less than the best eleven brings. */
async function loadManagerLeagueStrength(db: Queryable, clubId: string) {
  const [powers, squad] = await Promise.all([
    computeClubLockedPower(db, clubId, { sponsoringEnabled: false }),
    db.select({ stars: clubPlayers.current_stars }).from(clubPlayers).where(and(eq(clubPlayers.club_id, clubId), eq(clubPlayers.injured, false))),
  ]);
  const bestEleven = squad
    .map((player) => Number(player.stars))
    .sort((a, b) => b - a)
    .slice(0, 11)
    .reduce((sum, stars) => sum + stars, 0);
  return Math.max((powers.ATT + powers.DEF + powers.MID) / 3, bestEleven / 3);
}

/** Superclub 2.0: how strong each CPU team is this season, by participant id. */
async function rollLeagueCpuStrengths(db: Queryable, participants: Participant[], seasonNumber: number, random: () => number) {
  const managers = participants.filter((p) => p.kind === "human" && p.club_id);
  const strengths: number[] = [];
  for (const manager of managers) strengths.push(await loadManagerLeagueStrength(db, manager.club_id!));
  const cpuTeams = participants
    .filter((p) => p.kind === "cpu")
    .map((p) => ({ id: p.id, order: random() }))
    .sort((a, b) => a.order - b.order);
  const cpuStrengths = getLeagueCpuStrengths(strengths, seasonNumber, cpuTeams.length);
  return new Map(cpuTeams.map((team, index) => [team.id, cpuStrengths[index]]));
}

/** Creates participants, fixtures and standings for the current season (once). */
export async function ensureSeasonSchedule(db: Queryable, gameId: string, settings: Settings, random: () => number = Math.random) {
  const seasonNumber = Number(settings?.seasonNumber ?? 1);
  const [existing] = await db
    .select({ id: seasonParticipants.id })
    .from(seasonParticipants)
    .where(and(eq(seasonParticipants.game_id, gameId), eq(seasonParticipants.season_number, seasonNumber)))
    .limit(1);
  if (existing) {
    return;
  }

  const gameClubs = await db
    .select({ id: clubs.id, club_name: clubs.club_name })
    .from(clubs)
    .where(eq(clubs.game_id, gameId))
    .orderBy(asc(clubs.created_at));
  const requiredCpu = getRequiredCpuCount(gameClubs.length, getTargetLeagueSize(settings));
  const cpuPick = pickCpuTeamsForSeason(settings.cpu_team_ids, await getActiveCpuTeams(db), requiredCpu);
  if (!cpuPick.ok) {
    throw new Error(cpuPick.error);
  }

  const participants = (await db
    .insert(seasonParticipants)
    .values([
      ...gameClubs.map((club) => ({ club_id: club.id, cpu_team_id: null, display_name: club.club_name, game_id: gameId, kind: "human", season_number: seasonNumber })),
      ...cpuPick.teams.slice(0, requiredCpu).map((team) => ({
        club_id: null,
        cpu_team_id: team.id,
        display_name: team.display_name,
        game_id: gameId,
        kind: "cpu",
        season_number: seasonNumber,
      })),
    ])
    .returning(PARTICIPANT_COLUMNS)) as Participant[];

  const cpuTeamIds = [...new Set(participants.flatMap((p) => (p.cpu_team_id ? [p.cpu_team_id] : [])))];
  const lineups = cpuTeamIds.length
    ? await db.select({ id: cpuLineups.id, cpu_team_id: cpuLineups.cpu_team_id }).from(cpuLineups).where(inArray(cpuLineups.cpu_team_id, cpuTeamIds))
    : [];
  for (const participant of participants) {
    if (participant.cpu_team_id && !lineups.some((lineup) => lineup.cpu_team_id === participant.cpu_team_id)) {
      throw new Error(`CPU-Team ${participant.display_name} hat keine CPU-Aufstellungen.`);
    }
  }
  const pickLineup = (teamId: string) => {
    const options = lineups.filter((lineup) => lineup.cpu_team_id === teamId);
    return options[Math.floor(random() * options.length)]?.id ?? null;
  };

  const participantInputs: SeasonParticipant[] = participants.map((p) => ({ club_id: p.club_id, cpu_team_id: p.cpu_team_id, id: p.id, kind: p.kind, name: p.display_name }));
  const byId = new Map(participants.map((p) => [p.id, p]));
  const cpuStrengths = isSuperclub2(settings) ? await rollLeagueCpuStrengths(db, participants, seasonNumber, random) : null;
  const cpuPowers = (participantId: string) => {
    const strength = cpuStrengths?.get(participantId);
    return strength === undefined ? null : getLeagueCpuPowers(strength, random);
  };
  const fixtureRows = buildSeasonFixtures(participantInputs, getSeasonMode(settings)).map((fixture) => {
    const home = byId.get(fixture.home_participant_id);
    const away = byId.get(fixture.away_participant_id);
    const homePowers = cpuPowers(fixture.home_participant_id);
    const awayPowers = cpuPowers(fixture.away_participant_id);
    return {
      away_locked_def: awayPowers?.DEF ?? null,
      away_locked_mid: awayPowers?.MID ?? null,
      away_locked_att: awayPowers?.ATT ?? null,
      home_locked_def: homePowers?.DEF ?? null,
      home_locked_mid: homePowers?.MID ?? null,
      home_locked_att: homePowers?.ATT ?? null,
      away_cpu_lineup_id: away?.cpu_team_id ? pickLineup(away.cpu_team_id) : null,
      away_lineup_locked: away?.kind === "cpu",
      away_participant_id: fixture.away_participant_id,
      game_id: gameId,
      home_cpu_lineup_id: home?.cpu_team_id ? pickLineup(home.cpu_team_id) : null,
      home_lineup_locked: home?.kind === "cpu",
      home_participant_id: fixture.home_participant_id,
      matchday: fixture.matchday,
      season_number: seasonNumber,
    };
  });
  if (fixtureRows.length > 0) {
    await db.insert(fixtures).values(fixtureRows);
  }
  await db.insert(seasonStandings).values(participants.map((p, index) => ({ game_id: gameId, participant_id: p.id, rank: index + 1, season_number: seasonNumber })));
}

// ---------------------------------------------------------------------------
// Resolving whole fixtures (CPU matches, host resolve)
// ---------------------------------------------------------------------------

async function resolveFixtureAtOnce(
  db: Queryable,
  params: { fixture: FixtureRow; settings: Settings; participants: Participants; userId: string; batch?: boolean },
) {
  const { fixture, settings, participants, userId } = params;
  const { consumedIds, updatedPartial, staffDisabled } = await injectNextMatchEffects(db, {
    fixtureId: fixture.id,
    homeClubId: participants.home.club_id,
    awayClubId: participants.away.club_id,
    currentPartial: (fixture.partial_result ?? null) as PartialResult | null,
  });
  const [home, away] = await Promise.all([
    buildFixtureSide(db, participants.home, fixture.home_cpu_lineup_id, {
      suppressStaff: staffDisabled.home,
      lockedPowers: participants.home.kind === "cpu" ? getLockedPowers(fixture, "home") : null,
    }),
    buildFixtureSide(db, participants.away, fixture.away_cpu_lineup_id, {
      suppressStaff: staffDisabled.away,
      lockedPowers: participants.away.kind === "cpu" ? getLockedPowers(fixture, "away") : null,
    }),
  ]);
  const resolution = resolveFixture({
    archetypesEnabled: areArchetypesEnabled(settings),
    away,
    home,
    matchPointsMode: getMatchPointsMode(settings),
    zoneModifiers: updatedPartial.pending_modifiers ?? [],
  });

  const seasonNumber = Number(settings?.seasonNumber ?? 1);
  await applyMatchEvents(db, { events: resolution.events, fixture, participants, seasonNumber, userId, withGameChangers: true });

  const snapshot = await buildLineupSnapshot(db, participants);
  await db
    .update(fixtures)
    .set({
      away_score: resolution.away_match_points,
      away_third_points: resolution.away_third_points,
      completed_at: new Date().toISOString(),
      home_score: resolution.home_match_points,
      home_third_points: resolution.home_third_points,
      result: { ...resolution, lineup_snapshot: snapshot },
      status: "completed",
    })
    .where(eq(fixtures.id, fixture.id));

  await notifySponsors(db, settings, fixture, participants, {
    homeMatchPoints: resolution.home_match_points,
    awayMatchPoints: resolution.away_match_points,
    homeThirdPoints: resolution.home_third_points,
    awayThirdPoints: resolution.away_third_points,
  });
  await consumePendingEffects(db, consumedIds);
  if (!params.batch) {
    await healExpiredInjuriesForClubs(db, fixture.matchday, getFixtureParticipantClubIds(participants));
    await rebuildSeasonStandings(db, fixture.game_id, fixture.season_number);
  }
}

/** Resolves the pending CPU-vs-CPU fixtures of a matchday (or the season). */
export async function autoSimulateCpuOnlyFixtures(
  db: Queryable,
  params: { gameId: string; settings: Settings; userId: string; seasonNumber?: number; matchday?: number; maxFixtures?: number },
) {
  const seasonNumber = params.seasonNumber ?? Number(params.settings?.seasonNumber ?? 1);
  const pending = await db
    .select()
    .from(fixtures)
    .where(
      and(
        eq(fixtures.game_id, params.gameId),
        eq(fixtures.season_number, seasonNumber),
        ne(fixtures.status, "completed"),
        ...(params.matchday != null ? [eq(fixtures.matchday, params.matchday)] : []),
      ),
    )
    .orderBy(asc(fixtures.matchday))
    .limit(params.maxFixtures ?? 24);
  if (pending.length === 0) return;

  const participantRows = (await db
    .select(PARTICIPANT_COLUMNS)
    .from(seasonParticipants)
    .where(and(eq(seasonParticipants.game_id, params.gameId), eq(seasonParticipants.season_number, seasonNumber)))) as Participant[];
  const byId = new Map(participantRows.map((p) => [p.id, p]));

  let resolved = 0;
  for (const fixture of pending) {
    const home = byId.get(fixture.home_participant_id);
    const away = byId.get(fixture.away_participant_id);
    if (home?.kind === "cpu" && away?.kind === "cpu") {
      await resolveFixtureAtOnce(db, { fixture, settings: params.settings, participants: { home, away }, userId: params.userId, batch: true });
      resolved += 1;
    }
  }
  if (resolved > 0) {
    await rebuildSeasonStandings(db, params.gameId, seasonNumber);
  }
}

// ---------------------------------------------------------------------------
// Player actions
// ---------------------------------------------------------------------------

export type LineupItem = { club_player_id: string; slot: number; zone: "ATT" | "DEF" | "GK" | "MID" };
export type SaveLineupResult = { ok: true } | { ok: false; error?: "locked" | "unavailable" | "incomplete" };

/** Parses the lineup editor's JSON; drops duplicates, placeholders and invalid slots. */
export function parseLineupPayload(value: string): LineupItem[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  const used = new Set<string>();
  const validZones = new Set(["ATT", "DEF", "GK", "MID"]);
  const items: LineupItem[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const clubPlayerId = "club_player_id" in item ? String(item.club_player_id) : "";
    const zone = "zone" in item ? String(item.zone) : "";
    const slot = "slot" in item ? Number(item.slot) : Number.NaN;
    if (!clubPlayerId || clubPlayerId.startsWith("default-") || used.has(clubPlayerId)) continue;
    if (!validZones.has(zone) || !Number.isInteger(slot) || slot < 1 || slot > 11) continue;
    used.add(clubPlayerId);
    items.push({ club_player_id: clubPlayerId, slot, zone: zone as LineupItem["zone"] });
  }
  return items;
}

export async function saveLineup(db: Database, params: { gameId: string; userId: string; lineup: LineupItem[] }): Promise<SaveLineupResult> {
  const { gameId, userId, lineup } = params;

  return withGameTx(db, gameId, async (tx): Promise<SaveLineupResult> => {
    const { game, ownClub } = await loadGameClubContext(tx, gameId, userId);
    const seasonNumber = Number(game.settings?.seasonNumber ?? 1);
    const nextMatch = await getActivePendingEffects(tx, ownClub.id, "next_match");
    if (nextMatch.some((effect) => effect.effect_type === "next_match_lineup_locked")) {
      return { ok: false, error: "locked" };
    }

    const owned = await tx
      .select({
        id: clubPlayers.id,
        current_zone: clubPlayers.current_zone,
        injured: clubPlayers.injured,
        unavailable_until_season: clubPlayers.unavailable_until_season,
        position: players.position,
        eligible_positions: players.eligible_positions,
      })
      .from(clubPlayers)
      .innerJoin(players, eq(players.id, clubPlayers.player_id))
      .where(eq(clubPlayers.club_id, ownClub.id));
    const blocked = new Set(owned.filter((row) => row.injured || isPlayerUnavailableForSeason(seasonNumber, row.unavailable_until_season)).map((row) => row.id));
    if (lineup.some((item) => blocked.has(item.club_player_id))) {
      return { ok: false, error: "unavailable" };
    }

    const squad = owned.map((row) => ({ ...row, player: { position: row.position, eligible_positions: row.eligible_positions } }));
    if (getLineupValidationAfterSave(squad, lineup, { shouldUseDefaultGivenKeeper }).hasIncompleteLineup) {
      return { ok: false, error: "incomplete" };
    }

    const byId = new Map(lineup.map((item) => [item.club_player_id, item]));
    for (const row of owned) {
      const item = byId.get(row.id);
      await tx
        .update(clubPlayers)
        .set({ current_zone: item?.zone ?? "bench", lineup_slot: item?.slot ?? null })
        .where(and(eq(clubPlayers.id, row.id), eq(clubPlayers.club_id, ownClub.id)));
    }

    await touchGameSave(tx, gameId, userId);
    await appendGameEvent(tx, {
      gameId,
      type: "LINEUP_SAVED",
      actorClerkUserId: userId,
      payload: {
        assignments: lineup.map((item) => ({ clubPlayerId: item.club_player_id, slot: item.slot, zone: item.zone })),
        clubId: ownClub.id,
      },
    });
    return { ok: true };
  });
}

/** Assigns (or, with null, clears) the club captain. */
export async function setCaptain(db: Database, params: { gameId: string; userId: string; clubPlayerId: string | null }): Promise<boolean> {
  const { gameId, userId, clubPlayerId } = params;

  return withGameTx(db, gameId, async (tx) => {
    const { ownClub } = await loadGameClubContext(tx, gameId, userId);
    if (clubPlayerId) {
      const [owned] = await tx
        .select({ id: clubPlayers.id })
        .from(clubPlayers)
        .where(and(eq(clubPlayers.id, clubPlayerId), eq(clubPlayers.club_id, ownClub.id)));
      if (!owned) return false;
    }
    await tx.update(clubs).set({ captain_club_player_id: clubPlayerId }).where(eq(clubs.id, ownClub.id));
    await touchGameSave(tx, gameId, userId);
    return true;
  });
}

export async function lockFixtureLineup(
  db: Database,
  params: { gameId: string; userId: string; fixtureId: string; force: boolean },
): Promise<boolean> {
  const { gameId, userId, fixtureId, force } = params;

  return withGameTx(db, gameId, async (tx) => {
    const { game, ownClub } = await loadGameClubContext(tx, gameId, userId);
    const fixture = await loadFixture(tx, fixtureId, gameId);
    if (!isMatchPhase(game.phase) || !fixture || fixture.status === "completed") return false;
    const side = sideOf(await loadParticipants(tx, fixture), ownClub.id);
    if (!side) return false;
    // Between two thirds (Superclub 2.0) a confirmed lineup stays as it is.
    if (fixture.match_state === "in_progress" && (side === "home" ? fixture.home_lineup_locked : fixture.away_lineup_locked)) return false;

    const squad = await tx
      .select({ current_zone: clubPlayers.current_zone, injured: clubPlayers.injured, position: players.position, eligible_positions: players.eligible_positions })
      .from(clubPlayers)
      .innerJoin(players, eq(players.id, clubPlayers.player_id))
      .where(eq(clubPlayers.club_id, ownClub.id));
    const squadPlayers = squad.map((row) => ({ ...row, player: { position: row.position, eligible_positions: row.eligible_positions } }));
    const validation = getLineupLockValidation(squadPlayers, {
      implicitDefaultGoalkeeper: shouldUseDefaultGivenKeeper({ lineupPlayers: squadPlayers, squadPlayers }),
    });
    if ((validation.hasIncompleteLineup || validation.hasInjuredInLineup) && !force) {
      return false;
    }

    const nextMatch = await getActivePendingEffects(tx, ownClub.id, "next_match");
    const powers = await computeClubLockedPower(tx, ownClub.id, {
      sponsoringEnabled: isSponsoringEnabled(game.settings),
      staffDisabled: nextMatch.some((effect) => effect.effect_type === "next_match_staff_disabled"),
    });
    const patch =
      side === "home"
        ? { home_lineup_locked: true, home_locked_att: powers.ATT, home_locked_def: powers.DEF, home_locked_mid: powers.MID }
        : { away_lineup_locked: true, away_locked_att: powers.ATT, away_locked_def: powers.DEF, away_locked_mid: powers.MID };
    await tx.update(fixtures).set(patch).where(eq(fixtures.id, fixture.id));

    await touchGameSave(tx, gameId, userId);
    await appendGameEvent(tx, {
      gameId,
      type: "LINEUP_LOCKED",
      actorClerkUserId: userId,
      payload: { clubId: ownClub.id, fixturePatch: patch, fixtureId, lockedAtt: powers.ATT, lockedDef: powers.DEF, lockedMid: powers.MID, powers, side },
    });
    return true;
  });
}

/**
 * Resolves a whole fixture at once: a manager against a CPU team, or the host for
 * CPU-only and manager-vs-manager fixtures. Then the matchday's CPU fixtures follow.
 */
export async function resolveFixtureByUser(db: Database, params: { gameId: string; userId: string; fixtureId: string }): Promise<boolean> {
  const { gameId, userId, fixtureId } = params;

  return withGameTx(db, gameId, async (tx) => {
    const { game, ownClub } = await loadGameClubContext(tx, gameId, userId);
    const fixture = await loadFixture(tx, fixtureId, gameId);
    if (!isMatchPhase(game.phase) || !fixture || fixture.status === "completed") return false;

    const participants = await loadParticipants(tx, fixture);
    const homeHuman = participants.home.kind === "human";
    const awayHuman = participants.away.kind === "human";
    const isHost = game.host_clerk_user_id === userId;
    const allowed =
      (sideOf(participants, ownClub.id) && (!homeHuman || !awayHuman)) || (!homeHuman && !awayHuman && isHost) || (homeHuman && awayHuman && isHost);
    if (!allowed || (homeHuman && !fixture.home_lineup_locked) || (awayHuman && !fixture.away_lineup_locked)) {
      return false;
    }

    // Stopped for the team talks: the host only finishes the last third, with the talks given so far.
    if (homeHuman && awayHuman && fixture.match_state === "in_progress") {
      await playDuelThirds(tx, { gameId, userId, game, fixture, participants }, 3, { home: fixture.home_talk, away: fixture.away_talk });
      return true;
    }

    await resolveFixtureAtOnce(tx, { fixture, settings: game.settings, participants, userId });
    await autoSimulateCpuOnlyFixtures(tx, { gameId, settings: game.settings, userId, matchday: fixture.matchday, seasonNumber: fixture.season_number });
    await touchGameSave(tx, gameId, userId);
    await appendGameEvent(tx, { gameId, type: "MATCH_SIMULATED", actorClerkUserId: userId, payload: { fixtureId } });
    return true;
  });
}

/** Host: creates the season schedule if it does not exist yet. */
export async function initializeSeasonSchedule(db: Database, params: { gameId: string; userId: string }): Promise<boolean> {
  const { gameId, userId } = params;

  return withGameTx(db, gameId, async (tx) => {
    const { game } = await loadGameClubContext(tx, gameId, userId);
    if (game.host_clerk_user_id !== userId || !isMatchPhase(game.phase)) return false;
    await ensureSeasonSchedule(tx, gameId, game.settings);
    await touchGameSave(tx, gameId, userId);
    return true;
  });
}

type DuelContext = { gameId: string; userId: string; game: LobbyGame; fixture: FixtureRow; participants: Participants };

/**
 * Plays the open thirds of a manager duel up to `untilThird`. After the last one the
 * result is saved and the matchday's CPU fixtures are simulated.
 */
async function playDuelThirds(tx: Queryable, context: DuelContext, untilThird: 2 | 3, talks: { home: string | null; away: string | null }) {
  const { gameId, userId, game, fixture, participants } = context;
  const fixtureId = fixture.id;
  const derbyDay = fixture.derby_day;
  const [home, away] = await Promise.all([
    buildFixtureSide(tx, participants.home, fixture.home_cpu_lineup_id, { suppressStaff: derbyDay, lockedPowers: getLockedPowers(fixture, "home") }),
    buildFixtureSide(tx, participants.away, fixture.away_cpu_lineup_id, { suppressStaff: derbyDay, lockedPowers: getLockedPowers(fixture, "away") }),
  ]);

  let partial = (fixture.partial_result ?? { thirds: [], pending_modifiers: [] }) as PartialResult;
  if (fixture.match_state === "scheduled") {
    const { updatedPartial, consumedIds } = await injectNextMatchEffects(tx, {
      fixtureId,
      homeClubId: participants.home.club_id,
      awayClubId: participants.away.club_id,
      currentPartial: partial,
    });
    for (const modifier of updatedPartial.pending_modifiers) {
      modifier.source_club_game_changer_id ||= "pending_effect";
    }
    partial = updatedPartial;
    await consumePendingEffects(tx, consumedIds);
  }

  const seasonNumber = Number(game.settings?.seasonNumber ?? 1);
  const thirds = ((partial.thirds ?? []) as unknown as ThirdResult[]).slice();
  const roundEvents: MatchEventResult[] = [];
  while (thirds.length < untilThird) {
    const isLast = thirds.length === 2;
    const talkModifiers = isLast
      ? buildTalkModifiers(talks.home, talks.away, getThirdZones(3, thirds[0]?.winner_participant_id ?? null, participants.home.id))
      : [];
    const played = playThird({ settings: game.settings, partial, priorThirds: thirds, home, away, derbyDay, extraModifiers: talkModifiers });
    thirds.push(played.third);
    roundEvents.push(...played.events);
    partial = { ...played.partialAfter, thirds: thirds as unknown[] };
    await applyMatchEvents(tx, { events: played.events, fixture, participants, seasonNumber, userId, withGameChangers: true });
  }

  if (untilThird < 3) {
    const fixturePatch = {
      current_third: untilThird + 1,
      match_state: "in_progress",
      partial_result: { ...partial, thirds: thirds as unknown[] },
      home_ready_for_next_third: false,
      away_ready_for_next_third: false,
    };
    await tx.update(fixtures).set(fixturePatch).where(eq(fixtures.id, fixture.id));
    await touchGameSave(tx, gameId, userId);
    await appendGameEvent(tx, { gameId, type: "SAVE_UPDATED", actorClerkUserId: userId, payload: {} });
    return;
  }

  const { scores, matchPoints } = scoreThirds(thirds, participants.home.id, game.settings);
  const fixturePatch = {
    away_ready_for_next_third: false,
    away_score: matchPoints.away,
    away_third_points: scores.away,
    completed_at: new Date().toISOString(),
    current_third: 3,
    home_ready_for_next_third: false,
    home_score: matchPoints.home,
    home_third_points: scores.home,
    match_state: "completed",
    partial_result: { ...partial, thirds: thirds as unknown[] },
    result: {
      thirds,
      events: thirds.flatMap((third) => getDoubleDiceEventsFromThird(third, home, away)),
      home_match_points: matchPoints.home,
      away_match_points: matchPoints.away,
      lineup_snapshot: await buildLineupSnapshot(tx, participants),
      ...(talks.home || talks.away ? { talks } : {}),
    },
    status: "completed",
  };
  await tx.update(fixtures).set(fixturePatch).where(eq(fixtures.id, fixture.id));

  await notifySponsors(tx, game.settings, fixture, participants, {
    homeMatchPoints: matchPoints.home,
    awayMatchPoints: matchPoints.away,
    homeThirdPoints: scores.home,
    awayThirdPoints: scores.away,
  });
  await healExpiredInjuriesForClubs(tx, fixture.matchday, getFixtureParticipantClubIds(participants));
  await rebuildSeasonStandings(tx, gameId, fixture.season_number);
  await autoSimulateCpuOnlyFixtures(tx, { gameId, settings: game.settings, userId, matchday: fixture.matchday, seasonNumber: fixture.season_number });
  await touchGameSave(tx, gameId, userId);
  await appendGameEvent(tx, {
    gameId,
    type: "MATCH_RESOLVED",
    actorClerkUserId: userId,
    payload: { events: roundEvents, fixtureId, fixturePatch, needsRefetch: true, thirds },
  });
}

/** Superclub 2.0: manager duels stop before the last third for the team talks. */
function hasTeamTalk(settings: Settings, participants: Participants) {
  return isSuperclub2(settings) && participants.home.kind === "human" && participants.away.kind === "human";
}

/**
 * A manager is ready for the match. When both are, all remaining thirds are played.
 * In Superclub 2.0 the duel stops after two thirds; both managers then answer once
 * more with a hidden team talk before the last third.
 */
export async function markReadyForNextThird(
  db: Database,
  params: { gameId: string; userId: string; fixtureId: string; talk?: TeamTalkId | string | null },
): Promise<boolean> {
  const { gameId, userId, fixtureId } = params;

  return withGameTx(db, gameId, async (tx) => {
    const { game, ownClub } = await loadGameClubContext(tx, gameId, userId);
    const fixture = await loadFixture(tx, fixtureId, gameId);
    if (!isMatchPhase(game.phase) || !fixture || fixture.status === "completed") return false;
    if (fixture.match_state !== "scheduled" && fixture.match_state !== "in_progress") return false;
    if (fixture.match_state === "scheduled" && (!fixture.home_lineup_locked || !fixture.away_lineup_locked)) return false;

    const participants = await loadParticipants(tx, fixture);
    const side = sideOf(participants, ownClub.id);
    if (!side) return false;

    const talkDuel = hasTeamTalk(game.settings, participants);
    const talkOpen = talkDuel && fixture.match_state === "in_progress";
    if (talkOpen && !isTeamTalk(params.talk)) return false;

    const readyField = side === "home" ? "home_ready_for_next_third" : "away_ready_for_next_third";
    const ownReady = side === "home" ? fixture.home_ready_for_next_third : fixture.away_ready_for_next_third;
    const otherReady = side === "home" ? fixture.away_ready_for_next_third : fixture.home_ready_for_next_third;
    if (ownReady && !otherReady) return false; // repeated click, nothing changes

    const talks = { home: fixture.home_talk, away: fixture.away_talk };
    if (talkOpen) {
      talks[side] = params.talk as string;
      await tx.update(fixtures).set(side === "home" ? { home_talk: talks.home } : { away_talk: talks.away }).where(eq(fixtures.id, fixture.id));
    }

    if (!otherReady) {
      await tx.update(fixtures).set({ [readyField]: true }).where(eq(fixtures.id, fixture.id));
      await touchGameSave(tx, gameId, userId);
      // The talk itself stays out of the event: the opponent must not see it.
      await appendGameEvent(tx, {
        gameId,
        type: "MATCH_THIRD_READY_CHANGED",
        actorClerkUserId: userId,
        payload: { fixtureId, fixturePatch: { [readyField]: true }, side },
      });
      return true;
    }

    const untilThird = talkDuel && fixture.match_state === "scheduled" ? 2 : 3;
    await playDuelThirds(tx, { gameId, userId, game, fixture, participants }, untilThird, talks);
    return true;
  });
}

async function loadOwnSecretWeapon(db: Queryable, clubGameChangerId: string, clubId: string) {
  const [row] = await db
    .select({
      id: clubGameChangers.id,
      used_at: clubGameChangers.used_at,
      category: gameChangerCards.category,
      effects: gameChangerCards.effects,
      display_name: gameChangerCards.display_name,
      description: gameChangerCards.description,
    })
    .from(clubGameChangers)
    .innerJoin(gameChangerCards, eq(gameChangerCards.id, clubGameChangers.game_changer_card_id))
    .where(and(eq(clubGameChangers.id, clubGameChangerId), eq(clubGameChangers.club_id, clubId)));
  return row && row.used_at === null && row.category === "secret_weapon" ? row : null;
}

/** Legacy Secret Weapon: buffers zone modifiers for the coming thirds (one per match). */
export async function playSecretWeapon(
  db: Database,
  params: { gameId: string; userId: string; fixtureId: string; clubGameChangerId: string },
): Promise<boolean> {
  const { gameId, userId, fixtureId, clubGameChangerId } = params;

  return withGameTx(db, gameId, async (tx) => {
    const { ownClub } = await loadGameClubContext(tx, gameId, userId);
    const card = await loadOwnSecretWeapon(tx, clubGameChangerId, ownClub.id);
    const fixture = await loadFixture(tx, fixtureId, gameId);
    if (!card || !fixture || (fixture.match_state !== "in_progress" && fixture.match_state !== "scheduled")) return false;

    const [alreadyPlayed] = await tx
      .select({ id: clubGameChangers.id })
      .from(clubGameChangers)
      .where(and(eq(clubGameChangers.club_id, ownClub.id), eq(clubGameChangers.fixture_id, fixtureId)))
      .limit(1);
    if (alreadyPlayed) return false;

    const forSide = sideOf(await loadParticipants(tx, fixture), ownClub.id) === "home" ? "home" : "away";
    const updatedPartial = mergeModifiersIntoPartialResult(
      (fixture.partial_result ?? { thirds: [], pending_modifiers: [] }) as PartialResult,
      buildZoneModifiers(card.id, forSide, parseEffects(card.effects)),
    );
    await tx.update(fixtures).set({ partial_result: updatedPartial }).where(eq(fixtures.id, fixtureId));
    await tx
      .update(clubGameChangers)
      .set({ used_at: new Date().toISOString(), fixture_id: fixtureId, applied_third: fixture.current_third })
      .where(eq(clubGameChangers.id, clubGameChangerId));
    await writeMatchNews(tx, {
      gameId,
      fixtureId,
      clubId: ownClub.id,
      clubGameChangerId,
      category: "secret_weapon",
      headline: `Geheimwaffe eingesetzt: ${card.display_name}`,
      detail: card.description || undefined,
    });
    await touchGameSave(tx, gameId, userId);
    await appendGameEvent(tx, {
      gameId,
      type: "SECRET_WEAPON_PLAYED",
      actorClerkUserId: userId,
      payload: { clubGameChangerId, clubId: ownClub.id, fixtureId, fixturePatch: { partial_result: updatedPartial }, needsRefetch: true },
    });
    return true;
  });
}

export type MatchCardResult = { ok: true; view: "matchday" | "lineup" } | { ok: false };

/**
 * Plays an active match card before, during or after the match (one per window and
 * match): zone boost, man marking, captain change, lineup reopen, opponent injury,
 * derby day, VAR reroll, injury heal or the retroactive win attempt.
 */
export async function playMatchCard(
  db: Database,
  params: {
    gameId: string;
    userId: string;
    fixtureId: string;
    clubGameChangerId: string;
    playWindow: string;
    choice: Record<string, unknown>;
    random?: () => number;
  },
): Promise<MatchCardResult> {
  const { gameId, userId, fixtureId, clubGameChangerId, playWindow, choice, random = Math.random } = params;
  const rejected: MatchCardResult = { ok: false };

  return withGameTx(db, gameId, async (tx): Promise<MatchCardResult> => {
    const { game, ownClub } = await loadGameClubContext(tx, gameId, userId);
    const card = await loadOwnSecretWeapon(tx, clubGameChangerId, ownClub.id);
    const fixture = await loadFixture(tx, fixtureId, gameId);
    if (!card || !fixture) return rejected;

    const participants = await loadParticipants(tx, fixture);
    const forSide = participants.home.club_id === ownClub.id ? "home" : "away";
    const opponent = forSide === "home" ? participants.away : participants.home;
    const bothLocked = fixture.home_lineup_locked && fixture.away_lineup_locked;
    const windowValid =
      (playWindow === "before_match" && fixture.match_state === "scheduled" && bothLocked) ||
      (playWindow === "during_match" &&
        (fixture.match_state === "in_progress" || (fixture.match_state === "scheduled" && bothLocked) || fixture.match_state === "completed")) ||
      (playWindow === "after_match" && fixture.match_state === "completed");
    if (!windowValid) return rejected;

    const played = await tx
      .select({ applied_window: clubGameChangers.applied_window })
      .from(clubGameChangers)
      .where(and(eq(clubGameChangers.club_id, ownClub.id), eq(clubGameChangers.fixture_id, fixtureId)));
    if (played.some((row) => (row.applied_window ?? "") === playWindow)) return rejected;

    const effects = parseEffects(card.effects);
    const partial = (fixture.partial_result ?? { thirds: [], pending_modifiers: [] }) as PartialResult;
    const markUsed = () =>
      tx
        .update(clubGameChangers)
        .set({ used_at: new Date().toISOString(), fixture_id: fixtureId, applied_third: fixture.current_third, applied_window: playWindow })
        .where(eq(clubGameChangers.id, clubGameChangerId));
    const news = (headline: string) =>
      writeMatchNews(tx, { gameId, fixtureId, clubId: ownClub.id, clubGameChangerId, category: "secret_weapon", headline, detail: card.description || undefined });
    const playerName = (row: { custom_name: string | null; display_name: string }) =>
      getClubPlayerDisplayNameFromRow({ custom_name: row.custom_name, player: { display_name: row.display_name } });
    const findPlayer = async (clubPlayerId: string, clubId: string, injured?: boolean) => {
      const [row] = await tx
        .select({ id: clubPlayers.id, current_stars: clubPlayers.current_stars, custom_name: clubPlayers.custom_name, display_name: players.display_name })
        .from(clubPlayers)
        .innerJoin(players, eq(players.id, clubPlayers.player_id))
        .where(
          and(
            eq(clubPlayers.id, clubPlayerId),
            eq(clubPlayers.club_id, clubId),
            ...(injured === undefined ? [] : [eq(clubPlayers.injured, injured)]),
          ),
        );
      return row;
    };

    let view: "matchday" | "lineup" = "matchday";
    for (const effect of effects) {
      switch (effect.type) {
        case "match_zone_boost":
        case "man_marking": {
          const payload: MatchCardModifierPayload = {};
          if (effect.type === "match_zone_boost" && effect.choice === "zone") {
            const zone = String(choice.zone ?? "");
            if (zone !== "ATT" && zone !== "MID" && zone !== "DEF") return rejected;
            payload.zone = zone;
          }
          if (effect.type === "man_marking") {
            const defender = await findPlayer(String(choice.club_player_id ?? ""), ownClub.id);
            if (!defender) return rejected;
            payload.defender_stars = Number(defender.current_stars);
          }
          const updatedPartial = mergeModifiersIntoPartialResult(partial, buildZoneModifiers(card.id, forSide, effects, payload));
          await tx.update(fixtures).set({ partial_result: updatedPartial }).where(eq(fixtures.id, fixtureId));
          await markUsed();
          await news(`Geheimwaffe eingesetzt: ${card.display_name}`);
          break;
        }

        case "captain_reassign": {
          const captain = await findPlayer(String(choice.club_player_id ?? ""), ownClub.id);
          if (!captain) return rejected;
          await tx.update(clubs).set({ captain_club_player_id: captain.id }).where(eq(clubs.id, ownClub.id));
          // The boost moves with the captain; Derby Day disables staff and captain.
          const powers = await computeClubLockedPower(tx, ownClub.id, {
            sponsoringEnabled: isSponsoringEnabled(game.settings),
            staffDisabled: fixture.derby_day,
          });
          await tx
            .update(fixtures)
            .set(
              forSide === "home"
                ? { home_locked_def: powers.DEF, home_locked_mid: powers.MID, home_locked_att: powers.ATT }
                : { away_locked_def: powers.DEF, away_locked_mid: powers.MID, away_locked_att: powers.ATT },
            )
            .where(eq(fixtures.id, fixtureId));
          await markUsed();
          await news(`Captain-Wechsel: ${playerName(captain)} ist neuer Captain`);
          break;
        }

        case "lineup_reopen": {
          await tx
            .update(fixtures)
            .set(forSide === "home" ? { home_lineup_locked: false } : { away_lineup_locked: false })
            .where(eq(fixtures.id, fixtureId));
          await markUsed();
          await news(`Plan B: Aufstellung wieder geoeffnet`);
          view = "lineup";
          break;
        }

        case "injure_opponent": {
          const opponentClubId = opponent.club_id;
          if (!opponentClubId) return rejected;
          const targetId = String(choice.club_player_id ?? "");
          let victim = targetId ? await findPlayer(targetId, opponentClubId, false) : undefined;
          if (!targetId) {
            // No client choice (hidden roster): a random fit opponent starter.
            const pool = await tx
              .select({ id: clubPlayers.id, current_stars: clubPlayers.current_stars, custom_name: clubPlayers.custom_name, display_name: players.display_name })
              .from(clubPlayers)
              .innerJoin(players, eq(players.id, clubPlayers.player_id))
              .where(and(eq(clubPlayers.club_id, opponentClubId), eq(clubPlayers.injured, false), ne(clubPlayers.current_zone, "bench")));
            victim = pool[Math.floor(random() * pool.length)];
          }
          if (!victim) return rejected;
          await applyClubPlayerInjury(tx, {
            clubId: opponentClubId,
            clubPlayerId: victim.id,
            untilMatchday: effect.duration === "season" ? -1 : Math.max(1, Math.trunc(fixture.matchday)) + 1,
          });
          await appendGameEvent(tx, {
            gameId,
            type: "PLAYER_INJURED",
            actorClerkUserId: userId,
            payload: { clubId: opponentClubId, clubPlayerId: victim.id, currentZone: "bench", injured: true },
          });
          // The opponent must react: their lineup opens again.
          await tx
            .update(fixtures)
            .set(forSide === "home" ? { away_lineup_locked: false } : { home_lineup_locked: false })
            .where(eq(fixtures.id, fixtureId));
          await markUsed();
          await news(`Dirty Tackle: ${playerName(victim)} verletzt`);
          break;
        }

        case "derby_day": {
          await tx.update(fixtures).set({ derby_day: true }).where(eq(fixtures.id, fixtureId));
          await markUsed();
          await news(`Derby Day! Alle Zusatzeffekte fallen weg`);
          break;
        }

        case "heal_injury_choice": {
          const patient = await findPlayer(String(choice.club_player_id ?? ""), ownClub.id, true);
          if (!patient) return rejected;
          await tx.update(clubPlayers).set({ injured: false, injured_until_matchday: null }).where(eq(clubPlayers.id, patient.id));
          await markUsed();
          await news(`Magic Ice Spray: ${playerName(patient)} geheilt`);
          break;
        }

        case "var_reroll": {
          const completed = fixture.match_state === "completed";
          const resultThirds = (fixture.result as { thirds?: unknown[] } | null)?.thirds;
          const existing = (completed && Array.isArray(resultThirds) ? resultThirds : (partial.thirds ?? [])) as unknown as ThirdResult[];
          if (existing.length === 0) return rejected;

          const priorThirds = existing.slice(0, -1);
          const [home, away] = await Promise.all([
            buildFixtureSide(tx, participants.home, fixture.home_cpu_lineup_id, { suppressStaff: fixture.derby_day, lockedPowers: getLockedPowers(fixture, "home") }),
            buildFixtureSide(tx, participants.away, fixture.away_cpu_lineup_id, { suppressStaff: fixture.derby_day, lockedPowers: getLockedPowers(fixture, "away") }),
          ]);
          const talks = { home: fixture.home_talk, away: fixture.away_talk };
          const talkModifiers =
            priorThirds.length === 2
              ? buildTalkModifiers(talks.home, talks.away, getThirdZones(3, priorThirds[0]?.winner_participant_id ?? null, participants.home.id))
              : [];
          const replay = playThird({ settings: game.settings, partial, priorThirds, home, away, derbyDay: fixture.derby_day, extraModifiers: talkModifiers });
          const thirds = [...priorThirds, replay.third];
          await applyMatchEvents(tx, {
            events: replay.events,
            fixture,
            participants,
            seasonNumber: fixture.season_number,
            userId,
            withGameChangers: false,
          });

          if (!completed && thirds.length < 3) {
            // Stopped before the last third: only the rolled third changes, the match goes on.
            await tx
              .update(fixtures)
              .set({ partial_result: { ...replay.partialAfter, thirds: thirds as unknown[] } })
              .where(eq(fixtures.id, fixtureId));
            await markUsed();
            await news(`VAR: Drittel ${replay.index} wurde neu gewürfelt`);
            break;
          }

          const { scores, matchPoints } = scoreThirds(thirds, participants.home.id, game.settings);
          const snapshot =
            completed && fixture.result ? ((fixture.result as { lineup_snapshot?: unknown }).lineup_snapshot ?? null) : await buildLineupSnapshot(tx, participants);
          await tx
            .update(fixtures)
            .set({
              away_ready_for_next_third: false,
              away_score: matchPoints.away,
              away_third_points: scores.away,
              current_third: 3,
              home_ready_for_next_third: false,
              home_score: matchPoints.home,
              home_third_points: scores.home,
              match_state: "completed",
              partial_result: { ...replay.partialAfter, thirds: thirds as unknown[] },
              result: {
                thirds,
                events: thirds.flatMap((third) => getDoubleDiceEventsFromThird(third, home, away)),
                home_match_points: matchPoints.home,
                away_match_points: matchPoints.away,
                lineup_snapshot: snapshot,
                ...(talks.home || talks.away ? { talks } : {}),
              },
              status: "completed",
            })
            .where(eq(fixtures.id, fixtureId));
          if (completed) {
            await rebuildSeasonStandings(tx, gameId, fixture.season_number);
          }
          await markUsed();
          await news(`VAR: Drittel ${replay.index} wurde neu gewürfelt`);
          break;
        }

        case "retroactive_win_attempt": {
          if (fixture.retro_win_used) return rejected;
          const ownPoints = Number((forSide === "home" ? fixture.home_score : fixture.away_score) ?? 0);
          const oppPoints = Number((forSide === "home" ? fixture.away_score : fixture.home_score) ?? 0);
          if (ownPoints >= oppPoints) return rejected; // only after a defeat

          const roll = rollRetroWin(effect);
          const matchPoints = getMatchPoints(forSide, getMatchPointsMode(game.settings));
          await tx
            .update(fixtures)
            .set({
              retro_win_used: true,
              retro_win_result: { rolls: roll.rolls, success: roll.success, by_side: forSide },
              ...(roll.success
                ? {
                    home_score: matchPoints.home,
                    away_score: matchPoints.away,
                    result: {
                      ...((fixture.result ?? {}) as Record<string, unknown>),
                      home_match_points: matchPoints.home,
                      away_match_points: matchPoints.away,
                      retro_win: { rolls: roll.rolls, by_side: forSide },
                    },
                  }
                : {}),
            })
            .where(eq(fixtures.id, fixtureId));
          await markUsed();
          if (roll.success) {
            await rebuildSeasonStandings(tx, gameId, fixture.season_number);
            await news(`Sieg oder Spielabbruch: Wurf ${roll.rolls.join(", ")} – Niederlage in Sieg gedreht!`);
          } else {
            await news(`Sieg oder Spielabbruch: Wurf ${roll.rolls.join(", ")} – kein Erfolg`);
          }
          break;
        }

        default:
          break;
      }
    }

    await touchGameSave(tx, gameId, userId);
    return { ok: true, view };
  });
}
