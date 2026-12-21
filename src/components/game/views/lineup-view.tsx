"use client";

import { ArrowRight, Shield } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { getLineupLockValidation } from "@/lib/lobby/lineup-lock-validation";
import { OpponentIntelPanel } from "@/components/game/opponent-intel-panel";
import { ViewGuidePanel } from "@/components/game/shared/view-guide-panel";
import { GameLineupBoard } from "@/components/game/game-lineup-board";
import { CaptainPanel } from "@/components/game/captain-panel";
import { Panel, PanelDescription, PanelHeader, PanelTitle } from "@/components/ui/panel";
import { getCaptainBoostExtra } from "@/lib/lobby/lineup-power";
import { shouldUseDefaultGivenKeeper } from "@/lib/lobby/lineup-assignments";
import {
  mapOwnedPlayerToLineupCardData,
} from "@/lib/lobby/player-card-mapper";
import { isPlayerUnavailableForSeason } from "@/lib/lobby/poach";
import type {
  LobbyClub,
  LobbySnapshot,
} from "@/lib/lobby/types";

import { getSortedSquadPlayers } from "@/components/game/dashboard-shared";

export function LineupView({ ownClub, snapshot }: { ownClub: LobbyClub | undefined; snapshot: LobbySnapshot }) {
  const searchParams = useSearchParams();
  const lineupLockedFromUrl = searchParams.get("locked") === "1";
  const lineupError = searchParams.get("lineup_error");
  const lineupSaved = searchParams.get("saved") === "1";
  const overview = snapshot.club_overview;
  const seasonNumber = Number(snapshot.game.settings?.seasonNumber ?? 1);

  if (!ownClub || !overview) {
    return (
      <Panel>
        <PanelHeader>
          <div>
            <PanelTitle>Aufstellung</PanelTitle>
            <PanelDescription>Kaderdaten werden geladen.</PanelDescription>
          </div>
          <Shield size={18} className="text-[var(--club-text)]" aria-hidden />
        </PanelHeader>
      </Panel>
    );
  }

  const lineupCards = getSortedSquadPlayers(overview.squad).map((owned) => ({
    ...mapOwnedPlayerToLineupCardData(owned),
    unavailable: isPlayerUnavailableForSeason(seasonNumber, owned.unavailable_until_season),
  }));
  const lineupSaveBlocked = (overview.pending_effects ?? []).some(
    (effect) => effect.effect_type === "next_match_lineup_locked" && effect.scope === "next_match",
  );
  const lineupLocked = lineupSaveBlocked || lineupLockedFromUrl;
  const lineupLockedMessage =
    "Die Aufstellung ist durch einen Karteneffekt bis zum nächsten Spiel gesperrt und kann nicht geändert werden.";
  const useDefaultGivenKeeper = shouldUseDefaultGivenKeeper({
    lineupPlayers: overview.squad,
    squadPlayers: overview.squad,
  });
  const savedLineupValidation = getLineupLockValidation(overview.squad, {
    implicitDefaultGoalkeeper: useDefaultGivenKeeper,
  });
  const staffEffects = (overview.staff ?? []).flatMap(
    (s) => s.card.effects as Array<{ type: string; zone?: string; stars?: number }>,
  );
  const currentFixture = snapshot.season?.fixtures.find(
    (fixture) =>
      fixture.matchday === snapshot.season?.current_matchday &&
      fixture.status !== "completed" &&
      (fixture.home_participant.club_id === ownClub.id || fixture.away_participant.club_id === ownClub.id),
  );
  const opponentClubId =
    currentFixture?.home_participant.club_id === ownClub.id
      ? currentFixture.away_participant.club_id
      : currentFixture?.away_participant.club_id;
  const opponentName = !currentFixture
    ? ""
    : currentFixture.home_participant.club_id === ownClub.id
      ? currentFixture.away_participant.display_name
      : currentFixture.home_participant.display_name;
  const liveOpponentLineup =
    snapshot.season?.opponent_locked_lineups?.find((entry) => entry.fixture_id === currentFixture?.id)?.lineup ?? null;

  const ownSide = currentFixture?.home_participant.club_id === ownClub.id ? "home" : "away";
  const ownLocked = currentFixture ? (ownSide === "home" ? currentFixture.home_lineup_locked : currentFixture.away_lineup_locked) : false;
  const readyToConfirm =
    Boolean(currentFixture) && !ownLocked && !savedLineupValidation.hasIncompleteLineup && !savedLineupValidation.hasInjuredInLineup;

  return (
    <div className="space-y-4">
      {readyToConfirm && currentFixture ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-[var(--sc-lime)]/50 bg-[var(--sc-lime)]/[0.07] p-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <p className="font-bold">Deine Elf ist gespeichert und spielbereit</p>
            <p className="text-sm text-[var(--sc-muted)]">
              Bestätige sie für Spieltag {currentFixture.matchday} gegen {opponentName}. Danach ist sie für dieses Spiel fest.
            </p>
          </div>
          <Link
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[var(--sc-lime)] px-4 text-sm font-semibold text-[var(--sc-lime-ink)] hover:brightness-110"
            href={`/games/${snapshot.game.room_code}?view=matchday#fixture-${currentFixture.id}`}
          >
            Aufstellung bestätigen
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      ) : null}
      {currentFixture && ownLocked ? (
        <p className="rounded-2xl border border-[var(--sc-line)] bg-[var(--sc-surface)]/90 p-4 text-sm text-[var(--sc-muted)]">
          Deine Aufstellung für Spieltag {currentFixture.matchday} ist bestätigt. Änderungen hier gelten ab dem nächsten Spiel.
        </p>
      ) : null}
      {lineupLocked ? (
        <div className="rounded-md border border-amber-700 bg-amber-950/40 p-3 text-sm text-amber-100">
          {lineupLockedMessage}
        </div>
      ) : null}
      {lineupError === "unavailable" ? (
        <div className="rounded-md border border-amber-700 bg-amber-950/40 p-3 text-sm text-amber-100">
          Verletzte oder gesperrte Spieler können nicht in der Startelf stehen. Entferne sie aus der Aufstellung und
          speichere erneut.
        </div>
      ) : null}
      {lineupError === "incomplete" ? (
        <div className="rounded-md border border-amber-700 bg-amber-950/40 p-3 text-sm text-amber-100">
          Die Aufstellung ist unvollständig oder die Formation passt nicht. Prüfe alle Slots
          {useDefaultGivenKeeper ? " (Given zählt als Torwart)" : ""} und speichere erneut.
        </div>
      ) : null}
      {lineupSaved ? (
        <div className="rounded-md border border-emerald-800 bg-emerald-950/40 p-3 text-sm text-emerald-100">
          Aufstellung gespeichert.
          {useDefaultGivenKeeper ? " Given wird beim Spielstart automatisch als Torwart eingesetzt." : ""}
        </div>
      ) : null}
      {!lineupLocked && savedLineupValidation.hasInjuredInLineup ? (
        <div className="rounded-md border border-amber-700 bg-amber-950/40 p-3 text-sm text-amber-100">
          In der gespeicherten Aufstellung steht noch ein verletzter Spieler auf dem Feld. Speichere die aktuelle
          Aufstellung erneut – verletzte Spieler werden automatisch auf die Bank gesetzt.
        </div>
      ) : null}
      {!lineupLocked && savedLineupValidation.hasIncompleteLineup ? (
        <div className="rounded-xl border border-amber-700 bg-amber-950/40 p-3 text-sm text-amber-100">
          Noch nicht spielbereit: {savedLineupValidation.starterCount + (useDefaultGivenKeeper ? 1 : 0)} von 11 Plätzen besetzt
          {useDefaultGivenKeeper ? " (Given steht im Tor)" : ""}. Besetze alle Plätze und speichere.
        </div>
      ) : null}
      <div id="board">
        <GameLineupBoard
          archetypesEnabled={snapshot.game.settings.archetypes_enabled !== false}
          cards={lineupCards}
          gameId={snapshot.game.id}
          roomCode={snapshot.game.room_code}
          staffEffects={staffEffects}
          captainId={ownClub.captain_club_player_id ?? null}
          captainBoost={Math.trunc(Number(ownClub.captain_boost_rank ?? 0)) + getCaptainBoostExtra(staffEffects)}
          saveBlocked={lineupLocked}
          saveBlockedReason={lineupLocked ? lineupLockedMessage : undefined}
        />
      </div>
      <ViewGuidePanel roomCode={snapshot.game.room_code} view="lineup" />
      <CaptainPanel
        boostExtra={getCaptainBoostExtra(staffEffects)}
        gameId={snapshot.game.id}
        roomCode={snapshot.game.room_code}
        squad={overview.squad}
        captainClubPlayerId={ownClub.captain_club_player_id}
        boostRank={ownClub.captain_boost_rank}
      />

      {currentFixture ? (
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
