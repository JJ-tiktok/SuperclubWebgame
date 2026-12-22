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
import { CPU_TIER_LABEL } from "@/lib/lobby/cpu-teams";
import { getLineupLockValidation } from "@/lib/lobby/lineup-lock-validation";
import { MatchScene, toScenePowers } from "@/components/game/match-scene";
import { isSuperclub2 } from "@/lib/lobby/ruleset";
import { TEAM_TALKS } from "@/lib/lobby/superclub2";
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
      <Panel>
        <PanelHeader>
          <div>
            <PanelTitle>Spieltagsübersicht</PanelTitle>
            <PanelDescription>Der Spielplan entsteht, sobald die Saison beginnt.</PanelDescription>
          </div>
          <CalendarDays size={18} className="text-[var(--club-text)]" aria-hidden />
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
              Für diesen Spielstand gibt es noch keinen Spielplan. Der Host erstellt ihn mit einem Klick.
            </PanelDescription>
          </div>
          <CalendarDays size={18} className="text-amber-200" aria-hidden />
        </PanelHeader>
        {isHost ? (
          <form action={initializeSeasonScheduleAction}>
            <input name="game_id" type="hidden" value={snapshot.game.id} />
            <input name="room_code" type="hidden" value={snapshot.game.room_code} />
            <Button type="submit" variant="primary">
              Spielplan erstellen
            </Button>
          </form>
        ) : (
          <p className="text-sm text-[var(--sc-muted)]">Der Host erstellt den Spielplan. Danach geht es hier weiter.</p>
        )}
      </Panel>
    );
  }

  const ownFixtures = matchdayFixtures.filter(isOwnFixture);
  const otherFixtures = matchdayFixtures.filter((fixture) => !isOwnFixture(fixture));
  const lastMatchday = Math.max(...season.fixtures.map((fixture) => fixture.matchday), 1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.1em] text-[var(--sc-lime)]">Spieltag {season.current_matchday} von {lastMatchday}</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{ownFixtures.length > 0 ? "Dein Spiel" : "Spieltag"}</h2>
        </div>
        <Badge tone={completedCount === matchdayFixtures.length && matchdayFixtures.length > 0 ? "green" : "blue"}>
          {completedCount} von {matchdayFixtures.length} Spielen beendet
        </Badge>
      </div>

      <div className="grid gap-4" id="fixtures">
        {ownFixtures.map((fixture) => (
          <FixtureCard animateScene fixture={fixture} isHost={isHost} key={fixture.id} ownClub={ownClub} snapshot={snapshot} />
        ))}
        {ownFixtures.length === 0 ? (
          <Panel>
            <p className="text-sm text-[var(--sc-muted)]">An diesem Spieltag hast du kein eigenes Spiel.</p>
          </Panel>
        ) : null}
      </div>

      {otherFixtures.length > 0 ? (
        <details className="group rounded-2xl border border-[var(--sc-line)] bg-[var(--sc-surface)]/60" open={ownFixtures.length === 0 || undefined}>
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 font-semibold [&::-webkit-details-marker]:hidden">
            Weitere Begegnungen ({otherFixtures.length})
            <span className="text-sm font-normal text-[var(--sc-muted)] group-open:hidden">anzeigen</span>
          </summary>
          <div className="grid gap-4 p-3 pt-0">
            {otherFixtures.map((fixture) => (
              <FixtureCard fixture={fixture} isHost={isHost} key={fixture.id} ownClub={ownClub} snapshot={snapshot} />
            ))}
          </div>
        </details>
      ) : null}

      {pinnedOwnFixture ? (
        <details className="group rounded-2xl border border-[var(--sc-line)] bg-[var(--sc-surface)]/60">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 font-semibold [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2">
              <CalendarDays size={15} aria-hidden />
              Dein letztes Spiel (Spieltag {pinnedOwnFixture.matchday})
            </span>
            <span className="text-sm font-normal text-[var(--sc-muted)] group-open:hidden">anzeigen</span>
          </summary>
          <div className="p-3 pt-0">
            <FixtureCard fixture={pinnedOwnFixture} isHost={isHost} ownClub={ownClub} snapshot={snapshot} />
          </div>
        </details>
      ) : null}

      <MatchdaySummaryPanel fixtures={season.fixtures} ownClubId={ownClub?.id} />
      <Panel id="overview">
        <PanelHeader>
          <div>
            <PanelTitle>Spieltagsübersicht</PanelTitle>
            <PanelDescription>Saisonformat und deine Bilanz.</PanelDescription>
          </div>
        </PanelHeader>
        <div className="grid gap-3 md:grid-cols-3">
          <Metric detail="aktueller Spieltag" icon={CalendarDays} label="Spieltag" value={String(season.current_matchday)} />
          <Metric detail="Saisonmodus" icon={ListOrdered} label="Format" value={snapshot.game.settings.season_mode === "double_round_robin" ? "Hin/Rück" : `${lastMatchday} Spiele`} />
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

      <ViewGuidePanel hiddenSectionIds={["secret-weapons"]} roomCode={snapshot.game.room_code} view="matchday" />
    </div>
  );
}

function getCpuLabel(participant: SeasonFixtureSnapshot["home_participant"]) {
  if (participant.kind !== "cpu") return null;
  return participant.cpu_strength_tier ? `CPU ${CPU_TIER_LABEL[participant.cpu_strength_tier]}` : "CPU";
}

export function FixtureCard({
  animateScene = false,
  fixture,
  isHost,
  ownClub,
  snapshot,
}: {
  /** Reveal new thirds one after the other. */
  animateScene?: boolean;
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

  const third = Math.min(3, Math.max(1, fixture.current_third ?? 1));
  const talkOpen = isPvP && matchState === "in_progress" && isSuperclub2(snapshot.game.settings);
  const isDerby = Boolean(snapshot.rules2?.rival && ownSide && opponentClubId === snapshot.rules2.rival.club_id);
  const ownPowers = ownPowerSummary
    ? { ATT: ownPowerSummary.ATT.total, MID: ownPowerSummary.MID.total, DEF: ownPowerSummary.DEF.total }
    : null;
  const withBoosts = (powers: typeof ownPowers, boosts: typeof homeDisplayZoneBoosts) =>
    powers ? { ATT: powers.ATT + (boosts.ATT ?? 0), MID: powers.MID + (boosts.MID ?? 0), DEF: powers.DEF + (boosts.DEF ?? 0) } : null;
  const sceneHome = {
    name: home.display_name,
    color: homeClubColor,
    own: ownSide === "home",
    cpuLabel: getCpuLabel(home),
    powers: toScenePowers(fixture.home_cpu_lineup ?? homePvpLineup, homeDisplayZoneBoosts) ?? (ownSide === "home" ? withBoosts(ownPowers, homeDisplayZoneBoosts) : null),
  };
  const sceneAway = {
    name: away.display_name,
    color: awayClubColor,
    own: ownSide === "away",
    cpuLabel: getCpuLabel(away),
    powers: toScenePowers(fixture.away_cpu_lineup ?? awayPvpLineup, awayDisplayZoneBoosts) ?? (ownSide === "away" ? withBoosts(ownPowers, awayDisplayZoneBoosts) : null),
  };
  const releaseLabel = matchState === "scheduled" ? "Anpfiff freigeben" : `${third}. Drittel freigeben`;

  return (
    <div className="space-y-3 scroll-mt-24" id={`fixture-${fixture.id}`}>
    <Panel className={ownSide ? "border-[var(--sc-line-strong)]" : undefined}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.1em] text-[var(--sc-muted)]">Spieltag {fixture.matchday}</p>
          <h3 className="mt-1 text-xl font-bold tracking-tight text-zinc-50">
            {home.display_name} <span className="font-normal text-[var(--sc-muted)]">gegen</span> {away.display_name}
          </h3>
        </div>
        <Badge tone={fixture.status === "completed" ? "green" : "amber"}>{fixture.status === "completed" ? "beendet" : "offen"}</Badge>
      </div>
      <div className="grid gap-4 xl:grid-cols-[1fr_240px]">
        <div>
          {ownSide ? (
            <MatchScene animate={animateScene} away={sceneAway} derby={isDerby} fixture={fixture} home={sceneHome} label={`Spieltag ${fixture.matchday}`} thirds={result?.thirds ?? partialThirds} />
          ) : (
          <div className="grid gap-3 md:grid-cols-2">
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
          )}

          {isPvP && snapshot.game.settings.archetypes_enabled !== false ? (
            <ArchetypeScoutPanel away={away} home={home} snapshot={snapshot} />
          ) : null}

          {(home.kind === "human" || away.kind === "human") && (result ?? partialThirds.length > 0) ? (
            <details className="group mt-3 rounded-xl border border-[var(--sc-line)] bg-black/20" open={!ownSide || undefined}>
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                Spielbericht mit allen Werten
                <span className="font-normal text-[var(--sc-muted)] group-open:hidden">anzeigen</span>
              </summary>
              <div className="px-3 pb-3">
                <MatchResultDetail
                  away={away}
                  events={result?.events ?? []}
                  fixture={fixture}
                  home={home}
                  snapshot={snapshot}
                  thirds={result?.thirds ?? partialThirds}
                />
              </div>
            </details>
          ) : null}
        </div>

        <div className="order-first flex flex-col justify-between gap-3 rounded-xl border border-[var(--sc-line)] bg-black/20 p-3 xl:order-none">
          <div className="space-y-2 text-sm text-zinc-400">
            <p>
              {ownSide
                ? fixture.status === "completed"
                  ? "Das Spiel ist beendet."
                  : ownLocked
                    ? "Deine Aufstellung ist bestätigt."
                    : "Bestätige deine Aufstellung. Danach ist sie für dieses Spiel fest."
                : "Du siehst bei diesem Spiel zu."}
            </p>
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
                    Aufstellung bestätigen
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
                        Trotzdem bestätigen
                      </Button>
                      <a
                        className="inline-flex h-11 items-center justify-center rounded-lg bg-[var(--sc-surface-2)] px-4 text-sm font-semibold text-zinc-100 hover:bg-zinc-700"
                        href={`/games/${snapshot.game.room_code}?view=lineup`}
                      >
                        Aufstellung öffnen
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
                  {talkOpen
                    ? "Zwei Drittel sind gespielt."
                    : "Beide Aufstellungen sind bestätigt. Setze optional eine Geheimwaffe ein und gib dann das Spiel frei."}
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
                {!ownReady && talkOpen ? (
                  <form action={markReadyForNextThirdAction} className="space-y-2">
                    <input name="game_id" type="hidden" value={snapshot.game.id} />
                    <input name="room_code" type="hidden" value={snapshot.game.room_code} />
                    <input name="fixture_id" type="hidden" value={fixture.id} />
                    <p className="font-semibold text-zinc-50">Deine Ansprache vor dem letzten Drittel</p>
                    <p className="text-xs text-[var(--sc-muted)]">{opponentName} sieht deine Wahl erst nach dem Spiel.</p>
                    {TEAM_TALKS.map((talk) => (
                      <Button className="h-auto w-full flex-col items-start gap-0.5 py-2.5 text-left" key={talk.id} name="talk" type="submit" value={talk.id} variant="secondary">
                        <span>{talk.label}</span>
                        <span className="text-xs font-normal text-zinc-300">{talk.description}</span>
                      </Button>
                    ))}
                  </form>
                ) : !ownReady ? (
                  <form action={markReadyForNextThirdAction}>
                    <input name="game_id" type="hidden" value={snapshot.game.id} />
                    <input name="room_code" type="hidden" value={snapshot.game.room_code} />
                    <input name="fixture_id" type="hidden" value={fixture.id} />
                    <Button className="w-full" type="submit" variant="primary">
                      {releaseLabel}
                    </Button>
                  </form>
                ) : (
                  <div className="rounded-md border border-zinc-700 bg-zinc-800/50 p-2 text-center text-xs text-zinc-400">
                    {opponentReady ? "Beide bereit – das Drittel läuft …" : `Du bist bereit. Warte auf ${opponentName} …`}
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
                  Spiel simulieren
                </Button>
              </form>
            ) : null}
            {!canLock && !canResolveOwnCpuMatch && !canHostResolvePvpMatchLegacy && !(isPvP && matchState !== "completed" && ownSide) ? (
              <p className="rounded-lg border border-[var(--sc-line)] px-3 py-2 text-center text-sm text-[var(--sc-muted)]">
                {fixture.status === "completed"
                  ? "Spiel beendet"
                  : ownSide && ownLocked && isPvP
                    ? `Warte auf die Aufstellung von ${opponentName}`
                    : "Noch nicht gespielt"}
              </p>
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
