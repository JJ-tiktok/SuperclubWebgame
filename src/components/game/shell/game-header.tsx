"use client";

import { UserButton } from "@clerk/nextjs";
import { ArrowLeft, Banknote, Copy, MoreVertical, Settings } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ActiveEffectsChip } from "@/components/game/active-effects-chip";
import { ClubBadge } from "@/components/game/club-badge";
import { formatMoney, formatSavedLine, getEffectiveClubStatusLabel } from "@/components/game/lib/dashboard-helpers";
import { MusicControls } from "@/components/game/music-player";
import { TaskSheetButton } from "@/components/game/tasks/task-ui";
import { isClubStatusOverrideActive } from "@/lib/lobby/club-status";
import type { ManagerTasks } from "@/lib/lobby/manager-tasks";
import { getPhaseLabel, isFinalSeason } from "@/lib/lobby/phases";
import { getRulesetLabel, isSuperclub2 } from "@/lib/lobby/ruleset";
import type { LobbyClub, LobbySnapshot } from "@/lib/lobby/types";
import { cn } from "@/lib/utils";

/** "Saison 11 · Spieltag 3" during the season, else "Saison 11 · Saisonpause". */
export function getGameContextLine(snapshot: LobbySnapshot) {
  const season = Number(snapshot.game.settings?.seasonNumber ?? 1);
  const matchday = snapshot.own_fixture?.current_matchday ?? snapshot.season?.current_matchday ?? null;
  const running = ["season", "prematch", "match"].includes(snapshot.game.phase);
  return `Saison ${season} · ${running && matchday ? `Spieltag ${matchday}` : getPhaseLabel(snapshot.game.phase)}`;
}

type Booking = { amount: number; id: number };

/** The latest change of the balance, for a few seconds. Not for another club or on page load. */
function useBalanceChange(clubId: string | undefined, money: number | null): Booking | null {
  const [state, setState] = useState<{ clubId?: string; money: number | null; booking: Booking | null }>({ clubId, money, booking: null });
  if (state.clubId !== clubId || state.money !== money) {
    const known = state.clubId === clubId && state.money !== null && money !== null;
    setState({ clubId, money, booking: known ? { amount: money - (state.money ?? 0), id: (state.booking?.id ?? 0) + 1 } : null });
  }
  const { booking } = state;
  useEffect(() => {
    if (!booking) return;
    const timer = window.setTimeout(() => setState((current) => (current.booking === booking ? { ...current, booking: null } : current)), 5000);
    return () => window.clearTimeout(timer);
  }, [booking]);
  return booking;
}

function BookingFlash({ booking, className }: { booking: Booking; className: string }) {
  const gain = booking.amount > 0;
  return (
    <span
      className={cn(
        "sc-num whitespace-nowrap rounded-md border bg-[var(--sc-bg)] px-2 py-1 text-sm font-bold shadow-lg shadow-black/40 motion-safe:animate-[sc-booking_5s_ease-out_forwards]",
        gain ? "border-[var(--sc-lime)]/60 text-[var(--sc-lime)]" : "border-[var(--sc-danger)]/60 text-[var(--sc-danger)]",
        className,
      )}
      key={booking.id}
      role="status"
    >
      {gain ? "+" : "−"}
      {formatMoney(Math.abs(booking.amount))}
    </span>
  );
}

/**
 * One compact bar: who you are, where the game stands and "Aufgaben (n)".
 * Room code, save time, savegames and settings live in the game menu.
 */
export function GameHeader({
  ownClub,
  snapshot,
  tasks,
}: {
  ownClub: LobbyClub | undefined;
  snapshot: LobbySnapshot;
  tasks: ManagerTasks;
}) {
  const season = Number(snapshot.game.settings?.seasonNumber ?? 1);
  const finalSeason = isFinalSeason(snapshot.game.settings) && snapshot.game.phase !== "completed";
  const showBalance = ownClub !== undefined && snapshot.game.phase !== "lobby";
  const financeHref = `/games/${snapshot.game.room_code}?view=grounds#finance`;
  const booking = useBalanceChange(ownClub?.id, showBalance ? Number(ownClub.money) : null);
  const statusOverride = ownClub && isClubStatusOverrideActive(ownClub, season);

  return (
    <header className="sticky top-0 z-30 -mx-3 border-b border-[var(--sc-line)] bg-[var(--sc-bg)]/92 px-3 py-2 backdrop-blur sm:-mx-6 sm:px-6 lg:mx-0 lg:rounded-2xl lg:border lg:bg-[var(--sc-surface)]/95 lg:px-4 lg:py-3">
      <div className="flex items-center gap-3">
        {ownClub ? (
          <ClubBadge className="hidden sm:flex" clubColor={ownClub.club_color} clubName={ownClub.club_name} size="md" />
        ) : null}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-bold tracking-tight text-[var(--sc-text)] sm:text-lg">
            {ownClub?.club_name ?? "Spielstand"}
          </h1>
          <p className="truncate text-xs text-[var(--sc-muted)] sm:text-sm">
            {showBalance ? (
              <Link
                aria-label={`Kontostand ${formatMoney(ownClub.money)}, Finanzen öffnen`}
                className={cn("sc-num font-bold sm:hidden", ownClub.money < 0 ? "text-[var(--sc-danger)]" : "text-[var(--sc-lime)]")}
                href={financeHref}
              >
                {formatMoney(ownClub.money)}
              </Link>
            ) : null}
            {booking ? <BookingFlash booking={booking} className="absolute left-3 top-full mt-1 sm:hidden" /> : null}
            {showBalance ? (
              <>
                <span className="sm:hidden"> · {getGameContextLine(snapshot).replace("Saison ", "S").replace("Spieltag ", "ST ")}</span>
                <span className="hidden sm:inline">{getGameContextLine(snapshot)}</span>
              </>
            ) : (
              getGameContextLine(snapshot)
            )}
            {isSuperclub2(snapshot.game.settings) ? (
              <span className="ml-2 hidden rounded border border-[var(--sc-lime)]/50 px-1.5 py-0.5 text-[10px] font-bold text-[var(--sc-lime)] sm:inline">2.0</span>
            ) : null}
            {finalSeason ? <span className="ml-2 font-semibold text-[var(--sc-amber)]">Finale Saison</span> : null}
          </p>
        </div>
        <div className="hidden items-center gap-2 md:flex">
          <ActiveEffectsChip effects={snapshot.club_overview?.pending_effects ?? []} roomCode={snapshot.game.room_code} />
          {statusOverride ? (
            <span className="rounded-full border border-[var(--sc-lime)]/40 px-2.5 py-1 text-xs text-[var(--sc-lime)]" title="Game-Changer-Status bis Saisonende">
              Status: {getEffectiveClubStatusLabel(ownClub, season)}
            </span>
          ) : null}
        </div>
        {showBalance ? (
          <Link
            className="relative hidden min-h-11 items-center gap-2 rounded-lg border border-[var(--sc-line-strong)] px-3 hover:bg-white/5 sm:inline-flex"
            href={financeHref}
            title="Finanzen öffnen"
          >
            <Banknote className="h-4 w-4 text-[var(--sc-muted)]" aria-hidden />
            <span className="leading-tight">
              <span className="block text-[11px] text-[var(--sc-muted)]">Kontostand</span>
              <span className={cn("sc-num block whitespace-nowrap text-sm font-bold", ownClub.money < 0 ? "text-[var(--sc-danger)]" : "text-[var(--sc-text)]")}>
                {formatMoney(ownClub.money)}
              </span>
            </span>
            {booking ? <BookingFlash booking={booking} className="absolute right-0 top-full mt-1.5" /> : null}
          </Link>
        ) : null}
        {tasks.state !== "spectator" ? <TaskSheetButton snapshot={snapshot} tasks={tasks} /> : null}
        <GameMenu snapshot={snapshot} />
      </div>
    </header>
  );
}

function GameMenu({ snapshot }: { snapshot: LobbySnapshot }) {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const [copied, setCopied] = useState(false);
  const roomCode = snapshot.game.room_code;
  const close = () => detailsRef.current?.removeAttribute("open");

  return (
    <details
      className="relative"
      onKeyDown={(event) => {
        if (event.key === "Escape") close();
      }}
      ref={detailsRef}
    >
      <summary
        aria-label="Spielmenü"
        className="grid h-11 w-11 cursor-pointer list-none place-items-center rounded-lg border border-[var(--sc-line-strong)] text-[var(--sc-text)] hover:bg-white/5 [&::-webkit-details-marker]:hidden"
      >
        <MoreVertical className="h-5 w-5" aria-hidden />
      </summary>
      <div className="absolute right-0 z-50 mt-2 w-72 rounded-xl border border-[var(--sc-line-strong)] bg-[var(--sc-surface)] p-2 shadow-2xl shadow-black/50">
        <div className="flex items-center justify-between gap-2 rounded-lg px-3 py-2">
          <div>
            <p className="text-xs text-[var(--sc-muted)]">Spielcode</p>
            <p className="font-mono text-lg font-bold tracking-widest">{roomCode}</p>
          </div>
          <button
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--sc-line-strong)] px-3 text-sm hover:bg-white/5"
            onClick={() => {
              void navigator.clipboard?.writeText(roomCode).then(() => setCopied(true)).catch(() => undefined);
            }}
            type="button"
          >
            <Copy className="h-4 w-4" aria-hidden />
            {copied ? "Kopiert" : "Kopieren"}
          </button>
        </div>
        <p className="px-3 text-xs text-[var(--sc-muted)]">Regeln: {getRulesetLabel(snapshot.game.settings)}</p>
        <p className="px-3 pb-2 text-xs text-[var(--sc-muted)]">{formatSavedLine(snapshot.game.last_saved_at)}</p>
        <div className="border-t border-[var(--sc-line)]">
          <MusicControls />
        </div>
        <div className="border-t border-[var(--sc-line)] pt-1">
          <Link className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm hover:bg-white/5" href={`/games/${roomCode}?view=settings`} onClick={close}>
            <Settings className="h-4 w-4" aria-hidden />
            Einstellungen
          </Link>
          <Link className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm hover:bg-white/5" href="/lobby">
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Zu deinen Spielständen
          </Link>
          <div className="flex min-h-11 items-center gap-2 px-3 text-sm text-[var(--sc-muted)]">
            <UserButton />
            <span>Konto</span>
          </div>
        </div>
      </div>
    </details>
  );
}
