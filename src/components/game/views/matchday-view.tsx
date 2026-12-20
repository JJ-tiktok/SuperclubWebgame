"use client";

import {
  CalendarDays,
  ListOrdered,
  Trophy,
} from "lucide-react";
import { useRef, useState } from "react";
import {
  initializeSeasonScheduleAction,
  lockFixtureLineupAction,
  markReadyForNextThirdAction,
  resolveFixtureAction,
  triggerDrawRerollAction,
} from "@/app/games/actions/match";
import { resolveDisplayZoneBoosts, type ZoneModifier } from "@/lib/game/game-changer-effects";
import { getLineupLockValidation } from "@/lib/lobby/lineup-lock-validation";
import { MatchdaySummaryPanel } from "@/components/game/matchday-summary-panel";
import { OpponentIntelPanel } from "@/components/game/opponent-intel-panel";
import { ViewGuidePanel } from "@/components/game/shared/view-guide-panel";
import { ArchetypeScoutCard, buildArchetypeScoutFromSquad } from "@/components/game/shared/squad-archetype-overview";
import { FixtureSideCard } from "@/components/game/shared/fixture-side-card";
import { MatchResultDetail, parseFixtureResult, type FixtureThird } from "@/components/game/shared/match-result-detail";
import { Metric } from "@/components/game/shared/metric";
import { AfterMatchCards, MatchCardsPanel } from "@/components/game/match-cards-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelDescription, PanelHeader, PanelTitle } from "@/components/ui/panel";
import { shouldUseDefaultGivenKeeper } from "@/lib/lobby/lineup-assignments";
import type {
  LobbyClub,
  LobbySnapshot,
  SeasonFixtureSnapshot,
} from "@/lib/lobby/types";

import { getOwnLineupPowerSummary } from "@/components/game/dashboard-shared";

export function MatchdayView({ isHost, ownClub, snapshot }: { isHost: boolean; ownClub: LobbyClub | undefined; snapshot: LobbySnapshot }) {
  const season = snapshot.season;

  if (!season) {
    return (
      <Panel className="border-[var(--club-border)] bg-zinc-950/85">
        <PanelHeader>
          <div>
            <PanelTitle>Spieltagsübersicht</PanelTitle>
            <PanelDescription>Die Saison wird beim Wechsel in die Prematch-Phase erzeugt.</PanelDescription>
          </div>
          <CalendarDays size={18} className="text-[var(--club-color)]" aria-hidden />
        </PanelHeader>
      </Panel>
    );
  }

  if (season.setup_error) {
    return (
      <Panel className="border-amber-700 bg-amber-950/30">
        <PanelHeader>
          <div>
            <PanelTitle>Saison-Setup fehlt</PanelTitle>
            <PanelDescription>{season.setup_error}</PanelDescription>
          </div>
          <CalendarDays size={18} className="text-amber-200" aria-hidden />
        </PanelHeader>
      </Panel>
    );
  }

  const isOwnFixture = (fixture: SeasonFixtureSnapshot) =>
    Boolean(ownClub) &&
    (fixture.home_participant.club_id === ownClub?.id || fixture.away_participant.club_id === ownClub?.id);
  // The player's own match comes first; the CPU matches are only for reference.
  const matchdayFixtures = season.fixtures
    .filter((fixture) => fixture.matchday === season.current_matchday)
    .sort((a, b) => Number(isOwnFixture(b)) - Number(isOwnFixture(a)));
  const completedCount = matchdayFixtures.filter((fixture) => fixture.status === "completed").length;
  const ownStanding = ownClub ? season.standings.find((s) => s.participant.club_id === ownClub.id) ?? null : null;

  // Find own club's most recently completed fixture across all matchdays
  const ownLastFixture = ownClub
    ? [...season.fixtures]
        .filter(
          (f) =>
            f.status === "completed" &&
            (f.home_participant.club_id === ownClub.id || f.away_participant.club_id === ownClub.id),
        )
        .sort((a, b) => b.matchday - a.matchday)[0] ?? null
    : null;
  // Only pin it if it's not already visible in the current matchday list
  const pinnedOwnFixture =
    ownLastFixture && !matchdayFixtures.some((f) => f.id === ownLastFixture.id) ? ownLastFixture : null;

  if (season.fixtures.length === 0) {
    return (
      <Panel className="border-amber-700 bg-amber-950/30">
        <PanelHeader>
          <div>
            <PanelTitle>Keine Spieltage gefunden</PanelTitle>
            <PanelDescription>
              Für diesen Spielstand wurden noch keine Fixtures erzeugt. Der Host kann den Saisonplan jetzt initialisieren.
            </PanelDescription>
          </div>
          <CalendarDays size={18} className="text-amber-200" aria-hidden />
        </PanelHeader>
        {isHost ? (
          <form action={initializeSeasonScheduleAction}>
            <input name="game_id" type="hidden" value={snapshot.game.id} />
            <input name="room_code" type="hidden" value={snapshot.game.room_code} />
            <Button type="submit" variant="primary">
              Saisonplan erzeugen
            </Button>
          </form>
        ) : (
          <Button disabled variant="outline">
            Wartet auf Host
          </Button>
        )}
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      <ViewGuidePanel roomCode={snapshot.game.room_code} view="matchday" />
      <MatchdaySummaryPanel fixtures={season.fixtures} ownClubId={ownClub?.id} />
      <Panel className="border-[var(--club-border)] bg-zinc-950/85" id="overview">
        <PanelHeader>
          <div>
            <PanelTitle>Spieltagsübersicht</PanelTitle>
            <PanelDescription>
              Spieltag {season.current_matchday} von {Math.max(...season.fixtures.map((fixture) => fixture.matchday), 1)}
            </PanelDescription>
          </div>
          <Badge tone={completedCount === matchdayFixtures.length && matchdayFixtures.length > 0 ? "green" : "blue"}>
            {completedCount}/{matchdayFixtures.length} abgeschlossen
          </Badge>
        </PanelHeader>
        <div className="grid gap-3 md:grid-cols-3">
          <Metric detail="aktueller Spieltag" icon={CalendarDays} label="Spieltag" value={String(season.current_matchday)} />
          <Metric detail="Saisonmodus" icon={ListOrdered} label="Format" value={snapshot.game.settings.season_mode === "double_round_robin" ? "Hin/Rück" : "5 Spiele"} />
          <Metric detail="Tabellenpunkte" icon={Trophy} label="Punkte" value={snapshot.game.settings.match_points_mode === "classic_6_2_0" ? "6/2/0" : "3/1/0"} />
        </div>

        {ownStanding ? (
          <div className="mt-3 rounded-md border border-zinc-800 bg-zinc-900/60 p-3">
            <p className="mb-2 text-xs font-medium uppercase text-zinc-500">Meine Saisonbilanz</p>
            <div className="grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-4">
              <div className="flex items-baseline gap-1.5">
                <span className="text-xl font-black text-zinc-50">{ownStanding.match_points}</span>
                <span className="text-xs text-zinc-400">Punkte</span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-xl font-black text-zinc-50">{ownStanding.played}</span>
                <span className="text-xs text-zinc-400">gespielt</span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-sm font-semibold text-emerald-400">{ownStanding.wins}S</span>
                <span className="text-sm font-semibold text-zinc-400">{ownStanding.draws}U</span>
                <span className="text-sm font-semibold text-rose-400">{ownStanding.losses}N</span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-sm font-semibold text-zinc-200">{ownStanding.third_points_for}</span>
                <span className="text-xs text-zinc-500">:</span>
                <span className="text-sm font-semibold text-zinc-200">{ownStanding.third_points_against}</span>
                <span className="text-xs text-zinc-400">Drittelpunkte</span>
              </div>
            </div>
          </div>
        ) : null}
      </Panel>

      {pinnedOwnFixture ? (
        <div className="space-y-2">
          <p className="flex items-center gap-2 text-xs font-medium uppercase text-zinc-500">
            <CalendarDays size={13} aria-hidden />
            Letztes eigenes Spiel (Spieltag {pinnedOwnFixture.matchday})
          </p>
          <FixtureCard fixture={pinnedOwnFixture} isHost={isHost} ownClub={ownClub} snapshot={snapshot} />
        </div>
      ) : null}

      <Panel className="border-[var(--club-border)] bg-zinc-950/85" id="secret-weapons">
        <PanelHeader>
          <div>
            <PanelTitle>Geheimwaffen</PanelTitle>
            <PanelDescription>
              Nach dem Lineup-Lock findest du Geheimwaffen direkt in deiner Spielkarte unten — vor dem Anpfiff einsetzen.
            </PanelDescription>
          </div>
        </PanelHeader>
      </Panel>

      <div className="grid gap-4" id="fixtures">
        {matchdayFixtures.map((fixture) => (
          <FixtureCard fixture={fixture} isHost={isHost} key={fixture.id} ownClub={ownClub} snapshot={snapshot} />
        ))}
      </div>
    </div>
  );
}

export function FixtureCard({
  fixture,
  isHost,
  ownClub,
  snapshot,
}: {
  fixture: SeasonFixtureSnapshot;
  isHost: boolean;
  ownClub: LobbyClub | undefined;
  snapshot: LobbySnapshot;
}) {
  const home = fixture.home_participant;
  const away = fixture.away_participant;
  const ownSide = ownClub?.id === home.club_id ? "home" : ownClub?.id === away.club_id ? "away" : null;
  const ownLocked = ownSide === "home" ? fixture.home_lineup_locked : ownSide === "away" ? fixture.away_lineup_locked : false;
  const hasCpu = home.kind === "cpu" || away.kind === "cpu";
  const bothHumanLineupsLocked = home.kind === "human" && away.kind === "human" && fixture.home_lineup_locked && fixture.away_lineup_locked;
  const canLock = Boolean(ownSide && fixture.status !== "completed" && !ownLocked);
  const canResolveOwnCpuMatch = Boolean(ownSide && hasCpu && ownLocked && fixture.status !== "completed");
  const canHostResolvePvpMatch = Boolean(isHost && !hasCpu && bothHumanLineupsLocked && fixture.status !== "completed");
  const ownPowerSummary = getOwnLineupPowerSummary(snapshot, ownClub);
  const result = parseFixtureResult(fixture.result);

  // For PvP: build a fake "lineup" object from stored locked power so the opponent's
  // strengths become visible once both sides have locked their lineups.
  const makeLockedLineup = (def: number | null | undefined, mid: number | null | undefined, att: number | null | undefined) =>
    def != null && mid != null && att != null
      ? { def_stars: def, mid_stars: mid, att_stars: att, display_name: "", id: "" }
      : null;

  const homePvpLineup = !fixture.home_cpu_lineup && bothHumanLineupsLocked
    ? makeLockedLineup(fixture.home_locked_def, fixture.home_locked_mid, fixture.home_locked_att)
    : null;
  const awayPvpLineup = !fixture.away_cpu_lineup && bothHumanLineupsLocked
    ? makeLockedLineup(fixture.away_locked_def, fixture.away_locked_mid, fixture.away_locked_att)
    : null;

  const [showLockWarning, setShowLockWarning] = useState(false);
  const lockFormRef = useRef<HTMLFormElement>(null);
  const forceLockFormRef = useRef<HTMLFormElement>(null);

  const squad = ownSide ? (snapshot.club_overview?.squad ?? []) : [];
  const useDefaultGivenKeeper = shouldUseDefaultGivenKeeper({
    lineupPlayers: squad,
    squadPlayers: squad,
  });
  const lineupLockValidation = getLineupLockValidation(squad, {
    implicitDefaultGoalkeeper: useDefaultGivenKeeper,
  });
  const { hasIncompleteLineup, hasInjuredInLineup } = lineupLockValidation;
  const hasLineupWarning = hasInjuredInLineup || hasIncompleteLineup;

  // PvP state machine
  const isPvP = !hasCpu && home.kind === "human" && away.kind === "human";
  const matchState = fixture.match_state ?? "scheduled";
  const ownReady = ownSide === "home" ? fixture.home_ready_for_next_third : ownSide === "away" ? fixture.away_ready_for_next_third : false;
  const opponentReady = ownSide === "home" ? fixture.away_ready_for_next_third : ownSide === "away" ? fixture.home_ready_for_next_third : false;
  const secretWeapons = (snapshot.club_overview?.game_changers ?? []).filter(
    (gc) => gc.card.category === "secret_weapon" && !gc.used_at,
  );
  const playedWindowsForFixture = new Set<string>(
    (snapshot.club_overview?.game_changers ?? [])
      .filter((gc) => gc.card.category === "secret_weapon" && gc.fixture_id === fixture.id)
      .map((gc) => gc.applied_window ?? (gc.card.play_window ?? "before_match")),
  );
  const ownSquad = snapshot.club_overview?.squad ?? [];
  const partialThirds = ((fixture.partial_result as { thirds?: unknown[] } | null)?.thirds ?? []) as FixtureThird[];
  const partialModifiers = (fixture.partial_result as { pending_modifiers?: ZoneModifier[] } | null)?.pending_modifiers;
  const seasonZoneBoostsByClub = snapshot.season?.next_match_zone_boosts_by_club_id ?? {};
  const homeDisplayZoneBoosts = resolveDisplayZoneBoosts({
    clubId: home.club_id,
    partialModifiers,
    seasonBoostsByClubId: seasonZoneBoostsByClub,
    side: "home",
  });
  const awayDisplayZoneBoosts = resolveDisplayZoneBoosts({
    clubId: away.club_id,
    partialModifiers,
    seasonBoostsByClubId: seasonZoneBoostsByClub,
    side: "away",
  });
  const homeClubColor = snapshot.clubs.find((club) => club.id === home.club_id)?.club_color ?? null;
  const awayClubColor = snapshot.clubs.find((club) => club.id === away.club_id)?.club_color ?? null;

  // For PvP, suppress the old "Host resolves PvP" button — the new state machine handles it
  const canHostResolvePvpMatchLegacy = canHostResolvePvpMatch && !isPvP;

  const isOwnDraw = fixture.status === "completed" && ownSide && fixture.home_score != null && fixture.away_score != null && fixture.home_score === fixture.away_score;
  const tippyThreshold = snapshot.club_overview?.staff.reduce((min, s) => {
    const e = (s.card.effects as Array<{ type: string; threshold?: number }>).find((eff) => eff.type === "draw_reroll");
    return e ? Math.min(min, e.threshold ?? 8) : min;
  }, Infinity) ?? Infinity;
  const opponentClubId = ownSide === "home" ? away.club_id : ownSide === "away" ? home.club_id : null;
  const opponentName =
    ownSide === "home" ? away.display_name : ownSide === "away" ? home.display_name : "";
  const liveOpponentLineup =
    snapshot.season?.opponent_locked_lineups?.find((entry) => entry.fixture_id === fixture.id)?.lineup ?? null;
  const topPlayersByClubId = snapshot.season?.opponent_top_players_by_club_id ?? {};
  const homeTopPlayers =
    home.kind === "human" && home.club_id ? topPlayersByClubId[home.club_id] ?? [] : [];
  const awayTopPlayers =
    away.kind === "human" && away.club_id ? topPlayersByClubId[away.club_id] ?? [] : [];

  function handleLockClick() {
    if (hasLineupWarning) {
      setShowLockWarning(true);
    } else {
      lockFormRef.current?.requestSubmit();
    }
  }

  return (
    <div className="space-y-3">
    <Panel className="border-[var(--club-border)] bg-zinc-950/85">
      <div className="grid gap-4 p-4 xl:grid-cols-[1fr_220px]">
        <div>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase text-zinc-500">Spieltag {fixture.matchday}</p>
              <h3 className="mt-1 text-xl font-semibold text-zinc-50">
                {home.display_name} <span className="text-zinc-500">vs</span> {away.display_name}
              </h3>
            </div>
            <Badge tone={fixture.status === "completed" ? "green" : "amber"}>{fixture.status === "completed" ? "abgeschlossen" : "offen"}</Badge>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <FixtureSideCard
              locked={fixture.home_lineup_locked}
              lineup={fixture.home_cpu_lineup ?? homePvpLineup}
              participant={{ ...home, club_color: homeClubColor }}
              powerSummary={home.club_id === ownClub?.id && fixture.home_lineup_locked ? ownPowerSummary : null}
              score={fixture.home_score}
              thirdPoints={fixture.home_third_points}
              topPlayers={homeTopPlayers}
              zoneBoosts={homeDisplayZoneBoosts}
            />
            <FixtureSideCard
              locked={fixture.away_lineup_locked}
              lineup={fixture.away_cpu_lineup ?? awayPvpLineup}
              participant={{ ...away, club_color: awayClubColor }}
              powerSummary={away.club_id === ownClub?.id && fixture.away_lineup_locked ? ownPowerSummary : null}
              score={fixture.away_score}
              thirdPoints={fixture.away_third_points}
              topPlayers={awayTopPlayers}
              zoneBoosts={awayDisplayZoneBoosts}
            />
          </div>

          {isPvP && snapshot.game.settings.archetypes_enabled !== false ? (
            <ArchetypeScoutPanel away={away} home={home} snapshot={snapshot} />
          ) : null}

          {(home.kind === "human" || away.kind === "human") && (result ?? partialThirds.length > 0) ? (
            <MatchResultDetail
              animateReveal={isPvP && fixture.status === "completed"}
              away={away}
              events={result?.events ?? []}
              fixture={fixture}
              home={home}
              snapshot={snapshot}
              thirds={result?.thirds ?? partialThirds}
            />
          ) : null}
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-md border border-zinc-800 bg-zinc-900/70 p-3">
          <div className="space-y-2 text-sm text-zinc-400">
            <p>
              {ownSide ? (ownLocked ? "Deine Aufstellung ist gelockt." : "Locke deine Aufstellung für dieses Match.") : "Du bist in diesem Fixture Zuschauer."}
            </p>
            <p>CPU-Aufstellungen werden stabil am Fixture gespeichert.</p>
          </div>
          {isOwnDraw && isFinite(tippyThreshold) && ownClub ? (
            <div className="rounded-md border border-violet-700 bg-violet-950/30 p-3 text-xs">
              <p className="font-semibold text-violet-300">Tippy aktivieren?</p>
              <p className="mt-1 text-violet-400">Würfel 2W6 — ab {tippyThreshold}+ zählt als Sieg.</p>
              <form action={triggerDrawRerollAction} className="mt-2">
                <input name="game_id" type="hidden" value={snapshot.game.id} />
                <input name="room_code" type="hidden" value={snapshot.game.room_code} />
                <input name="club_id" type="hidden" value={ownClub.id} />
                <input name="fixture_id" type="hidden" value={fixture.id} />
                <Button className="w-full" type="submit" variant="secondary">
                  Neu würfeln (Tippy)
                </Button>
              </form>
            </div>
          ) : null}
          <div className="space-y-2">
            {canLock ? (
              <>
                <form action={lockFixtureLineupAction} className="hidden" ref={lockFormRef}>
                  <input name="game_id" type="hidden" value={snapshot.game.id} />
                  <input name="room_code" type="hidden" value={snapshot.game.room_code} />
                  <input name="fixture_id" type="hidden" value={fixture.id} />
                </form>
                <form action={lockFixtureLineupAction} className="hidden" ref={forceLockFormRef}>
                  <input name="game_id" type="hidden" value={snapshot.game.id} />
                  <input name="room_code" type="hidden" value={snapshot.game.room_code} />
                  <input name="fixture_id" type="hidden" value={fixture.id} />
                  <input name="force_lock" type="hidden" value="1" />
                </form>
                {!showLockWarning ? (
                  <Button className="w-full" onClick={handleLockClick} type="button" variant="primary">
                    Aufstellung locken
                  </Button>
                ) : (
                  <div className="rounded-md border border-amber-700 bg-amber-950/30 p-3">
                    <p className="text-sm font-semibold text-amber-200">Aufstellung prüfen</p>
                    <div className="mt-2 space-y-1 text-sm text-amber-200/80">
                      {hasInjuredInLineup ? (
                        <p>Ein oder mehrere Spieler in deiner Aufstellung sind verletzt und werden nicht eingesetzt.</p>
                      ) : null}
                      {hasIncompleteLineup ? (
                        <p>Deine Aufstellung braucht 11 gesunde Spieler in einer gültigen Formation.</p>
                      ) : null}
                    </div>
                    <p className="mt-2 text-sm text-amber-200/60">Du kannst die Aufstellung jetzt noch anpassen.</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        className="border-amber-700 text-amber-100 hover:bg-amber-950"
                        onClick={() => forceLockFormRef.current?.requestSubmit()}
                        type="button"
                        variant="outline"
                      >
                        Trotzdem locken
                      </Button>
                      <a href={`/games/${snapshot.game.room_code}?view=lineup`}>
                        <Button type="button" variant="secondary">
                          Aufstellung öffnen
                        </Button>
                      </a>
                    </div>
                  </div>
                )}
              </>
            ) : null}

            {/* PvP: both lineups locked, match not yet completed */}
            {isPvP && bothHumanLineupsLocked && matchState !== "completed" && ownSide ? (
              <div className="space-y-2">
                <p className="text-xs text-zinc-400">
                  Beide Aufstellungen sind gelockt. Setze optional Geheimwaffen ein und bestätige dann das Match.
                </p>
                <MatchCardsPanel
                  gameId={snapshot.game.id}
                  roomCode={snapshot.game.room_code}
                  fixtureId={fixture.id}
                  window="before_match"
                  cards={secretWeapons}
                  squad={ownSquad}
                  playedWindows={playedWindowsForFixture}
                />
                <MatchCardsPanel
                  gameId={snapshot.game.id}
                  roomCode={snapshot.game.room_code}
                  fixtureId={fixture.id}
                  window="during_match"
                  cards={secretWeapons}
                  squad={ownSquad}
                  playedWindows={playedWindowsForFixture}
                />
                {!ownReady ? (
                  <form action={markReadyForNextThirdAction}>
                    <input name="game_id" type="hidden" value={snapshot.game.id} />
                    <input name="room_code" type="hidden" value={snapshot.game.room_code} />
                    <input name="fixture_id" type="hidden" value={fixture.id} />
                    <Button className="w-full" type="submit" variant="primary">
                      Match abspielen
                    </Button>
                  </form>
                ) : (
                  <div className="rounded-md border border-zinc-700 bg-zinc-800/50 p-2 text-center text-xs text-zinc-400">
                    {opponentReady ? "Beide bereit – Match läuft..." : "Warte auf Gegner..."}
                  </div>
                )}
              </div>
            ) : null}

            {/* After match: active cards (e.g. Sieg oder Spielabbruch) */}
            {fixture.status === "completed" && ownSide ? (
              <>
                {isPvP ? (
                  <MatchCardsPanel
                    gameId={snapshot.game.id}
                    roomCode={snapshot.game.room_code}
                    fixtureId={fixture.id}
                    window="during_match"
                    cards={secretWeapons}
                    squad={ownSquad}
                    playedWindows={playedWindowsForFixture}
                  />
                ) : null}
                <AfterMatchCards
                gameId={snapshot.game.id}
                roomCode={snapshot.game.room_code}
                fixtureId={fixture.id}
                cards={secretWeapons}
                squad={ownSquad}
                playedWindows={playedWindowsForFixture}
                ownLost={Boolean(
                  fixture.home_score != null && fixture.away_score != null &&
                  (ownSide === "home" ? fixture.home_score < fixture.away_score : fixture.away_score < fixture.home_score),
                )}
                retroWinResult={(fixture.retro_win_result as { rolls?: number[]; success?: boolean } | null) ?? null}
              />
              </>
            ) : null}

            {canResolveOwnCpuMatch || canHostResolvePvpMatchLegacy ? (
              <form action={resolveFixtureAction}>
                <input name="game_id" type="hidden" value={snapshot.game.id} />
                <input name="room_code" type="hidden" value={snapshot.game.room_code} />
                <input name="fixture_id" type="hidden" value={fixture.id} />
                <Button className="w-full" type="submit">
                  Match simulieren
                </Button>
              </form>
            ) : null}
            {!canLock && !canResolveOwnCpuMatch && !canHostResolvePvpMatchLegacy && !(isPvP && matchState !== "completed" && ownSide) ? (
              <Button className="w-full" disabled variant="outline">
                {fixture.status === "completed" ? "Fertig" : "Warten"}
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </Panel>
    {ownSide && ownClub ? (
      <OpponentIntelPanel
        analyticsLevel={ownClub.analytics_hub_level ?? 0}
        fixtures={snapshot.season?.fixtures ?? []}
        liveLineup={liveOpponentLineup}
        opponentClubId={opponentClubId}
        opponentName={opponentName}
      />
    ) : null}
    </div>
  );
}

export function ArchetypeScoutPanel({
  away,
  home,
  snapshot,
}: {
  away: SeasonFixtureSnapshot["away_participant"];
  home: SeasonFixtureSnapshot["home_participant"];
  snapshot: LobbySnapshot;
}) {
  const homeScout = buildParticipantArchetypeScout(snapshot, home.club_id, home.display_name);
  const awayScout = buildParticipantArchetypeScout(snapshot, away.club_id, away.display_name);

  if (!homeScout && !awayScout) {
    return null;
  }

  return (
    <div className="mt-3 rounded-md border border-zinc-800 bg-zinc-900/45 p-3">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Archetype-Scout</p>
          <p className="text-sm font-semibold text-zinc-100">Mögliche Profile aus dem Kader</p>
        </div>
        <p className="text-xs text-zinc-500">Keine Starter-Vorschau</p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {homeScout ? <ArchetypeScoutCard scout={homeScout} /> : null}
        {awayScout ? <ArchetypeScoutCard scout={awayScout} /> : null}
      </div>
    </div>
  );
}

export function buildParticipantArchetypeScout(
  snapshot: LobbySnapshot,
  clubId: string | null | undefined,
  fallbackName: string,
) {
  if (!clubId) return null;
  const clubSquad = snapshot.club_squads?.find((entry) => entry.club.id === clubId);
  if (!clubSquad) return null;

  return buildArchetypeScoutFromSquad(clubSquad.squad, clubSquad.club.club_name || fallbackName);
}
