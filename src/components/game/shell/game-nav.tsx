"use client";

import {
  Award,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  Crown,
  Dumbbell,
  Gavel,
  Home,
  MapIcon,
  Medal,
  Menu,
  Newspaper,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Shield,
  ShoppingCart,
  Trophy,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { DevAdminMenu } from "@/components/dev/dev-admin-menu";
import type { GameView } from "@/components/game/lib/dashboard-helpers";
import { isDevEnvironment } from "@/lib/dev/dev-tools";
import type { ManagerTasks } from "@/lib/lobby/manager-tasks";
import { isSuperclub2 } from "@/lib/lobby/ruleset";
import type { LobbySnapshot } from "@/lib/lobby/types";
import { cn } from "@/lib/utils";

type NavItem = { id: GameView; label: string; icon: typeof Home };

const GROUPS: Array<{ label: string; items: NavItem[] }> = [
  {
    label: "Spiel",
    items: [
      { id: "dashboard", label: "Start", icon: Home },
      { id: "matchday", label: "Spieltag", icon: CalendarDays },
      { id: "lineup", label: "Aufstellung", icon: Shield },
    ],
  },
  {
    label: "Mein Verein",
    items: [
      { id: "squad", label: "Kader", icon: Users },
      { id: "office", label: "Büro", icon: BriefcaseBusiness },
      { id: "grounds", label: "Vereinsgelände", icon: Building2 },
      { id: "transfer", label: "Transfermarkt", icon: ShoppingCart },
    ],
  },
  {
    label: "Wettbewerb",
    items: [
      { id: "table", label: "Tabelle", icon: Trophy },
      { id: "prestige", label: "Prestige", icon: Medal },
      { id: "chronicle", label: "Chronik", icon: Newspaper },
      { id: "hall_of_fame", label: "Hall of Fame", icon: Award },
    ],
  },
];

/** Areas that belong to one phase; pinned on top while their phase runs. */
const PHASE_AREAS: Array<NavItem & { phases: string[]; when: string }> = [
  { id: "draft", label: "Draft", icon: ClipboardList, phases: ["draft"], when: "Nur zu Spielbeginn" },
  { id: "training", label: "Training", icon: Dumbbell, phases: ["off_season", "offseason_training"], when: "In der Saisonpause" },
  { id: "scouting", label: "Scouting", icon: MapIcon, phases: ["off_season", "offseason_scouting"], when: "In der Saisonpause" },
  { id: "deadline", label: "Deadline Day", icon: Gavel, phases: ["deadline_day"], when: "Vor dem Saisonstart" },
  { id: "continental", label: "Continental Cup", icon: Trophy, phases: ["champions_league"], when: "Nach ausgewählten Saisons" },
];

const SETTINGS_ITEM: NavItem = { id: "settings", label: "Einstellungen", icon: Settings };
const END_ITEM: NavItem = { id: "game_end", label: "Spielende", icon: Crown };

export const VIEW_LABELS: Record<string, string> = Object.fromEntries(
  [...GROUPS.flatMap((group) => group.items), ...PHASE_AREAS, SETTINGS_ITEM, END_ITEM].map((item) => [item.id, item.label]),
);

/** Open required tasks per view, from the one task list (no extra requests). */
export function countTasksByView(tasks: ManagerTasks) {
  const counts: Partial<Record<GameView, number>> = {};
  for (const task of tasks.tasks) {
    if (task.group !== "now") continue;
    counts[task.view as GameView] = (counts[task.view as GameView] ?? 0) + 1;
  }
  return counts;
}

function NavLink({
  active,
  badge,
  collapsed,
  count,
  item,
  onNavigate,
  roomCode,
}: {
  active: boolean;
  badge?: string;
  collapsed?: boolean;
  count?: number;
  item: NavItem;
  onNavigate?: () => void;
  roomCode: string;
}) {
  const Icon = item.icon;
  return (
    <Link
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition",
        collapsed && "justify-center px-0",
        active
          ? "bg-[var(--sc-lime)]/15 text-[var(--sc-text)] before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-full before:bg-[var(--sc-lime)]"
          : "text-[var(--sc-muted)] hover:bg-white/5 hover:text-[var(--sc-text)]",
      )}
      href={`/games/${roomCode}?view=${item.id}`}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden />
      {!collapsed ? <span className="min-w-0 flex-1 truncate">{item.label}</span> : null}
      {!collapsed && badge ? <span className="text-xs text-[var(--sc-lime)]">{badge}</span> : null}
      {count ? (
        <span
          className={cn(
            "grid h-5 min-w-5 place-items-center rounded-full bg-[var(--sc-amber)] px-1 text-[11px] font-bold tabular-nums text-zinc-950",
            collapsed && "absolute right-1 top-1",
          )}
        >
          {count}
          <span className="sr-only"> offen</span>
        </span>
      ) : null}
    </Link>
  );
}

/** Full grouped navigation: desktop sidebar and the "Mehr" sheet on phones. */
export function GameNavList({
  activeView,
  collapsed,
  isHost,
  onNavigate,
  snapshot,
  tasks,
}: {
  activeView: GameView;
  collapsed?: boolean;
  isHost: boolean;
  onNavigate?: () => void;
  snapshot: LobbySnapshot;
  tasks: ManagerTasks;
}) {
  const phase = snapshot.game.phase;
  const counts = countTasksByView(tasks);
  const roomCode = snapshot.game.room_code;
  const activeAreas = PHASE_AREAS.filter((area) => area.phases.includes(phase));
  const otherAreas = PHASE_AREAS.filter((area) => !area.phases.includes(phase));
  const otherHasActive = otherAreas.some((area) => area.id === activeView);
  const link = (item: NavItem, badge?: string) => (
    <NavLink
      active={activeView === item.id}
      badge={badge}
      collapsed={collapsed}
      count={counts[item.id]}
      item={item}
      key={item.id}
      onNavigate={onNavigate}
      roomCode={roomCode}
    />
  );

  return (
    <div className="space-y-5">
      {phase === "completed" || activeAreas.length > 0 ? (
        <div className="rounded-xl border border-[var(--sc-lime)]/35 bg-[var(--sc-lime)]/[0.06] p-1.5">
          {!collapsed ? <p className="px-2 pb-1 pt-1 text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--sc-lime)]">Jetzt aktiv</p> : null}
          {phase === "completed" ? link(END_ITEM) : null}
          {activeAreas.map((area) => link(area))}
        </div>
      ) : null}

      {GROUPS.map((group) => (
        <div key={group.label}>
          {!collapsed ? <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--sc-muted)]/80">{group.label}</p> : null}
          <div className="space-y-0.5">{group.items.filter((item) => item.id !== "office" || isSuperclub2(snapshot.game.settings)).map((item) => link(item))}</div>
        </div>
      ))}

      {!collapsed ? (
        <details className="group" open={otherHasActive || undefined}>
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-lg px-3 text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--sc-muted)]/80 hover:bg-white/5">
            Weitere Phasen
            <ChevronDown className="h-4 w-4 transition group-open:rotate-180" aria-hidden />
          </summary>
          <div className="mt-1 space-y-0.5">
            {otherAreas.map((area) => (
              <div key={area.id}>
                {link(area)}
                <p className="-mt-1 pb-1 pl-10 text-xs text-[var(--sc-muted)]/70">{area.when}</p>
              </div>
            ))}
          </div>
        </details>
      ) : null}

      <div className="border-t border-[var(--sc-line)] pt-3">{link(SETTINGS_ITEM)}</div>

      {isDevEnvironment() && isHost && !collapsed ? (
        <details className="rounded-lg border border-dashed border-[var(--sc-line)]">
          <summary className="flex min-h-11 cursor-pointer list-none items-center px-3 text-xs font-semibold text-[var(--sc-muted)]">Entwicklung (nur lokal)</summary>
          <div className="p-2">
            <DevAdminMenu collapsed={false} hostOnly isHost={isHost} roomCode={roomCode} variant="sidebar" />
          </div>
        </details>
      ) : null}
    </div>
  );
}

export function GameSidebar({
  activeView,
  collapsed,
  isHost,
  onToggle,
  snapshot,
  tasks,
}: {
  activeView: GameView;
  collapsed: boolean;
  isHost: boolean;
  onToggle: () => void;
  snapshot: LobbySnapshot;
  tasks: ManagerTasks;
}) {
  return (
    <nav aria-label="Spielbereiche" className="rounded-2xl border border-[var(--sc-line)] bg-[var(--sc-surface)]/90 p-3">
      <div className={cn("mb-4 flex items-center gap-2", collapsed ? "justify-center" : "justify-between pl-2")}>
        {!collapsed ? (
          <Link className="text-lg font-black italic tracking-tight" href="/lobby" title="Zu deinen Spielständen">
            SUPER<span className="text-[var(--sc-lime)]">CLUB</span>
          </Link>
        ) : null}
        <button
          aria-label={collapsed ? "Menü ausklappen" : "Menü einklappen"}
          className="grid h-11 w-11 place-items-center rounded-lg text-[var(--sc-muted)] hover:bg-white/5 hover:text-[var(--sc-text)]"
          onClick={onToggle}
          type="button"
        >
          {collapsed ? <PanelLeftOpen className="h-5 w-5" aria-hidden /> : <PanelLeftClose className="h-5 w-5" aria-hidden />}
        </button>
      </div>
      <GameNavList activeView={activeView} collapsed={collapsed} isHost={isHost} snapshot={snapshot} tasks={tasks} />
    </nav>
  );
}

/** Phones: four fixed targets at the bottom, everything else under "Mehr". */
export function MobileBottomNav({
  activeView,
  isHost,
  snapshot,
  tasks,
}: {
  activeView: GameView;
  isHost: boolean;
  snapshot: LobbySnapshot;
  tasks: ManagerTasks;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const counts = countTasksByView(tasks);
  const roomCode = snapshot.game.room_code;

  // Close the sheet after navigating.
  useEffect(() => {
    dialogRef.current?.close();
  }, [activeView]);

  const primary: NavItem[] = [
    { id: "dashboard", label: "Start", icon: Home },
    { id: "squad", label: "Team", icon: Users },
    { id: "matchday", label: "Spieltag", icon: CalendarDays },
  ];
  const teamViews: GameView[] = ["squad", "lineup"];
  const primaryIds = new Set<GameView>(["dashboard", "squad", "lineup", "matchday"]);
  const moreCount = Object.entries(counts)
    .filter(([view]) => !primaryIds.has(view as GameView))
    .reduce((sum, [, count]) => sum + (count ?? 0), 0);
  const moreActive = !primaryIds.has(activeView);

  const itemClass = (active: boolean) =>
    cn(
      "relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition",
      active ? "text-[var(--sc-lime)]" : "text-[var(--sc-muted)] hover:text-[var(--sc-text)]",
    );
  const dot = (count: number | undefined) =>
    count ? (
      <span className="absolute left-1/2 top-1.5 ml-2 grid h-4 min-w-4 place-items-center rounded-full bg-[var(--sc-amber)] px-1 text-[10px] font-bold tabular-nums text-zinc-950">
        {count}
        <span className="sr-only"> offen</span>
      </span>
    ) : null;

  return (
    <>
      <nav aria-label="Hauptbereiche" className="flex border-t border-[var(--sc-line)] bg-[var(--sc-bg)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {primary.map((item) => {
          const Icon = item.icon;
          const active = item.id === "squad" ? teamViews.includes(activeView) : activeView === item.id;
          const count = item.id === "squad" ? (counts.squad ?? 0) + (counts.lineup ?? 0) : counts[item.id];
          return (
            <Link aria-current={active ? "page" : undefined} className={itemClass(active)} href={`/games/${roomCode}?view=${item.id}`} key={item.id}>
              <Icon className="h-5 w-5" aria-hidden />
              {item.label}
              {dot(count)}
            </Link>
          );
        })}
        <button aria-haspopup="dialog" className={itemClass(moreActive)} onClick={() => dialogRef.current?.showModal()} type="button">
          <Menu className="h-5 w-5" aria-hidden />
          Mehr
          {dot(moreCount)}
        </button>
      </nav>
      <dialog
        aria-label="Alle Bereiche"
        className="m-0 ml-auto h-dvh max-h-none w-[min(22rem,88vw)] max-w-none overflow-y-auto border-l border-[var(--sc-line-strong)] bg-[var(--sc-surface)] p-0 text-[var(--sc-text)] backdrop:bg-black/70 lg:hidden"
        onClick={(event) => {
          if (event.target === dialogRef.current) dialogRef.current?.close();
        }}
        ref={dialogRef}
      >
        <div className="flex items-center justify-between border-b border-[var(--sc-line)] px-4 py-2">
          <p className="text-lg font-black italic tracking-tight">
            SUPER<span className="text-[var(--sc-lime)]">CLUB</span>
          </p>
          <button aria-label="Menü schließen" className="grid h-11 w-11 place-items-center rounded-lg hover:bg-white/5" onClick={() => dialogRef.current?.close()} type="button">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <div className="p-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <GameNavList
            activeView={activeView}
            isHost={isHost}
            onNavigate={() => dialogRef.current?.close()}
            snapshot={snapshot}
            tasks={tasks}
          />
          <Link className="mt-4 flex min-h-11 items-center rounded-lg px-3 text-sm text-[var(--sc-muted)] hover:bg-white/5" href="/lobby">
            Zu deinen Spielständen
          </Link>
        </div>
      </dialog>
    </>
  );
}
