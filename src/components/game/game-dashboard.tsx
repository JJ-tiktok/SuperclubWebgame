"use client";

import { Banknote, CalendarDays, Crown, ListOrdered, Medal, Sparkles, Target, Trophy } from "lucide-react";
import { useSearchParams } from "next/navigation";
import type { CSSProperties } from "react";
import { useLayoutEffect, useState } from "react";
import { claimLastPlaceBonusAction } from "@/app/games/actions/last-place-bonus";
import {
  formatMoney,
  formatSavedAt,
  formatStars,
  getClubStatusLabel,
  getEffectiveClubStatusLabel,
  normalizeView,
  type GameView,
} from "@/components/game/lib/dashboard-helpers";
import { ContinentalView } from "@/components/game/continental/continental-view";
import { PlayerHighlightsPanel } from "@/components/game/player-highlights-panel";
import { HallOfFameView } from "@/components/game/hall-of-fame-view";
import { PrestigeView } from "@/components/game/prestige-view";
import { PrestigeSeasonAwardsSummary } from "@/components/game/prestige-awards-summary";
import { MoodBanner, type Mood } from "@/components/game/art/game-art";
import { ChronicleView, SeasonPaper } from "@/components/game/chronicle-view";
import { OfficeView } from "@/components/game/office/office-view";
import { FinalSeasonBanner } from "@/components/game/final-season-banner";
import { GameEndView } from "@/components/game/game-end-view";
import { LobbySetupView } from "@/components/lobby/lobby-setup-view";
import { ViewGuidePanel } from "@/components/game/shared/view-guide-panel";
import { Metric, SmallInfo } from "@/components/game/shared/metric";
import { GameChangerChoices, useLaterChoiceIds } from "@/components/game/game-changer-choice-modal";
import { GameChangerPopup } from "@/components/game/game-changer-popup";
import { GameEventsDock } from "@/components/game/game-events-dock";
import { GameRealtimeBridge } from "@/components/game/game-realtime-bridge";
import { hydrateGameStoreIfNewer, useGameStore } from "@/components/game/game-store";
import { mergePendingGameChangerSnapshot } from "@/components/game/snapshot-freshness";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelDescription, PanelHeader, PanelTitle } from "@/components/ui/panel";
import { getPhaseLabel } from "@/lib/lobby/phases";
import { buildSeasonEndSummaryModel } from "@/lib/lobby/season-end-summary";
import { getManagerTasks, type ManagerTasks } from "@/lib/lobby/manager-tasks";
import { getCategoryStyle } from "@/lib/game/game-changer-ui";
import { getClubTheme } from "@/lib/lobby/theme";
import type { LobbyClub, LobbySnapshot } from "@/lib/lobby/types";
import { cn } from "@/lib/utils";

import { LastResultCard, NextStepHero, RoundPanel } from "@/components/game/dashboard/next-step";
import { GameHeader } from "@/components/game/shell/game-header";
import { GameSidebar, MobileBottomNav } from "@/components/game/shell/game-nav";
import { GameMusic } from "@/components/game/music-player";
import { TurnAttentionAlert } from "@/components/game/turn-attention-alert";
import { BottomStack, useDockHeightVariable } from "@/components/game/shared/bottom-stack";
import { GameChat } from "@/components/game/game-chat";
import { ClubOverviewView } from "@/components/game/views/club-views";
import { DeadlineView } from "@/components/game/views/deadline-view";
import { DraftView } from "@/components/game/views/draft-view";
import { LineupView } from "@/components/game/views/lineup-view";
import { MatchdayView } from "@/components/game/views/matchday-view";
import { SettingsView } from "@/components/game/views/settings-view";
import { TableView } from "@/components/game/views/table-view";
import { ScoutingView, TrainingView } from "@/components/game/views/training-scouting-views";
import { TransferMarketView } from "@/components/game/views/transfer-market-view";

const formatNumber = (value: number) => new Intl.NumberFormat("de-DE").format(value);

type GameDashboardProps = {
  activeView?: string;
  currentUserId: string;
  snapshot: LobbySnapshot;
};

type ViewProps = {
  currentTurnClub: LobbyClub | undefined;
  currentUserId: string;
  isHost: boolean;
  ownClub: LobbyClub | undefined;
  snapshot: LobbySnapshot;
  tasks: ManagerTasks;
};

export function GameDashboard(props: GameDashboardProps) {
  const storeSnapshot = useGameStore((state) => state.snapshot);

  useLayoutEffect(() => {
    hydrateGameStoreIfNewer(props.snapshot);
  }, [props.snapshot]);

  const snapshot = mergePendingGameChangerSnapshot(props.snapshot, storeSnapshot);

  return <GameDashboardContent {...props} snapshot={snapshot} />;
}

function GameDashboardContent({ activeView, currentUserId, snapshot }: GameDashboardProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [bottomBar, setBottomBar] = useState<HTMLDivElement | null>(null);
  useDockHeightVariable(bottomBar);
  const view = normalizeView(activeView, snapshot.game.phase);
  const ownClub = snapshot.clubs.find((club) => club.clerk_user_id === currentUserId);
  const theme = getClubTheme(ownClub);
  const isHost = snapshot.game.host_clerk_user_id === currentUserId;
  const currentTurnClub = snapshot.clubs.find((club) => club.id === snapshot.game.current_turn_club_id);
  // One derivation for header counter, dashboard, navigation badges and the turn banner.
  const tasks = getManagerTasks(snapshot, currentUserId);
  const viewProps: ViewProps = { currentTurnClub, currentUserId, isHost, ownClub, snapshot, tasks };
  const pendingChoices = snapshot.club_overview?.pending_game_changer_choices ?? [];
  const laterChoices = useLaterChoiceIds(snapshot.game.id, currentUserId);
  // Decisions come first; reports wait while a decision dialog shows.
  const choiceDialogShowing = !laterChoices.ready || pendingChoices.some((choice) => !laterChoices.ids.has(choice.id));

  return (
    <main
      className="flex min-h-dvh flex-col text-[var(--sc-text)]"
      style={
        {
          "--club-color": theme.color,
          "--club-text": theme.text,
          "--club-rgb": theme.rgb,
          "--club-soft": theme.soft,
          "--club-border": theme.border,
          background:
            "radial-gradient(circle at 18% 0%, rgba(var(--club-rgb), 0.22), transparent 34rem), var(--sc-bg)",
        } as CSSProperties
      }
    >
      <GameRealtimeBridge currentUserId={currentUserId} currentView={view} snapshot={snapshot} />
      <BottomStack />
      <GameMusic phase={snapshot.game.phase} />
      <TurnAttentionAlert currentUserId={currentUserId} currentView={view} snapshot={snapshot} />
      <GameChat currentUserId={currentUserId} snapshot={snapshot} />
      <GameChangerPopup
        suspended={choiceDialogShowing}
        clubs={snapshot.clubs}
        gameId={snapshot.game.id}
        news={snapshot.match_news}
        ownClubId={ownClub?.id}
        pendingEffects={snapshot.club_overview?.pending_effects ?? []}
        roomCode={snapshot.game.room_code}
      />
      <GameChangerChoices
        choices={pendingChoices}
        choicesLoaded={Boolean(snapshot.club_overview)}
        currentUserId={currentUserId}
        gameId={snapshot.game.id}
        roomCode={snapshot.game.room_code}
        squad={snapshot.club_overview?.squad ?? []}
      />
      <div className="flex-1 px-3 pb-6 sm:px-6 lg:px-8 lg:pt-6">
        <div
          className={cn(
            "mx-auto grid w-full max-w-[1480px] gap-4 transition-[grid-template-columns] sm:gap-5",
            sidebarCollapsed ? "lg:grid-cols-[76px_minmax(0,1fr)]" : "lg:grid-cols-[248px_minmax(0,1fr)]",
          )}
        >
          <aside className="hidden lg:sticky lg:top-6 lg:block lg:max-h-[calc(100dvh-3rem)] lg:self-start lg:overflow-y-auto sc-scroll">
            <GameSidebar
              activeView={view}
              collapsed={sidebarCollapsed}
              isHost={isHost}
              onToggle={() => setSidebarCollapsed((value) => !value)}
              snapshot={snapshot}
              tasks={tasks}
            />
          </aside>

          <section className="min-w-0 space-y-4 sm:space-y-5">
            <GameHeader ownClub={ownClub} snapshot={snapshot} tasks={tasks} />
            {snapshot.game.phase === "lobby" ? (
              <>
                <StatusGrid {...viewProps} />
                <LobbySetupView isHost={isHost} ownClub={ownClub} snapshot={snapshot} />
              </>
            ) : (
              <>
                {VIEW_BANNERS[view] ? <MoodBanner {...VIEW_BANNERS[view]} /> : null}
                {renderView(view, viewProps)}
              </>
            )}
          </section>
        </div>
      </div>
      <div className="sticky bottom-0 z-30" ref={setBottomBar}>
        <GameEventsDock
          clubs={snapshot.clubs}
          gameId={snapshot.game.id}
          news={snapshot.match_news}
          ownClubId={ownClub?.id}
        />
        <MobileBottomNav activeView={view} isHost={isHost} snapshot={snapshot} tasks={tasks} />
      </div>
    </main>
  );
}

/** Next step plus the round status, side by side on wide screens. */
function StatusGrid({ currentUserId, ownClub, snapshot, tasks }: ViewProps) {
  return (
    <div className="grid grid-cols-1 items-start gap-4 [&>*]:min-w-0 xl:grid-cols-[minmax(0,1.8fr)_minmax(280px,1fr)]">
      <NextStepHero ownClub={ownClub} snapshot={snapshot} tasks={tasks} />
      <div className="space-y-4">
        <RoundPanel currentUserId={currentUserId} snapshot={snapshot} tasks={tasks} />
        <LastResultCard snapshot={snapshot} />
      </div>
    </div>
  );
}

function LastPlaceBonusPanel({ snapshot }: { ownClub: LobbyClub; snapshot: LobbySnapshot }) {
  const searchParams = useSearchParams();
  const comebackError = searchParams.get("comeback_error");
  const bonus = snapshot.club_overview?.last_place_bonus;
  const comebackErrorMessage = getComebackBonusErrorMessage(comebackError);
  if (!bonus) {
    return null;
  }

  if (bonus.blocked_reason === "consecutive_last") {
    return (
      <Panel className="border-rose-800/60 bg-rose-950/20" id="comeback-bonus">
        <div className="p-4">
          <p className="text-xs font-medium uppercase text-rose-400">Comeback-Bonus</p>
          <p className="mt-1 text-sm text-zinc-300">
            Zweite Saison in Folge Letzter in der Managerwertung: kein Comeback-Bonus, aber weiterhin −3 Prestige.
          </p>
        </div>
      </Panel>
    );
  }

  if (!bonus.eligible && !bonus.pending_game_changer_choice) {
    return null;
  }

  const moneyLabel = "5 Mio.";

  return (
    <Panel className="border-amber-700/60 bg-amber-950/20" id="comeback-bonus">
      <PanelHeader>
        <div>
          <PanelTitle>Comeback-Bonus</PanelTitle>
          <PanelDescription>
            Du warst Letzter in der Managerwertung. Wähle einen einmaligen Bonus für diese Saisonpause.
          </PanelDescription>
        </div>
      </PanelHeader>
      {comebackErrorMessage ? (
        <p className="px-4 pb-2 text-sm text-rose-300">{comebackErrorMessage}</p>
      ) : null}
      {bonus.pending_game_changer_choice ? (
        <p className="px-4 pb-4 text-sm text-zinc-300">
          Deine Game-Changer-Auswahl ist offen — wähle eine Karte im Dialog.
        </p>
      ) : (
        <div className="grid gap-3 px-4 pb-4 md:grid-cols-3">
          <form action={claimLastPlaceBonusAction}>
            <input type="hidden" name="game_id" value={snapshot.game.id} />
            <input type="hidden" name="room_code" value={snapshot.game.room_code} />
            <input type="hidden" name="bonus_type" value="training" />
            <Button className="h-auto w-full flex-col items-start gap-1 py-3" type="submit" variant="secondary">
              <span className="font-semibold">Trainingslager</span>
              <span className="text-xs font-normal text-zinc-400">+1 Trainingseinheit in dieser Saisonpause</span>
            </Button>
          </form>
          <form action={claimLastPlaceBonusAction}>
            <input type="hidden" name="game_id" value={snapshot.game.id} />
            <input type="hidden" name="room_code" value={snapshot.game.room_code} />
            <input type="hidden" name="bonus_type" value="money" />
            <Button className="h-auto w-full flex-col items-start gap-1 py-3" type="submit" variant="secondary">
              <span className="font-semibold">Finanzspritze</span>
              <span className="text-xs font-normal text-zinc-400">+{moneyLabel} aufs Vereinskonto</span>
            </Button>
          </form>
          <form action={claimLastPlaceBonusAction}>
            <input type="hidden" name="game_id" value={snapshot.game.id} />
            <input type="hidden" name="room_code" value={snapshot.game.room_code} />
            <input type="hidden" name="bonus_type" value="game_changer" />
            <Button className="h-auto w-full flex-col items-start gap-1 py-3" type="submit" variant="secondary">
              <span className="font-semibold">Neue Impulse</span>
              <span className="text-xs font-normal text-zinc-400">2 Karten ziehen, 1 wählen (gute Nachrichten und Geheimwaffen)</span>
            </Button>
          </form>
        </div>
      )}
    </Panel>
  );
}

function getComebackBonusErrorMessage(code: string | null): string | null {
  switch (code) {
    case "no_cards":
      return "Keine passenden Game-Changer-Karten in der Datenbank gefunden (gute Nachrichten / Geheimwaffen). Bitte prüfen, ob die Karten-Seeds geladen sind.";
    case "choice_open":
      return "Deine Kartenauswahl ist bereits offen — nutze den Dialog oben auf der Seite.";
    case "not_eligible":
      return "Comeback-Bonus ist in dieser Saison nicht (mehr) verfügbar.";
    case "wrong_phase":
      return "Comeback-Bonus kann nur in der Saisonpause eingelöst werden.";
    case "invalid_type":
      return "Ungültige Bonus-Auswahl.";
    default:
      return null;
  }
}

function DashboardView(props: ViewProps) {
  const { isHost, ownClub, snapshot } = props;
  const seasonNumber = Number(snapshot.game.settings?.seasonNumber ?? 1);
  const prestige = snapshot.prestige;
  const ownPrestige = prestige?.clubs.find((club) => club.club_id === ownClub?.id)?.prestige_points ?? 0;

  return (
    <div className="space-y-4 sm:space-y-5">
      <StatusGrid {...props} />
      <FinalSeasonBanner game={snapshot.game} />
      {snapshot.game.phase === "season_end" ? (
        <MoodBanner mood="season-end" text="Zeit für den Rückblick. Danach beginnt die Planung für die nächste Saison." title={`Saison ${seasonNumber} ist vorbei`} />
      ) : null}
      {snapshot.game.phase === "season_end" && snapshot.history?.papers[0]?.season_number === seasonNumber ? <SeasonPaper paper={snapshot.history.papers[0]} /> : null}
      {snapshot.game.phase === "season_end" ? <SeasonEndSummary isHost={isHost} ownClub={ownClub} snapshot={snapshot} /> : null}
      {snapshot.game.phase === "off_season" && ownClub ? <LastPlaceBonusPanel ownClub={ownClub} snapshot={snapshot} /> : null}

      {prestige?.game_completed ? (
        <Panel className="border-amber-700/60 bg-amber-950/30">
          <PanelHeader>
            <div>
              <PanelTitle className="text-amber-100">Spiel beendet</PanelTitle>
              <PanelDescription>
                {prestige.winner_club_name
                  ? `${prestige.winner_club_name} gewinnt mit ${prestige.clubs.find((club) => club.club_id === prestige.winner_club_id)?.prestige_points ?? 0} Prestige.`
                  : "Das Spiel ist abgeschlossen."}
              </PanelDescription>
            </div>
            <Crown size={18} className="text-amber-300" aria-hidden />
          </PanelHeader>
        </Panel>
      ) : null}

      {ownClub ? (
        <section aria-label="Vereinszahlen" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Metric icon={Banknote} label="Budget" value={formatMoney(ownClub.money)} detail="Kontostand" />
          <Metric icon={Sparkles} label="Kaderstärke" value={`${formatStars(snapshot.club_overview?.finance.squad_stars ?? ownClub.squad_stars ?? 0)} Sterne`} detail="gesamter Kader" />
          <Metric
            icon={Target}
            label="Positionierung"
            value={ownClub.season_rank ? `Platz ${ownClub.season_rank}` : "–"}
            detail={getEffectiveClubStatusLabel(ownClub, seasonNumber)}
          />
          {prestige?.enabled ? (
            <Metric
              icon={Medal}
              label="Prestige"
              value={`${formatNumber(ownPrestige)} / ${formatNumber(prestige.target)}`}
              detail={prestige.is_final_season ? "finale Saison läuft" : "bis zum Spielsieg"}
            />
          ) : null}
        </section>
      ) : null}

      {snapshot.club_overview?.squad?.length ? (
        <PlayerHighlightsPanel roomCode={snapshot.game.room_code} squad={snapshot.club_overview.squad} />
      ) : null}

      <ViewGuidePanel roomCode={snapshot.game.room_code} view="dashboard" />
    </div>
  );
}

function SeasonEndSummary({
  isHost,
  ownClub,
  snapshot,
}: {
  isHost: boolean;
  ownClub: LobbyClub | undefined;
  snapshot: LobbySnapshot;
}) {
  const seasonNumber = Number(snapshot.game.settings?.seasonNumber ?? 1);
  const summary = buildSeasonEndSummaryModel({
    finance: snapshot.club_overview?.finance,
    matchNews: snapshot.match_news,
    ownClub,
    season: snapshot.season,
    settings: snapshot.game.settings,
  });
  const gameEnds = summary.nextPhase === "completed";
  const nextStepTitle = summary.goesToContinentalCup
    ? "Nächster Schritt: Continental Cup"
    : gameEnds
      ? "Nächster Schritt: Endabrechnung"
    : summary.continentalCupSkipped
      ? "Nächster Schritt: Saisonpause (Cup entfällt)"
      : "Nächster Schritt: neue Saisonpause";
  const nextStepText = summary.goesToContinentalCup
    ? summary.ownClubQualified
      ? "Du bist im Continental Cup dabei. Nach der Bestätigung wechselt der Host ins Turnier."
      : "Kein qualifizierter Club von dir — der Continental Cup läuft mit den anderen Teilnehmern und CPU-Teams."
    : gameEnds
      ? "Das war die letzte Saison. Nach der Bestätigung steht fest, wer mit dem höchsten Prestige gewinnt."
    : summary.continentalCupSkipped
      ? "In dieser geraden Saison hat kein Club mindestens Mittleren Tabellenplatz erreicht. Der Cup wird übersprungen."
      : `Nach der Bestätigung startet Saison ${seasonNumber + 1} mit der Finanzphase der neuen Saisonpause.`;

  if (!summary.hasSeasonData) {
    return (
      <Panel className="border-amber-800/70 bg-amber-950/20" id="saisonbilanz">
        <PanelHeader>
          <div>
            <PanelTitle>Saisonabschluss</PanelTitle>
            <PanelDescription>Saisonwertung wird geladen oder wurde noch nicht berechnet.</PanelDescription>
          </div>
          <Trophy size={18} className="text-amber-300" aria-hidden />
        </PanelHeader>
        <p className="text-sm text-amber-100/85">
          {summary.setupError ?? "Sobald die Saisonwertung verfügbar ist, erscheinen hier Platzierungen, Ereignisse und der nächste Schritt."}
        </p>
      </Panel>
    );
  }

  return (
    <Panel id="saisonbilanz">
      <PanelHeader>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <PanelTitle>Saison abgeschlossen</PanelTitle>
            <Badge tone={summary.goesToContinentalCup ? "blue" : summary.continentalCupSkipped ? "neutral" : "green"}>
              {summary.goesToContinentalCup
                ? "Continental Cup folgt"
                : gameEnds
                  ? "Endabrechnung folgt"
                : summary.continentalCupSkipped
                  ? "Cup entfällt"
                  : "Saisonpause folgt"}
            </Badge>
          </div>
          <PanelDescription>Saison {seasonNumber} ist ausgewertet. Bestätige oben die Saisonbilanz, danach startet der Host die nächste Phase.</PanelDescription>
        </div>
        <Trophy size={18} className="text-[var(--club-text)]" aria-hidden />
      </PanelHeader>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
        <Metric icon={CalendarDays} label="Saison" value={`#${seasonNumber}`} detail="abgeschlossen" />
        <Metric
          icon={Crown}
          label="Manager-Sieger"
          value={summary.topManagers[0]?.club_name ?? "-"}
          detail={summary.topManagers[0] ? `${summary.topManagers[0].season_score} Score` : "noch offen"}
        />
        <Metric
          icon={Trophy}
          label="Liga-Sieger"
          value={summary.leagueWinner?.participant.display_name ?? "-"}
          detail="kosmetische Saison-Tabelle"
        />
        <Metric
          icon={ListOrdered}
          label="Spiele"
          value={`${summary.completedFixtureCount}/${summary.totalFixtureCount}`}
          detail="abgeschlossen"
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-md border border-zinc-800 bg-zinc-900/60 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase text-zinc-500">Managerwertung</p>
              <p className="mt-1 text-sm text-zinc-400">Top 3 nach Siegpunkten aus Spielen gegen andere Manager.</p>
            </div>
            <Badge>Top 3</Badge>
          </div>
          <div className="mt-3 space-y-2">
            {summary.topManagers.map((standing) => (
              <div
                className={cn(
                  "flex flex-wrap items-center justify-between gap-3 rounded-md border p-3",
                  standing.club_id === ownClub?.id
                    ? "border-[var(--club-border)] bg-[var(--club-soft)]"
                    : "border-zinc-800 bg-zinc-950/50",
                )}
                key={standing.club_id}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-zinc-700 bg-zinc-950 text-sm font-semibold text-zinc-50">
                    #{standing.rank}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-zinc-50">{standing.club_name}</p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {standing.season_match_points} Siegpunkte (Manager-Spiele)
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone="blue">{standing.season_score} Score</Badge>
                  <Badge>{getClubStatusLabel(standing.status)}</Badge>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-md border border-zinc-800 bg-zinc-900/60 p-4">
          <p className="text-xs font-medium uppercase text-zinc-500">Dein Abschluss</p>
          {summary.ownStanding ? (
            <>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <SmallInfo label="Platz" value={`#${summary.ownStanding.rank}`} />
                <SmallInfo label="Score" value={String(summary.ownStanding.season_score)} />
                <SmallInfo label="Status" value={getClubStatusLabel(summary.ownStanding.status)} />
                <SmallInfo label="Attraktivität" value={`${summary.ownStanding.attractiveness_stars} Sterne`} />
                <SmallInfo label="Kadersterne" value={String(summary.ownStanding.squad_stars)} />
                <SmallInfo label="Saisonpunkte" value={String(summary.ownStanding.season_match_points)} />
              </div>
              <div className="mt-3 rounded-md border border-zinc-800 bg-zinc-950/60 p-3">
                <p className="text-xs font-medium uppercase text-zinc-500">Finance-Ausblick</p>
                <p className="mt-1 text-lg font-semibold text-zinc-50">{formatMoney(summary.finance?.projected_net ?? 0)}</p>
                <p className="mt-1 text-xs text-zinc-500">Stadion + Prämie minus Gehälter, gebucht beim Start der Finance-Phase.</p>
              </div>
              {snapshot.prestige?.enabled ? (
                <div className="mt-3 rounded-md border border-zinc-800 bg-zinc-950/60 p-3">
                  <PrestigeSeasonAwardsSummary
                    awards={snapshot.prestige.own_awards}
                    seasonNumber={seasonNumber}
                  />
                </div>
              ) : null}
            </>
          ) : (
            <p className="mt-3 text-sm text-zinc-400">Dein Verein ist in der Managerwertung noch nicht verfügbar.</p>
          )}
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_360px]">
        <div className="rounded-md border border-zinc-800 bg-zinc-900/60 p-4">
          <p className="text-xs font-medium uppercase text-zinc-500">Ereignisse</p>
          {summary.highlightNews.length > 0 ? (
            <div className="mt-3 space-y-2">
              {summary.highlightNews.map((news) => (
                <div className="rounded-md border border-zinc-800 bg-zinc-950/50 p-3" key={news.id}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium text-zinc-100">{news.headline}</p>
                    <Badge tone={news.category === "injury" ? "red" : "blue"}>{getCategoryStyle(news.category).label}</Badge>
                  </div>
                  {news.detail ? <p className="mt-1 text-sm text-zinc-400">{news.detail}</p> : null}
                  <p className="mt-2 text-xs text-zinc-600">{formatSavedAt(news.created_at)}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-zinc-400">Keine Ereignisse für diese Saison geloggt.</p>
          )}
        </div>

        <div className="rounded-md border border-[var(--club-border)] bg-[var(--club-soft)] p-4">
          <p className="text-xs font-medium uppercase text-zinc-500">Nächster Schritt</p>
          <p className="mt-1 text-lg font-semibold text-zinc-50">{nextStepTitle}</p>
          <p className="mt-2 text-sm text-zinc-400">{nextStepText}</p>
          <div className="mt-4 rounded-md border border-zinc-800 bg-zinc-950/55 p-3 text-sm text-zinc-300">
            <p>
              {isHost
                ? "Sobald alle die Saisonbilanz bestätigt haben, startest du oben die nächste Phase."
                : "Bestätige oben die Saisonbilanz. Sobald alle fertig sind, startet der Host die nächste Phase."}
            </p>
            <p className="mt-2 text-xs text-zinc-500">Zielphase: {getPhaseLabel(summary.nextPhase)}</p>
          </div>
        </div>
      </div>
    </Panel>
  );
}

/** Title pictures. Views without one start with their own picture or with the work itself. */
const VIEW_BANNERS: Partial<Record<GameView, { mood: Mood; text: string; title: string }>> = {
  continental: { mood: "cup", title: "Continental Cup", text: "Eine Nacht, ein Gegner, ein Pokal." },
  office: { mood: "office", title: "Dein Büro", text: "Verträge, Vorstand und die großen Entscheidungen." },
  scouting: { mood: "scouting", title: "Scouting", text: "Irgendwo da draußen spielt dein nächster Star." },
  squad: { mood: "squad", title: "Dein Kader", text: "Deine Mannschaft und die der Konkurrenz." },
  table: { mood: "table", title: "Tabelle", text: "Nur einer holt den Titel." },
  training: { mood: "offseason", title: "Training", text: "Hier werden aus Talenten Stars." },
};

function renderView(
  view: GameView,
  props: ViewProps,
) {
  if (view === "dashboard") {
    return <DashboardView {...props} />;
  }

  if (view === "settings") {
    return <SettingsView isHost={props.isHost} snapshot={props.snapshot} />;
  }

  if (view === "draft") {
    return <DraftView ownClub={props.ownClub} snapshot={props.snapshot} />;
  }

  if (view === "training") {
    return <TrainingView isHost={props.isHost} ownClub={props.ownClub} snapshot={props.snapshot} />;
  }

  if (view === "scouting") {
    return <ScoutingView isHost={props.isHost} ownClub={props.ownClub} snapshot={props.snapshot} />;
  }

  if (view === "grounds" || view === "squad") {
    return <ClubOverviewView focus={view} ownClub={props.ownClub} snapshot={props.snapshot} />;
  }

  if (view === "transfer") {
    return <TransferMarketView ownClub={props.ownClub} snapshot={props.snapshot} />;
  }

  if (view === "lineup") {
    return <LineupView ownClub={props.ownClub} snapshot={props.snapshot} />;
  }

  if (view === "deadline") {
    return <DeadlineView isHost={props.isHost} ownClub={props.ownClub} snapshot={props.snapshot} />;
  }

  if (view === "matchday") {
    return <MatchdayView isHost={props.isHost} ownClub={props.ownClub} snapshot={props.snapshot} />;
  }

  if (view === "continental") {
    return <ContinentalView isHost={props.isHost} ownClub={props.ownClub} snapshot={props.snapshot} />;
  }

  if (view === "table") {
    return <TableView ownClub={props.ownClub} snapshot={props.snapshot} />;
  }

  if (view === "hall_of_fame") {
    return <HallOfFameView hallOfFame={props.snapshot.hall_of_fame} roomCode={props.snapshot.game.room_code} />;
  }

  if (view === "prestige") {
    return (
      <PrestigeView
        ownClubId={props.ownClub?.id}
        prestige={props.snapshot.prestige}
        roomCode={props.snapshot.game.room_code}
        snapshot={props.snapshot}
      />
    );
  }

  if (view === "office") {
    return <OfficeView ownClub={props.ownClub} snapshot={props.snapshot} />;
  }

  if (view === "chronicle") {
    return <ChronicleView ownClub={props.ownClub} snapshot={props.snapshot} />;
  }

  if (view === "game_end") {
    return <GameEndView ownClub={props.ownClub} snapshot={props.snapshot} />;
  }

  return null;
}
