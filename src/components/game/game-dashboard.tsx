"use client";

import { UserButton } from "@clerk/nextjs";
import {
  ArrowLeft,
  Award,
  Banknote,
  Building2,
  CalendarDays,
  ClipboardList,
  Crown,
  Dumbbell,
  Gavel,
  Home,
  ListOrdered,
  MapIcon,
  Medal,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  Play,
  Settings,
  Shield,
  ShoppingCart,
  Sparkles,
  Target,
  Trophy,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { CSSProperties, } from "react";
import { useLayoutEffect, useState } from "react";
import {
  advancePhaseAction,
  setPhaseDoneAction,
  setReadyFromDashboardAction,
  startGameFromDashboardAction,
} from "@/app/games/actions/lobby";
import { claimLastPlaceBonusAction } from "@/app/games/actions/last-place-bonus";
import {
  formatMoney,
  formatSavedAt,
  formatSavedLine,
  formatStars,
  getClubStatusLabel,
  getEffectiveClubStatusLabel,
  getTurnFallback,
  normalizeView,
  type GameView,
} from "@/components/game/lib/dashboard-helpers";
import { ContinentalView } from "@/components/game/continental/continental-view";
import { PlayerHighlightsPanel } from "@/components/game/player-highlights-panel";
import { HallOfFameView } from "@/components/game/hall-of-fame-view";
import { PrestigeView } from "@/components/game/prestige-view";
import { PrestigeSeasonAwardsSummary } from "@/components/game/prestige-awards-summary";
import { FinalSeasonBanner } from "@/components/game/final-season-banner";
import { GameEndView } from "@/components/game/game-end-view";
import { LobbySetupView } from "@/components/lobby/lobby-setup-view";
import { ViewGuidePanel } from "@/components/game/shared/view-guide-panel";
import { Metric, SmallInfo } from "@/components/game/shared/metric";
import { ActiveEffectsChip } from "@/components/game/active-effects-chip";
import { GameChangerChoiceModal } from "@/components/game/game-changer-choice-modal";
import { DevAdminMenu } from "@/components/dev/dev-admin-menu";
import { isDevEnvironment } from "@/lib/dev/dev-tools";
import { GameChangerPopup } from "@/components/game/game-changer-popup";
import { GameEventsDock } from "@/components/game/game-events-dock";
import { GameRealtimeBridge } from "@/components/game/game-realtime-bridge";
import { hydrateGameStoreIfNewer, useGameStore } from "@/components/game/game-store";
import { mergePendingGameChangerSnapshot } from "@/components/game/snapshot-freshness";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelDescription, PanelHeader, PanelTitle } from "@/components/ui/panel";
import { getPhaseLabel, isFinalSeason } from "@/lib/lobby/phases";
import { buildSeasonEndSummaryModel } from "@/lib/lobby/season-end-summary";
import { isClubStatusOverrideActive } from "@/lib/lobby/club-status";
import { canStartLobby } from "@/lib/lobby/rules";
import { getClubTheme } from "@/lib/lobby/theme";
import type {
  LobbyClub,
  LobbySnapshot,
} from "@/lib/lobby/types";
import { cn } from "@/lib/utils";

import { getManagerDone } from "@/components/game/dashboard-shared";
import { TurnAttentionAlert } from "@/components/game/turn-attention-alert";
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

type GameDashboardProps = {
  activeView?: string;
  currentUserId: string;
  snapshot: LobbySnapshot;
};

const mainMenu: Array<{ id: GameView; label: string; icon: typeof Home }> = [
  { id: "dashboard", label: "Dashboard", icon: Home },
  { id: "squad", label: "Kaderuebersicht", icon: Users },
  { id: "grounds", label: "Vereinsgelaende", icon: Building2 },
  { id: "lineup", label: "Aufstellung", icon: Shield },
  { id: "matchday", label: "Spieltagsuebersicht", icon: CalendarDays },
  { id: "transfer", label: "Transfermarkt", icon: ShoppingCart },
  { id: "table", label: "Tabelle", icon: Trophy },
  { id: "prestige", label: "Prestige", icon: Medal },
  { id: "hall_of_fame", label: "Hall of Fame", icon: Award },
  { id: "settings", label: "Settings", icon: Settings },
];

const phaseMenu: Array<{ id: GameView; label: string; icon: typeof Home; phases: string[] }> = [
  { id: "draft", label: "Draft", icon: ClipboardList, phases: ["draft"] },
  { id: "training", label: "Training", icon: Dumbbell, phases: ["off_season", "offseason_training"] },
  { id: "scouting", label: "Scouting", icon: MapIcon, phases: ["off_season", "offseason_scouting"] },
  { id: "deadline", label: "Deadline Day", icon: Gavel, phases: ["deadline_day"] },
  { id: "continental", label: "Continental Cup", icon: Trophy, phases: ["champions_league"] },
];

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
  const view = normalizeView(activeView, snapshot.game.phase);
  const ownClub = snapshot.clubs.find((club) => club.clerk_user_id === currentUserId);
  const theme = getClubTheme(ownClub);
  const isHost = snapshot.game.host_clerk_user_id === currentUserId;
  const startState = canStartLobby(snapshot.game, snapshot.clubs, currentUserId);
  const currentTurnClub = snapshot.clubs.find((club) => club.id === snapshot.game.current_turn_club_id);
  const ownMember = snapshot.members.find((member) => member.clerk_user_id === currentUserId);
  const phaseDoneCount =
    snapshot.game.phase === "lobby"
      ? snapshot.clubs.filter((club) => club.is_ready).length
      : snapshot.members.filter((member) => member.phase_done).length;
  const phaseDoneTotal = snapshot.game.phase === "lobby" ? snapshot.clubs.length : snapshot.members.length;
  const allPhaseDone = snapshot.game.phase === "lobby" ? startState.ok : phaseDoneTotal > 0 && phaseDoneCount === phaseDoneTotal;

  return (
    <main
      className="min-h-screen px-3 pb-6 text-zinc-100 sm:px-6 lg:px-8 lg:pt-6"
      style={
        {
          "--club-color": theme.color,
          "--club-rgb": theme.rgb,
          "--club-soft": theme.soft,
          "--club-border": theme.border,
          background:
            "radial-gradient(circle at 18% 0%, rgba(var(--club-rgb), 0.32), transparent 34rem), linear-gradient(135deg, var(--club-soft), #050609 62%)",
        } as CSSProperties
      }
    >
      <GameRealtimeBridge currentUserId={currentUserId} currentView={view} snapshot={snapshot} />
      <TurnAttentionAlert currentUserId={currentUserId} snapshot={snapshot} />
      <GameChat currentUserId={currentUserId} snapshot={snapshot} />
      <GameChangerPopup
        clubs={snapshot.clubs}
        gameId={snapshot.game.id}
        news={snapshot.match_news}
        ownClubId={ownClub?.id}
        pendingEffects={snapshot.club_overview?.pending_effects ?? []}
        roomCode={snapshot.game.room_code}
      />
      {(snapshot.club_overview?.pending_game_changer_choices ?? []).slice(0, 1).map((choice) => (
        <GameChangerChoiceModal
          key={choice.id}
          choice={choice}
          gameId={snapshot.game.id}
          roomCode={snapshot.game.room_code}
          squad={snapshot.club_overview?.squad ?? []}
        />
      ))}
      <MobileGameNav activeView={view} isHost={isHost} snapshot={snapshot} />
      <div
        className={cn(
          "mx-auto grid w-full max-w-[1480px] gap-4 pt-3 transition-[grid-template-columns] sm:gap-5 lg:pt-0",
          sidebarCollapsed ? "lg:grid-cols-[76px_minmax(0,1fr)]" : "lg:grid-cols-[270px_minmax(0,1fr)]",
        )}
      >
        <aside className="hidden lg:sticky lg:top-6 lg:block lg:self-start">
          <AppSidebar
            activeView={view}
            collapsed={sidebarCollapsed}
            isHost={isHost}
            onToggle={() => setSidebarCollapsed((value) => !value)}
            snapshot={snapshot}
          />
        </aside>

        <section className="min-w-0 space-y-5">
          <GameHeader
            currentTurnClub={currentTurnClub}
            allPhaseDone={allPhaseDone}
            isHost={isHost}
            ownClub={ownClub}
            ownMember={ownMember}
            phaseDoneCount={phaseDoneCount}
            phaseDoneTotal={phaseDoneTotal}
            snapshot={snapshot}
            startState={startState}
          />
          <FinalSeasonBanner game={snapshot.game} />
          {snapshot.game.phase === "off_season" && ownClub ? (
            <OffSeasonChecklist ownClub={ownClub} snapshot={snapshot} />
          ) : null}
          {snapshot.game.phase === "off_season" && ownClub ? (
            <LastPlaceBonusPanel ownClub={ownClub} snapshot={snapshot} />
          ) : null}
          {snapshot.game.phase === "lobby" ? (
            <LobbySetupView ownClub={ownClub} snapshot={snapshot} />
          ) : (
            renderView(view, {
              currentTurnClub,
              isHost,
              ownClub,
              snapshot,
            })
          )}
        </section>
      </div>
      <GameEventsDock
        clubs={snapshot.clubs}
        gameId={snapshot.game.id}
        news={snapshot.match_news}
        ownClubId={ownClub?.id}
      />
    </main>
  );
}

function AppSidebar({
  activeView,
  collapsed,
  isHost,
  onToggle,
  snapshot,
}: {
  activeView: GameView;
  collapsed: boolean;
  isHost: boolean;
  onToggle: () => void;
  snapshot: LobbySnapshot;
}) {
  return (
    <nav className="overflow-hidden rounded-lg border border-[var(--club-border)] bg-zinc-950/90 shadow-sm shadow-black/30">
      <div className="h-1.5 bg-[var(--club-color)]" />
      <div className="p-4">
        <div className={cn("flex items-start justify-between gap-2", collapsed ? "justify-center" : "")}>
          {!collapsed ? (
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase text-zinc-500">Superclub</p>
              <p className="mt-1 truncate text-lg font-semibold text-zinc-50">Room {snapshot.game.room_code}</p>
            </div>
          ) : null}
          <Button
            aria-label={collapsed ? "Menue ausklappen" : "Menue einklappen"}
            onClick={onToggle}
            size="icon"
            title={collapsed ? "Menue ausklappen" : "Menue einklappen"}
            type="button"
            variant="ghost"
          >
            {collapsed ? <PanelLeftOpen size={18} aria-hidden /> : <PanelLeftClose size={18} aria-hidden />}
          </Button>
        </div>

        <div className="mt-5 space-y-1">
          {snapshot.game.phase === "completed" ? (
            <MenuLink
              active={activeView === "game_end"}
              badge="Sieger"
              collapsed={collapsed}
              game={snapshot.game.room_code}
              item={{ id: "game_end", label: "Spielende", icon: Crown }}
            />
          ) : null}
          {mainMenu.map((item) => (
            <MenuLink active={activeView === item.id} collapsed={collapsed} game={snapshot.game.room_code} item={item} key={item.id} />
          ))}
        </div>

        <div className="mt-5 border-t border-zinc-800 pt-4">
          {!collapsed ? <p className="px-2 text-xs font-medium uppercase text-zinc-500">Sonderphasen</p> : null}
          <div className="mt-2 space-y-1">
            {phaseMenu.map((item) => (
              <MenuLink
                active={activeView === item.id}
                badge={item.phases.includes(snapshot.game.phase) ? "aktiv" : undefined}
                collapsed={collapsed}
                game={snapshot.game.room_code}
                item={item}
                key={item.id}
              />
            ))}
          </div>
        </div>

        {isDevEnvironment() && isHost ? (
          <div className="mt-5 border-t border-zinc-800 pt-4">
            <DevAdminMenu
              collapsed={collapsed}
              hostOnly
              isHost={isHost}
              roomCode={snapshot.game.room_code}
              variant="sidebar"
            />
          </div>
        ) : null}

        <div className="mt-5 border-t border-zinc-800 pt-4">
          {collapsed ? (
            <div className="flex justify-center">
              <Badge>{snapshot.game.phase.slice(0, 2)}</Badge>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3 rounded-md bg-zinc-900/70 px-3 py-2 text-sm">
                <span className="text-zinc-400">Phase</span>
                <Badge>{getPhaseLabel(snapshot.game.phase)}</Badge>
              </div>
              {isHost ? (
                <p className="mt-3 px-2 text-xs text-zinc-500">
                  Host-Tools sind oben rechts verfuegbar.
                  {isDevEnvironment() ? " Dev-Menue siehe Abschnitt unten." : null}
                </p>
              ) : null}
            </>
          )}
        </div>
      </div>
    </nav>
  );
}

/** Phones: a sticky bar with the current view; the full menu opens as a drawer. */
function MobileGameNav({ activeView, isHost, snapshot }: { activeView: GameView; isHost: boolean; snapshot: LobbySnapshot }) {
  const [open, setOpen] = useState(false);
  const [openedView, setOpenedView] = useState(activeView);
  if (openedView !== activeView) {
    setOpenedView(activeView);
    setOpen(false);
  }
  const label = [...mainMenu, ...phaseMenu].find((item) => item.id === activeView)?.label ?? "Menü";

  return (
    <>
      <div className="sticky top-0 z-30 -mx-3 flex items-center justify-between gap-3 border-b border-[var(--club-border)] bg-zinc-950/90 px-3 py-2 backdrop-blur sm:-mx-6 sm:px-6 lg:hidden">
        <button
          aria-expanded={open}
          className="inline-flex min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-sm font-semibold text-zinc-100 hover:bg-zinc-800"
          onClick={() => setOpen(true)}
          type="button"
        >
          <Menu size={18} aria-hidden />
          <span className="truncate">{label}</span>
        </button>
        <Badge className="shrink-0">{getPhaseLabel(snapshot.game.phase)}</Badge>
      </div>
      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menü">
          <button aria-label="Menü schließen" className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} type="button" />
          <div className="absolute inset-y-0 left-0 w-[85%] max-w-xs overflow-y-auto">
            <AppSidebar activeView={activeView} collapsed={false} isHost={isHost} onToggle={() => setOpen(false)} snapshot={snapshot} />
          </div>
        </div>
      ) : null}
    </>
  );
}

function MenuLink({
  active,
  badge,
  collapsed,
  game,
  item,
}: {
  active: boolean;
  badge?: string;
  collapsed: boolean;
  game: string;
  item: { id: GameView; label: string; icon: typeof Home };
}) {
  const Icon = item.icon;

  return (
    <Link
      className={cn(
        "flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition",
        collapsed ? "justify-center px-0" : "justify-between",
        active ? "bg-[var(--club-color)] text-white" : "text-zinc-300 hover:bg-zinc-900 hover:text-zinc-50",
      )}
      href={`/games/${game}?view=${item.id}`}
      title={collapsed ? item.label : undefined}
    >
      <span className={cn("flex min-w-0 items-center gap-2", collapsed ? "justify-center" : "")}>
        <Icon size={16} aria-hidden />
        {!collapsed ? <span className="truncate">{item.label}</span> : null}
      </span>
      {badge && !collapsed ? <span className="text-[11px] opacity-80">{badge}</span> : null}
    </Link>
  );
}

function OffSeasonChecklist({ ownClub, snapshot }: { ownClub: LobbyClub; snapshot: LobbySnapshot }) {
  const seasonNumber = Number(snapshot.game.settings?.seasonNumber ?? 1);
  const overview = snapshot.club_overview;

  // Training erledigt: alle Versuche aufgebraucht
  const trainingStatus = overview?.training.status;
  const trainingDone = trainingStatus
    ? trainingStatus.attempts_used >= trainingStatus.capacity_players
    : false;

  // Scouting erledigt: alle gezogenen Karten resolved und nichts mehr ziehbar
  const ownDraws = snapshot.scouting?.draws.filter((d) => d.club_id === ownClub.id) ?? [];
  const hasUnresolvedDraw = ownDraws.some((d) => d.status === "drawn");
  const scoutingStatus = snapshot.scouting?.status_by_club_id?.[ownClub.id];
  const scoutingCapacity = scoutingStatus?.capacity ?? 0;
  const scoutingDone = scoutingStatus?.finished ?? (!hasUnresolvedDraw && scoutingCapacity > 0 && ownDraws.length >= scoutingCapacity);

  // Investment erledigt: Eintrag in investments fuer aktuelle Saison existiert
  const investmentDone = (overview?.investments ?? []).some((inv) => inv.season_number === seasonNumber);

  const sponsorDone =
    Boolean(overview?.sponsor_contract) ||
    !overview?.sponsor_signing_allowed ||
    (overview?.available_sponsor_deals.length === 0 && (overview?.sponsor_history.length ?? 0) > 0);

  const lastPlaceBonus = overview?.last_place_bonus;

  const items: Array<{ id: string; label: string; done: boolean; href: string; help: string }> = [
    {
      id: "training",
      label: "Training",
      done: trainingDone,
      href: `/games/${snapshot.game.room_code}?view=training`,
      help: trainingStatus
        ? `${trainingStatus.attempts_used}/${trainingStatus.capacity_players} Versuche genutzt`
        : "Trainingsstatus nicht verfuegbar",
    },
    {
      id: "scouting",
      label: "Scouting",
      done: scoutingDone,
      href: `/games/${snapshot.game.room_code}?view=scouting`,
      help: scoutingCapacity > 0
        ? `${ownDraws.length}/${scoutingCapacity} Karten gezogen${hasUnresolvedDraw ? " (offene Auswahl)" : ""}`
        : "Kein Scouting verfuegbar",
    },
    {
      id: "investment",
      label: "Investition",
      done: investmentDone,
      href: `/games/${snapshot.game.room_code}?view=grounds`,
      help: investmentDone ? "Investiert" : "Noch nicht investiert",
    },
    ...(overview?.sponsor_signing_allowed
      ? [
          {
            id: "sponsor",
            label: "Sponsor",
            done: sponsorDone,
            href: `/games/${snapshot.game.room_code}?view=grounds#sponsoring`,
            help: overview?.sponsor_contract
              ? "Vertrag aktiv"
              : `${overview?.available_sponsor_deals.length ?? 0} Deal(s) wählbar`,
          },
        ]
      : []),
    ...(lastPlaceBonus?.eligible || lastPlaceBonus?.pending_game_changer_choice
      ? [
          {
            id: "comeback_bonus",
            label: "Comeback-Bonus",
            done: !lastPlaceBonus.eligible && !lastPlaceBonus.pending_game_changer_choice,
            href: `/games/${snapshot.game.room_code}?view=dashboard#comeback-bonus`,
            help: lastPlaceBonus.pending_game_changer_choice
              ? "Game-Changer-Auswahl offen"
              : "Bonus unten waehlen",
          },
        ]
      : []),
  ];

  return (
    <Panel className="border-[var(--club-border)] bg-zinc-950/85">
      <div className="p-4">
        <p className="text-xs font-medium uppercase text-zinc-500">Off-Season Checkliste</p>
        <p className="mt-1 text-sm text-zinc-400">Bearbeite die drei Bereiche in beliebiger Reihenfolge. Wenn du fertig bist, druecke unten im Header auf &quot;Fertig&quot;.</p>
        <div className="mt-3 grid gap-2 md:grid-cols-3">
          {items.map((item) => (
            <Link
              className={cn(
                "flex items-center justify-between rounded-md border p-3 text-sm transition",
                item.done
                  ? "border-emerald-700/60 bg-emerald-950/30 hover:bg-emerald-950/50"
                  : "border-amber-700/60 bg-amber-950/20 hover:bg-amber-950/40",
              )}
              href={item.href}
              key={item.id}
            >
              <div>
                <p className="font-semibold text-zinc-100">{item.label}</p>
                <p className="mt-0.5 text-xs text-zinc-400">{item.help}</p>
              </div>
              <Badge tone={item.done ? "green" : "amber"}>{item.done ? "erledigt" : "offen"}</Badge>
            </Link>
          ))}
        </div>
      </div>
    </Panel>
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
            Du warst Letzter in der Managerwertung. Waehle einen einmaligen Off-Season-Bonus.
          </PanelDescription>
        </div>
      </PanelHeader>
      {comebackErrorMessage ? (
        <p className="px-4 pb-2 text-sm text-rose-300">{comebackErrorMessage}</p>
      ) : null}
      {bonus.pending_game_changer_choice ? (
        <p className="px-4 pb-4 text-sm text-zinc-300">
          Deine Game-Changer-Auswahl ist offen — waehle eine Karte im Dialog.
        </p>
      ) : (
        <div className="grid gap-3 px-4 pb-4 md:grid-cols-3">
          <form action={claimLastPlaceBonusAction}>
            <input type="hidden" name="game_id" value={snapshot.game.id} />
            <input type="hidden" name="room_code" value={snapshot.game.room_code} />
            <input type="hidden" name="bonus_type" value="training" />
            <Button className="h-auto w-full flex-col items-start gap-1 py-3" type="submit" variant="secondary">
              <span className="font-semibold">Trainingslager</span>
              <span className="text-xs font-normal text-zinc-400">+1 Trainingseinheit in dieser Off-Season</span>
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
              <span className="text-xs font-normal text-zinc-400">2 Karten ziehen, 1 waehlen (Good News & Geheimwaffen)</span>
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
      return "Keine passenden Game-Changer-Karten in der Datenbank gefunden (Good News / Geheimwaffen). Bitte pruefen, ob die Karten-Seeds geladen sind.";
    case "choice_open":
      return "Deine Kartenauswahl ist bereits offen — nutze den Dialog oben auf der Seite.";
    case "not_eligible":
      return "Comeback-Bonus ist in dieser Saison nicht (mehr) verfuegbar.";
    case "wrong_phase":
      return "Comeback-Bonus kann nur in der Off-Season eingeloest werden.";
    case "invalid_type":
      return "Ungueltige Bonus-Auswahl.";
    default:
      return null;
  }
}

function GameHeader({
  allPhaseDone,
  currentTurnClub,
  isHost,
  ownClub,
  ownMember,
  phaseDoneCount,
  phaseDoneTotal,
  snapshot,
  startState,
}: {
  allPhaseDone: boolean;
  currentTurnClub: LobbyClub | undefined;
  isHost: boolean;
  ownClub: LobbyClub | undefined;
  ownMember: LobbySnapshot["members"][number] | undefined;
  phaseDoneCount: number;
  phaseDoneTotal: number;
  snapshot: LobbySnapshot;
  startState: ReturnType<typeof canStartLobby>;
}) {
  const seasonNumber = Number(snapshot.game.settings?.seasonNumber ?? 1);
  const finalSeasonActive = isFinalSeason(snapshot.game.settings) && snapshot.game.phase !== "completed";

  return (
    <header className="overflow-hidden rounded-lg border border-[var(--club-border)] bg-zinc-950/90 shadow-sm shadow-black/30">
      <div className="h-1.5 bg-[var(--club-color)]" />
      <div className="flex flex-col gap-3 p-3 sm:gap-4 sm:p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="rounded-full bg-[var(--club-color)] px-2.5 py-1 text-xs font-medium text-white shadow-sm">
              {ownClub?.club_name ?? "Verein wird geladen"}
            </span>
            <Badge className="hidden sm:inline-flex" tone="green">Room {snapshot.game.room_code}</Badge>
            <Badge>{getPhaseLabel(snapshot.game.phase)}</Badge>
            {finalSeasonActive ? (
              <Badge tone="amber" title="Letzte Saison des Spiels">
                FINALE SAISON {seasonNumber}
              </Badge>
            ) : null}
            {snapshot.game.settings.final_season_number && !finalSeasonActive && snapshot.game.phase !== "completed" ? (
              <Badge tone="neutral" title="Finale Saison wurde ausgeloest">
                Finale ab S{snapshot.game.settings.final_season_number}
              </Badge>
            ) : null}
            {snapshot.game.phase === "completed" ? <Badge tone="green">Spiel beendet</Badge> : null}
            <Badge>{phaseDoneCount}/{phaseDoneTotal} fertig</Badge>
            <Badge className="hidden sm:inline-flex">Save v{snapshot.game.save_version ?? 1}</Badge>
            <Badge className="hidden sm:inline-flex" tone={snapshot.game.settings.continental_cup_enabled === false ? "neutral" : "blue"}>
              Continental Cup {snapshot.game.settings.continental_cup_enabled === false ? "aus" : "an"}
            </Badge>
            <Badge className="hidden sm:inline-flex" tone={snapshot.game.settings.sponsoring_enabled === false ? "neutral" : "blue"}>
              Sponsoring {snapshot.game.settings.sponsoring_enabled === false ? "aus" : "an"}
            </Badge>
            <Badge className="hidden sm:inline-flex" tone={snapshot.game.settings.archetypes_enabled === false ? "neutral" : "blue"}>
              Archetypes {snapshot.game.settings.archetypes_enabled === false ? "aus" : "an"}
            </Badge>
            <ActiveEffectsChip
              effects={snapshot.club_overview?.pending_effects ?? []}
              roomCode={snapshot.game.room_code}
            />
            {ownClub && isClubStatusOverrideActive(ownClub, seasonNumber) ? (
              <Badge tone="green" title="Game-Changer-Status bis Saisonende">
                Status: {getEffectiveClubStatusLabel(ownClub, seasonNumber)}
              </Badge>
            ) : null}
          </div>
          <h1 className="mt-2 truncate text-xl font-semibold text-zinc-50 sm:mt-3 sm:text-2xl">{ownClub?.club_name ?? "Spielstand"}</h1>
          <p className="mt-1 text-sm text-zinc-400">
            {ownClub?.club_slogan ? `${ownClub.club_slogan} - ` : ""}
            {currentTurnClub ? `${currentTurnClub.club_name} ist am Zug` : formatSavedLine(snapshot.game.last_saved_at)}
          </p>
          {ownClub ? (
            <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
              <span className="flex items-center gap-1.5 text-zinc-300">
                <Banknote size={14} className="text-zinc-500" aria-hidden />
                <span className="font-medium text-zinc-50">{formatMoney(ownClub.money)}</span>
              </span>
              <span className="text-zinc-700">·</span>
              <span className="flex items-center gap-1.5 text-zinc-300">
                <Sparkles size={14} className="text-zinc-500" aria-hidden />
                <span className="font-medium text-zinc-50">{formatStars(ownClub.squad_stars ?? 0)} Sterne</span>
              </span>
            </div>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-zinc-700 bg-transparent px-4 text-sm font-medium text-zinc-100 transition hover:bg-zinc-800"
            href="/lobby"
          >
            <ArrowLeft size={16} aria-hidden />
            <span className="hidden sm:inline">Savegames</span>
          </Link>
          {snapshot.game.phase === "lobby" && ownClub ? (
            <form action={setReadyFromDashboardAction}>
              <input name="game_id" type="hidden" value={snapshot.game.id} />
              <input name="room_code" type="hidden" value={snapshot.game.room_code} />
              <input name="ready" type="hidden" value={ownClub.is_ready ? "false" : "true"} />
              <Button type="submit" variant={ownClub.is_ready ? "outline" : "primary"}>
                {ownClub.is_ready ? "Nicht fertig" : "Fertig"}
              </Button>
            </form>
          ) : null}
          {snapshot.game.phase === "lobby" && isHost ? (
            <form action={startGameFromDashboardAction}>
              <input name="game_id" type="hidden" value={snapshot.game.id} />
              <input name="room_code" type="hidden" value={snapshot.game.room_code} />
              <Button disabled={!startState.ok} title={startState.ok ? "Runde fortsetzen" : startState.error} type="submit">
                <Play size={16} aria-hidden />
                Fortsetzen
              </Button>
            </form>
          ) : null}
          {snapshot.game.phase === "completed" ? (
            <Link
              className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-lime-300 px-4 text-sm font-medium text-zinc-950 transition hover:bg-lime-200"
              href={`/games/${snapshot.game.room_code}?view=game_end`}
            >
              <Crown size={16} aria-hidden />
              Spielende
            </Link>
          ) : null}
          {snapshot.game.phase !== "lobby" && snapshot.game.phase !== "completed" && ownMember ? (
            <form action={setPhaseDoneAction}>
              <input name="game_id" type="hidden" value={snapshot.game.id} />
              <input name="room_code" type="hidden" value={snapshot.game.room_code} />
              <input name="done" type="hidden" value={ownMember.phase_done ? "false" : "true"} />
              <Button type="submit" variant={ownMember.phase_done ? "outline" : "primary"}>
                {ownMember.phase_done ? "Nicht fertig" : "Fertig"}
              </Button>
            </form>
          ) : null}
          {snapshot.game.phase !== "lobby" && snapshot.game.phase !== "completed" && isHost ? (
            <form action={advancePhaseAction}>
              <input name="game_id" type="hidden" value={snapshot.game.id} />
              <input name="room_code" type="hidden" value={snapshot.game.room_code} />
              <Button disabled={!allPhaseDone} title={allPhaseDone ? "Runde fortsetzen" : "Alle Manager muessen fertig sein."} type="submit">
                <Play size={16} aria-hidden />
                Fortsetzen
              </Button>
            </form>
          ) : null}
          <UserButton />
        </div>
      </div>
    </header>
  );
}

function DashboardView({
  currentTurnClub,
  isHost,
  ownClub,
  snapshot,
}: {
  currentTurnClub: LobbyClub | undefined;
  isHost: boolean;
  ownClub: LobbyClub | undefined;
  snapshot: LobbySnapshot;
}) {
  const readyCount = snapshot.clubs.filter((club) => club.is_ready).length;
  const seasonNumber = Number(snapshot.game.settings?.seasonNumber ?? 1);

  return (
    <div className="space-y-4">
      <ViewGuidePanel roomCode={snapshot.game.room_code} view="dashboard" />
      {snapshot.game.phase === "season_end" ? (
        <SeasonEndSummary isHost={isHost} ownClub={ownClub} snapshot={snapshot} />
      ) : null}
      {snapshot.prestige?.game_completed ? (
        <Panel className="border-amber-700/60 bg-amber-950/30">
          <PanelHeader>
            <div>
              <PanelTitle className="text-amber-100">Spiel beendet</PanelTitle>
              <PanelDescription>
                {snapshot.prestige.winner_club_name
                  ? `${snapshot.prestige.winner_club_name} gewinnt mit ${snapshot.prestige.clubs.find((club) => club.club_id === snapshot.prestige?.winner_club_id)?.prestige_points ?? 0} Prestige.`
                  : "Das Spiel ist abgeschlossen."}
              </PanelDescription>
            </div>
            <Crown size={18} className="text-amber-300" aria-hidden />
          </PanelHeader>
        </Panel>
      ) : snapshot.prestige?.enabled ? (
        <Panel className="border-[var(--club-border)] bg-zinc-950/85">
          <PanelHeader>
            <div>
              <PanelTitle>Prestige-Fortschritt</PanelTitle>
              <PanelDescription>
                Ziel: {snapshot.prestige.target} Prestige
                {snapshot.prestige.is_final_season ? " — finale Saison laeuft" : ""}
              </PanelDescription>
            </div>
            <Medal size={18} className="text-[var(--club-color)]" aria-hidden />
          </PanelHeader>
          <p className="text-sm text-zinc-300">
            Dein Verein: {snapshot.prestige.clubs.find((club) => club.club_id === ownClub?.id)?.prestige_points ?? 0} /{" "}
            {snapshot.prestige.target} Prestige
          </p>
          {snapshot.prestige.own_awards.length > 0 ? (
            <div className="mt-4">
              <PrestigeSeasonAwardsSummary
                awards={snapshot.prestige.own_awards}
                seasonNumber={seasonNumber}
              />
            </div>
          ) : null}
        </Panel>
      ) : null}

      <Panel className="border-[var(--club-border)] bg-zinc-950/85">
        <PanelHeader>
          <div>
            <PanelTitle>Dashboard</PanelTitle>
            <PanelDescription>Basisinformationen zum aktuellen Spielstand.</PanelDescription>
          </div>
          <Crown size={18} className="text-[var(--club-color)]" aria-hidden />
        </PanelHeader>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <Metric icon={Users} label="Manager" value={String(snapshot.clubs.length)} detail={`${readyCount}/${snapshot.clubs.length} bereit`} />
          <Metric icon={Banknote} label="Budget" value={formatMoney(ownClub?.money ?? 0)} detail="aktueller Verein" />
          <Metric icon={Sparkles} label="Staerkelevel" value={`${formatStars(ownClub?.squad_stars ?? 0)} Sterne`} detail="gesamter Kader" />
          <Metric
            icon={Target}
            label="Positionierung"
            value={`#${ownClub?.season_rank ?? 1}`}
            detail={getEffectiveClubStatusLabel(ownClub, seasonNumber)}
          />
          <Metric icon={ListOrdered} label="Am Zug" value={currentTurnClub?.club_name ?? getTurnFallback(snapshot.game.phase, isHost)} detail={snapshot.game.phase} />
        </div>
      </Panel>

      {snapshot.club_overview?.squad?.length ? (
        <PlayerHighlightsPanel roomCode={snapshot.game.room_code} squad={snapshot.club_overview.squad} />
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <Panel className="border-[var(--club-border)] bg-zinc-950/85">
          <PanelHeader>
            <div>
              <PanelTitle>Aktueller Spielstand</PanelTitle>
              <PanelDescription>Room, Phase und naechste Schritte.</PanelDescription>
            </div>
            <CalendarDays size={18} className="text-[var(--club-color)]" aria-hidden />
          </PanelHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              ["Room", snapshot.game.room_code],
              ["Phase", snapshot.game.phase],
              ["Save", `v${snapshot.game.save_version ?? 1}`],
              ["Status", snapshot.game.save_status ?? "active"],
            ].map(([label, value]) => (
              <div className="rounded-md border border-zinc-800 bg-zinc-900/70 p-3" key={label}>
                <p className="text-xs font-medium uppercase text-zinc-500">{label}</p>
                <p className="mt-1 text-sm font-semibold text-zinc-100">{value}</p>
              </div>
            ))}
          </div>
        </Panel>
        <ClubSummaryPanel ownClub={ownClub} />
      </div>

      <ManagersPanel snapshot={snapshot} />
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
  const nextStepTitle = summary.goesToContinentalCup
    ? "Naechster Schritt: Continental Cup"
    : summary.continentalCupSkipped
      ? "Naechster Schritt: Off-Season (Cup entfaellt)"
      : "Naechster Schritt: Neue Off-Season";
  const nextStepText = summary.goesToContinentalCup
    ? summary.ownClubQualified
      ? "Du bist fuer den Continental Cup qualifiziert. Nach der Bestaetigung wechselt der Host ins Turnier."
      : "Kein qualifizierter Club von dir — der Continental Cup laeuft mit den anderen Teilnehmern und CPU-Teams."
    : summary.continentalCupSkipped
      ? "In dieser geraden Saison hat kein Club mindestens Mittleren Tabellenplatz erreicht. Der Cup wird uebersprungen."
      : `Nach der Bestaetigung startet Saison ${seasonNumber + 1} mit der Finanzphase der neuen Off-Season.`;

  if (!summary.hasSeasonData) {
    return (
      <Panel className="border-amber-800/70 bg-amber-950/20">
        <PanelHeader>
          <div>
            <PanelTitle>Saisonabschluss</PanelTitle>
            <PanelDescription>Saisonwertung wird geladen oder wurde noch nicht berechnet.</PanelDescription>
          </div>
          <Trophy size={18} className="text-amber-300" aria-hidden />
        </PanelHeader>
        <p className="text-sm text-amber-100/85">
          {summary.setupError ?? "Sobald die Saisonwertung verfuegbar ist, erscheinen hier Platzierungen, Ereignisse und der naechste Schritt."}
        </p>
      </Panel>
    );
  }

  return (
    <Panel className="border-[var(--club-border)] bg-zinc-950/90">
      <PanelHeader>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <PanelTitle>Saison abgeschlossen</PanelTitle>
            <Badge tone={summary.goesToContinentalCup ? "blue" : summary.continentalCupSkipped ? "neutral" : "green"}>
              {summary.goesToContinentalCup
                ? "Continental Cup folgt"
                : summary.continentalCupSkipped
                  ? "Cup entfaellt"
                  : "Off-Season folgt"}
            </Badge>
          </div>
          <PanelDescription>Saison {seasonNumber} ist ausgewertet. Markiere dich als Fertig, danach kann der Host fortsetzen.</PanelDescription>
        </div>
        <Trophy size={18} className="text-[var(--club-color)]" aria-hidden />
      </PanelHeader>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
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
                <SmallInfo label="Attraktivitaet" value={`${summary.ownStanding.attractiveness_stars} Sterne`} />
                <SmallInfo label="Kadersterne" value={String(summary.ownStanding.squad_stars)} />
                <SmallInfo label="Saisonpunkte" value={String(summary.ownStanding.season_match_points)} />
              </div>
              <div className="mt-3 rounded-md border border-zinc-800 bg-zinc-950/60 p-3">
                <p className="text-xs font-medium uppercase text-zinc-500">Finance-Ausblick</p>
                <p className="mt-1 text-lg font-semibold text-zinc-50">{formatMoney(summary.finance?.projected_net ?? 0)}</p>
                <p className="mt-1 text-xs text-zinc-500">Stadion + Praemie minus Gehaelter, gebucht beim Start der Finance-Phase.</p>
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
            <p className="mt-3 text-sm text-zinc-400">Dein Verein ist in der Managerwertung noch nicht verfuegbar.</p>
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
                    <Badge tone={news.category === "injury" ? "red" : "blue"}>{news.category}</Badge>
                  </div>
                  {news.detail ? <p className="mt-1 text-sm text-zinc-400">{news.detail}</p> : null}
                  <p className="mt-2 text-xs text-zinc-600">{formatSavedAt(news.created_at)}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-zinc-400">Keine Ereignisse fuer diese Saison geloggt.</p>
          )}
        </div>

        <div className="rounded-md border border-[var(--club-border)] bg-[var(--club-soft)] p-4">
          <p className="text-xs font-medium uppercase text-zinc-500">Naechster Schritt</p>
          <p className="mt-1 text-lg font-semibold text-zinc-50">{nextStepTitle}</p>
          <p className="mt-2 text-sm text-zinc-400">{nextStepText}</p>
          <div className="mt-4 rounded-md border border-zinc-800 bg-zinc-950/55 p-3 text-sm text-zinc-300">
            <p>
              {isHost
                ? "Alle Manager markieren oben Fertig. Sobald alle bereit sind, kannst du mit Fortsetzen wechseln."
                : "Markiere dich oben als Fertig. Sobald alle bereit sind, setzt der Host die Runde fort."}
            </p>
            <p className="mt-2 text-xs text-zinc-500">Zielphase: {getPhaseLabel(summary.nextPhase)}</p>
          </div>
        </div>
      </div>
    </Panel>
  );
}

function ClubSummaryPanel({ ownClub }: { ownClub: LobbyClub | undefined }) {
  return (
    <Panel className="border-[var(--club-border)] bg-zinc-950/85">
      <PanelHeader>
        <div>
          <PanelTitle>Dein Verein</PanelTitle>
          <PanelDescription>Theme und Basisdaten.</PanelDescription>
        </div>
        <Crown size={18} className="text-[var(--club-color)]" aria-hidden />
      </PanelHeader>
      {ownClub ? (
        <div className="overflow-hidden rounded-md border border-[var(--club-border)] bg-zinc-900">
          <div className="h-2 bg-[var(--club-color)]" />
          <div className="p-4">
            <p className="font-semibold text-zinc-50">{ownClub.club_name}</p>
            {ownClub.club_slogan ? <p className="mt-1 text-sm text-zinc-400">{ownClub.club_slogan}</p> : null}
            <p className="mt-3 text-xs text-zinc-500">Budget {formatMoney(ownClub.money)}</p>
          </div>
        </div>
      ) : null}
    </Panel>
  );
}

function ManagersPanel({ snapshot }: { snapshot: LobbySnapshot }) {
  const memberByClerkId = new Map(snapshot.members.map((member) => [member.clerk_user_id, member]));

  return (
    <Panel className="border-[var(--club-border)] bg-zinc-950/85 xl:col-span-2">
      <PanelHeader>
        <div>
          <PanelTitle>Manager</PanelTitle>
          <PanelDescription>Alle Clubs in diesem Spielstand.</PanelDescription>
        </div>
        <Users size={18} className="text-[var(--club-color)]" aria-hidden />
      </PanelHeader>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {snapshot.clubs.map((club) => (
          <div className="overflow-hidden rounded-md border border-zinc-800 bg-zinc-900/70" key={club.id}>
            <div className="h-1.5" style={{ backgroundColor: club.club_color ?? "#3f3f46" }} />
            <div className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-zinc-50">{club.club_name}</p>
                  {club.club_slogan ? <p className="mt-1 text-xs text-zinc-400">{club.club_slogan}</p> : null}
                </div>
                <Badge tone={getManagerDone(club, memberByClerkId)?.done ? "green" : "neutral"}>
                  {getManagerDone(club, memberByClerkId)?.label}
                </Badge>
              </div>
              <p className="mt-3 text-sm text-zinc-500">{club.manager_name}</p>
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function renderView(
  view: GameView,
  props: {
    currentTurnClub: LobbyClub | undefined;
    isHost: boolean;
    ownClub: LobbyClub | undefined;
    snapshot: LobbySnapshot;
  },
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

  if (view === "game_end") {
    return <GameEndView ownClub={props.ownClub} snapshot={props.snapshot} />;
  }

  return null;
}
