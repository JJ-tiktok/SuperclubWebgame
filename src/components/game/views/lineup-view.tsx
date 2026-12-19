"use client";

import {
  ClipboardList,
  Shield,
  Users,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { getLineupLockValidation } from "@/lib/lobby/lineup-lock-validation";
import { OpponentIntelPanel } from "@/components/game/opponent-intel-panel";
import { ViewGuidePanel } from "@/components/game/shared/view-guide-panel";
import { Metric } from "@/components/game/shared/metric";
import { GameLineupBoard } from "@/components/game/game-lineup-board";
import { CaptainPanel } from "@/components/game/captain-panel";
import { Panel, PanelDescription, PanelHeader, PanelTitle } from "@/components/ui/panel";
import { getCaptainBoostExtra } from "@/lib/lobby/lineup-power";
import { hasFitGoalkeeper, shouldUseDefaultGivenKeeper } from "@/lib/lobby/lineup-assignments";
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
      <Panel className="border-[var(--club-border)] bg-zinc-950/85">
        <PanelHeader>
          <div>
            <PanelTitle>Aufstellung</PanelTitle>
            <PanelDescription>Kaderdaten werden geladen.</PanelDescription>
          </div>
          <Shield size={18} className="text-[var(--club-color)]" aria-hidden />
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
    "Die Aufstellung ist durch einen Karteneffekt bis zum naechsten Spiel gesperrt und kann nicht geaendert werden.";
  const useDefaultGivenKeeper = shouldUseDefaultGivenKeeper({
    lineupPlayers: overview.squad,
    squadPlayers: overview.squad,
  });
  const savedLineupValidation = getLineupLockValidation(overview.squad, {
    implicitDefaultGoalkeeper: useDefaultGivenKeeper,
  });
  const hasGoalkeeper = hasFitGoalkeeper(lineupCards);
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

  return (
    <div className="space-y-4">
      <ViewGuidePanel roomCode={snapshot.game.room_code} view="lineup" />
      {lineupLocked ? (
        <div className="rounded-md border border-amber-700 bg-amber-950/40 p-3 text-sm text-amber-100">
          {lineupLockedMessage}
        </div>
      ) : null}
      {lineupError === "unavailable" ? (
        <div className="rounded-md border border-amber-700 bg-amber-950/40 p-3 text-sm text-amber-100">
          Verletzte oder gesperrte Spieler koennen nicht in der Startelf stehen. Entferne sie aus der Aufstellung und
          speichere erneut.
        </div>
      ) : null}
      {lineupError === "incomplete" ? (
        <div className="rounded-md border border-amber-700 bg-amber-950/40 p-3 text-sm text-amber-100">
          Die Aufstellung ist unvollstaendig oder die Formation passt nicht. Pruefe alle Slots
          {useDefaultGivenKeeper ? " (Given zaehlt als Torwart)" : ""} und speichere erneut.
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
        <div className="rounded-md border border-amber-700 bg-amber-950/40 p-3 text-sm text-amber-100">
          Die gespeicherte Aufstellung ist noch nicht spielbereit ({savedLineupValidation.starterCount}/11 Feldspieler
          {useDefaultGivenKeeper ? ", Given als Torwart" : ""}). Besetze alle Slots und speichere.
        </div>
      ) : null}
      <Panel className="border-[var(--club-border)] bg-zinc-950/85">
        <PanelHeader>
          <div>
            <PanelTitle>Aufstellung</PanelTitle>
            <PanelDescription>Ziehe Karten in Positionsfelder. Ohne Torwart wird Given als 1-Stern-Default eingesetzt.</PanelDescription>
          </div>
          <Shield size={18} className="text-[var(--club-color)]" aria-hidden />
        </PanelHeader>
        <div className="grid gap-3 md:grid-cols-3">
          <Metric detail="aktueller Kader" icon={Users} label="Spieler" value={`${overview.squad.length}`} />
          <Metric detail={hasGoalkeeper ? "eigener Keeper" : "Default Given aktiv"} icon={Shield} label="Torwart" value={hasGoalkeeper ? "vorhanden" : "Given"} />
          <Metric detail="lokale Preview" icon={ClipboardList} label="Status" value="Drag & Drop" />
        </div>
      </Panel>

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
    </div>
  );
}
