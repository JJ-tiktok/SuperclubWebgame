"use client";

import { useState } from "react";
import {
  lockContinentalLineupAction,
  resolveContinentalFixtureAction,
} from "@/app/games/actions/continental";
import { getOwnLineupPowerSummary } from "@/components/game/dashboard-shared";
import { getThirdsKey, MatchScene, toScenePowers, useRevealedSteps, type SceneSide } from "@/components/game/match-scene";
import { MatchResultDetail, parseFixtureResult } from "@/components/game/shared/match-result-detail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { CONTINENTAL_CPU_TIER_LABEL, getContinentalRoundLabel } from "@/lib/lobby/continental-cup";
import { getLineupLockValidation } from "@/lib/lobby/lineup-lock-validation";
import { getPublicShootout, getShootoutResult } from "@/lib/lobby/shootout";
import type { ContinentalFixtureSnapshot, LobbyClub, LobbySnapshot } from "@/lib/lobby/types";
import { shouldUseDefaultGivenKeeper } from "@/lib/lobby/lineup-assignments";
import { didParticipantLoseFixture, findOwnCurrentFixture } from "./continental-bracket-utils";
import { ShootoutPicker, ShootoutScene } from "./shootout-scene";

type Continental = NonNullable<LobbySnapshot["continental"]>;

export function ContinentalMatchHero({
  continental,
  ownClub,
  snapshot,
}: {
  continental: Continental;
  ownClub: LobbyClub | undefined;
  snapshot: LobbySnapshot;
}) {
  const fixture = findOwnCurrentFixture(continental, ownClub?.id);
  if (!fixture || !ownClub) {
    return null;
  }
  // The key resets the corner picker for the next match.
  return <CupMatchCard fixture={fixture} key={fixture.id} ownClub={ownClub} snapshot={snapshot} />;
}

function CupMatchCard({ fixture, ownClub, snapshot }: { fixture: ContinentalFixtureSnapshot; ownClub: LobbyClub; snapshot: LobbySnapshot }) {
  const [showLockWarning, setShowLockWarning] = useState(false);
  const home = fixture.home_participant;
  const away = fixture.away_participant;
  const ownIsHome = home.club_id === ownClub.id;
  const opponent = ownIsHome ? away : home;
  const ownLocked = ownIsHome ? fixture.home_lineup_locked : fixture.away_lineup_locked;
  const opponentLocked = opponent.kind === "cpu" || (ownIsHome ? fixture.away_lineup_locked : fixture.home_lineup_locked);
  const completed = fixture.status === "completed";

  const openShootout = completed ? null : getPublicShootout(fixture.partial_result);
  const playedShootout = getShootoutResult(fixture.result);
  const details = parseFixtureResult(fixture.result) ?? parseFixtureResult(fixture.partial_result);
  const thirds = details?.thirds ?? [];
  const { revealed } = useRevealedSteps(getThirdsKey(fixture.id), thirds.length, true);
  // The penalties only appear after the last third was shown.
  const thirdsShown = revealed >= thirds.length;
  const ownCornersSent = openShootout ? (ownIsHome ? openShootout.home_ready : openShootout.away_ready) : false;

  const ownPower = getOwnLineupPowerSummary(snapshot, ownClub);
  const toSide = (side: "home" | "away"): SceneSide => {
    const participant = side === "home" ? home : away;
    const own = participant.club_id === ownClub.id;
    const [def, mid, att] =
      side === "home"
        ? [fixture.home_locked_def, fixture.home_locked_mid, fixture.home_locked_att]
        : [fixture.away_locked_def, fixture.away_locked_mid, fixture.away_locked_att];
    const cpuLineup = side === "home" ? fixture.home_cpu_lineup : fixture.away_cpu_lineup;
    // As in the league, managers see each other's strength once both lineups are fixed.
    const locked = (own ? ownLocked : ownLocked && opponentLocked) && def != null && mid != null && att != null ? { def_stars: def, mid_stars: mid, att_stars: att, display_name: "", id: "" } : null;
    return {
      name: participant.display_name,
      color: snapshot.clubs.find((club) => club.id === participant.club_id)?.club_color ?? null,
      own,
      cpuLabel:
        participant.kind === "cpu"
          ? `CPU${participant.cpu_strength_tier ? ` ${CONTINENTAL_CPU_TIER_LABEL[participant.cpu_strength_tier]}` : ""}`
          : null,
      powers:
        toScenePowers(cpuLineup ?? locked) ??
        (own && ownPower ? { ATT: ownPower.ATT.total, MID: ownPower.MID.total, DEF: ownPower.DEF.total } : null),
    };
  };
  const sceneHome = toSide("home");
  const sceneAway = toSide("away");
  const ownLost = didParticipantLoseFixture(fixture, ownIsHome ? home.id : away.id);

  const squad = snapshot.club_overview?.squad ?? [];
  const { hasIncompleteLineup, hasInjuredInLineup } = getLineupLockValidation(squad, {
    implicitDefaultGoalkeeper: shouldUseDefaultGivenKeeper({ lineupPlayers: squad, squadPlayers: squad }),
  });
  const hasLineupWarning = hasIncompleteLineup || hasInjuredInLineup;

  let message: string;
  if (completed) message = !thirdsShown ? "Das Spiel läuft." : ownLost ? "Du bist ausgeschieden." : "Du hast das Spiel gewonnen.";
  else if (openShootout) message = ownCornersSent ? "Deine Ecken stehen fest." : "Unentschieden! Das Elfmeterschießen entscheidet.";
  else if (ownLocked) message = "Deine Aufstellung ist bestätigt.";
  else message = "Bestätige deine Aufstellung. Danach ist sie für dieses Spiel fest.";
  // Do not give away the end while the penalties are still being shown.
  if (completed && thirdsShown && playedShootout) message = "Das Elfmeterschießen hat entschieden.";

  const hiddenFields = (
    <>
      <input name="game_id" type="hidden" value={snapshot.game.id} />
      <input name="room_code" type="hidden" value={snapshot.game.room_code} />
      <input name="fixture_id" type="hidden" value={fixture.id} />
    </>
  );
  const lockForm = (label: string) => (
    <form action={lockContinentalLineupAction}>
      {hiddenFields}
      <Button className="w-full" type="submit" variant="primary">
        {label}
      </Button>
    </form>
  );
  const note = (text: string) => (
    <p className="rounded-lg border border-[var(--sc-line)] px-3 py-2 text-center text-sm text-[var(--sc-muted)]">{text}</p>
  );

  return (
    <Panel className="border-[var(--sc-line-strong)]">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.1em] text-[var(--sc-muted)]">
            Continental Cup · {getContinentalRoundLabel(fixture.round)}
          </p>
          <h3 className="mt-1 text-xl font-bold tracking-tight text-zinc-50">
            {home.display_name} <span className="font-normal text-[var(--sc-muted)]">gegen</span> {away.display_name}
          </h3>
        </div>
        <Badge tone={completed ? "green" : "amber"}>{completed ? "beendet" : openShootout ? "Elfmeterschießen" : "offen"}</Badge>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_240px]">
        <div className="min-w-0">
          <MatchScene
            animate
            away={sceneAway}
            derby={false}
            // The three thirds are over, even if the shootout still waits.
            fixture={openShootout ? { ...fixture, status: "completed" } : fixture}
            home={sceneHome}
            label={getContinentalRoundLabel(fixture.round)}
            thirds={thirds}
          />

          {openShootout && thirdsShown && !ownCornersSent ? (
            <ShootoutPicker
              fixtureId={fixture.id}
              gameId={snapshot.game.id}
              opponent={ownIsHome ? openShootout.away : openShootout.home}
              opponentName={opponent.display_name}
              own={ownIsHome ? openShootout.home : openShootout.away}
              roomCode={snapshot.game.room_code}
            />
          ) : null}
          {playedShootout && thirdsShown ? (
            <ShootoutScene away={sceneAway} fixtureId={fixture.id} home={sceneHome} result={playedShootout} />
          ) : null}

          {details ? (
            <details className="group mt-3 rounded-xl border border-[var(--sc-line)] bg-black/20">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                Spielbericht mit allen Werten
                <span className="font-normal text-[var(--sc-muted)] group-open:hidden">anzeigen</span>
              </summary>
              <div className="px-3 pb-3">
                <MatchResultDetail away={away} events={details.events ?? []} fixture={fixture} home={home} snapshot={snapshot} thirds={thirds} />
              </div>
            </details>
          ) : null}
        </div>

        <div className="order-first flex flex-col justify-between gap-3 rounded-xl border border-[var(--sc-line)] bg-black/20 p-3 xl:order-none">
          <p className="text-sm text-zinc-400">{message}</p>
          <div className="space-y-2">
            {completed ? (
              note("Spiel beendet")
            ) : openShootout ? (
              note(ownCornersSent ? `Warte auf die Ecken von ${opponent.display_name}` : "Wähle deine Ecken unter dem Spiel")
            ) : !ownLocked ? (
              !hasLineupWarning ? (
                lockForm("Aufstellung bestätigen")
              ) : !showLockWarning ? (
                <Button className="w-full" onClick={() => setShowLockWarning(true)} type="button" variant="primary">
                  Aufstellung bestätigen
                </Button>
              ) : (
                <div className="space-y-2 rounded-md border border-amber-700 bg-amber-950/30 p-3">
                  <p className="text-sm font-semibold text-amber-200">Aufstellung prüfen</p>
                  <p className="text-sm text-amber-200/80">
                    {hasInjuredInLineup
                      ? "Verletzte Spieler in deiner Aufstellung werden nicht eingesetzt."
                      : "Deine Aufstellung braucht 11 gesunde Spieler in einer gültigen Formation."}
                  </p>
                  {lockForm("Trotzdem bestätigen")}
                  <a
                    className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-[var(--sc-surface-2)] px-4 text-sm font-semibold text-zinc-100 hover:bg-zinc-700"
                    href={`/games/${snapshot.game.room_code}?view=lineup`}
                  >
                    Aufstellung öffnen
                  </a>
                </div>
              )
            ) : !opponentLocked ? (
              note(`Warte auf die Aufstellung von ${opponent.display_name}`)
            ) : (
              <form action={resolveContinentalFixtureAction}>
                {hiddenFields}
                <Button className="w-full" type="submit" variant="primary">
                  Spiel starten
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </Panel>
  );
}
