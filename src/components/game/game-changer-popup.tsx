"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bandage, Skull, Sparkles, Swords } from "lucide-react";
import type { ClubPendingEffectSnapshot, LobbyClub, MatchNewsSnapshot } from "@/lib/lobby/types";
import { CardArt } from "@/components/game/art/game-art";
import { Button } from "@/components/ui/button";
import {
  describePendingEffect,
  findPendingEffectForNews,
  formatNewsDate,
  getCategoryStyle,
  getLastSeenAt,
  humanizeNewsDetail,
  isNewsShownInSession,
  markNewsIdsShown,
  parseGameChangerHeadline,
  resolveClubName,
  setLastSeenAt,
} from "@/lib/game/game-changer-ui";

/** Asks the news dock at the bottom to open. */
export const OPEN_NEWS_EVENT = "superclub:open-news";

const CATEGORY_ICONS = {
  good_news: Sparkles,
  bad_news: Skull,
  secret_weapon: Swords,
  injury: Bandage,
} as const;

export function GameChangerPopup({
  suspended = false,
  news,
  ownClubId,
  gameId,
  roomCode,
  clubs,
  pendingEffects,
}: {
  news: MatchNewsSnapshot[];
  ownClubId: string | undefined;
  gameId: string;
  roomCode: string;
  clubs: LobbyClub[];
  pendingEffects: ClubPendingEffectSnapshot[];
  /** A decision dialog is showing; reports wait until it is closed. */
  suspended?: boolean;
}) {
  const router = useRouter();
  const [queue, setQueue] = useState<MatchNewsSnapshot[]>([]);
  const queuedIds = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!ownClubId) return;

    const lastSeenAt = getLastSeenAt(gameId);

    const newItems = news.filter(
      (item) =>
        item.club_id === ownClubId &&
        item.created_at > lastSeenAt &&
        !isNewsShownInSession(gameId, item.id) &&
        !queuedIds.current.has(item.id),
    );

    if (newItems.length > 0) {
      markNewsIdsShown(
        gameId,
        newItems.map((item) => item.id),
      );
      newItems.forEach((item) => queuedIds.current.add(item.id));
      setQueue((prev) => [...prev, ...newItems]);
    }
  }, [news, ownClubId, gameId]);

  const current = queue[0];
  const queueTotal = queue.length;

  const dismiss = useCallback(() => {
    setQueue((prev) => {
      const item = prev[0];
      if (item) {
        markNewsIdsShown(gameId, [item.id]);
        const seen = getLastSeenAt(gameId);
        if (!seen || item.created_at > seen) {
          setLastSeenAt(gameId, item.created_at);
        }
      }
      return prev.slice(1);
    });
  }, [gameId]);

  // Marks every queued event as read at once; they stay in the events dock.
  const dismissAll = useCallback(() => {
    setQueue((prev) => {
      if (prev.length === 0) return prev;
      markNewsIdsShown(gameId, prev.map((item) => item.id));
      const newest = prev.reduce((latest, item) => (item.created_at > latest ? item.created_at : latest), prev[0].created_at);
      const seen = getLastSeenAt(gameId);
      if (!seen || newest > seen) {
        setLastSeenAt(gameId, newest);
      }
      return [];
    });
  }, [gameId]);

  useEffect(() => {
    if (!current) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (queueTotal > 1) dismissAll();
        else dismiss();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [current, dismiss, dismissAll, queueTotal]);

  function goToActiveEffects() {
    dismiss();
    router.push(`/games/${roomCode}?view=grounds#game-changer`);
  }

  if (!current || suspended) return null;

  if (queueTotal > 1) {
    return (
      <EventSummaryDialog
        clubs={clubs}
        items={queue}
        onOpenNews={() => {
          dismissAll();
          window.dispatchEvent(new CustomEvent(OPEN_NEWS_EVENT));
        }}
        onReadAll={dismissAll}
      />
    );
  }

  const style = getCategoryStyle(current.category);
  const Icon = CATEGORY_ICONS[current.category as keyof typeof CATEGORY_ICONS] ?? Sparkles;
  const clubName = resolveClubName(clubs, current.club_id);
  const cardTitle = parseGameChangerHeadline(current.headline);
  const linkedEffect = findPendingEffectForNews(current, pendingEffects);

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center p-3 sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-black/60" onClick={dismiss} aria-hidden />
      <div
        aria-describedby="gc-modal-detail"
        aria-labelledby="gc-modal-title"
        aria-modal="true"
        className={`relative z-10 flex max-h-[calc(100dvh-1.5rem)] w-full max-w-md flex-col overflow-hidden rounded-2xl border-2 shadow-2xl ${style.bg} ${style.border}`}
        role="dialog"
      >
        <div className="overflow-y-auto">
          <CardArt className="h-44 w-full sm:h-60" name={cardTitle} />
          <div className="p-4 sm:p-6">
          <div className="flex items-start gap-3">
            <div className={`rounded-lg border p-2 ${style.border} bg-black/20`}>
              <Icon className={`h-7 w-7 ${style.accent}`} aria-hidden />
            </div>
            <div className="min-w-0 flex-1">
              <p className={`text-xs font-semibold uppercase tracking-wide ${style.accent}`}>{style.label}</p>
              {clubName ? <p className="mt-0.5 text-xs text-zinc-400">{clubName}</p> : null}
              <h2 id="gc-modal-title" className="mt-1 text-lg font-bold text-zinc-50">
                {cardTitle}
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400">{formatNewsDate(current.created_at)}</p>
            </div>
          </div>

          {current.detail ? (
            <p id="gc-modal-detail" className="mt-4 whitespace-pre-line text-sm leading-relaxed text-zinc-200">
              {humanizeNewsDetail(current.detail)}
            </p>
          ) : null}

          {linkedEffect ? (
            <div className="mt-4 rounded-md border border-amber-700/50 bg-amber-950/40 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-200">Aktiver Effekt</p>
              <p className="mt-1 text-sm text-zinc-200">{describePendingEffect(linkedEffect)}</p>
            </div>
          ) : null}
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-white/10 bg-black/20 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-4">
          <Button autoFocus className="w-full" onClick={dismiss} variant="secondary">
            Verstanden
          </Button>
          {linkedEffect ? (
            <Button className="w-full" onClick={goToActiveEffects} variant="outline">
              Zu aktiven Effekten
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

const SUMMARY_LIMIT = 3;

/** Several reports at once: one compact list instead of a stack of dialogs. */
function EventSummaryDialog({
  clubs,
  items,
  onOpenNews,
  onReadAll,
}: {
  clubs: LobbyClub[];
  items: MatchNewsSnapshot[];
  onOpenNews: () => void;
  onReadAll: () => void;
}) {
  // After a longer absence: the three most important, the rest on request.
  const [showAll, setShowAll] = useState(false);
  const importance: Record<string, number> = { injury: 0, bad_news: 1, good_news: 2 };
  const ranked = [...items].sort(
    (a, b) => (importance[a.category] ?? 3) - (importance[b.category] ?? 3) || new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
  const shown = showAll ? ranked : ranked.slice(0, SUMMARY_LIMIT);
  const hidden = ranked.length - shown.length;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center p-3 sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onReadAll} aria-hidden />
      <div
        aria-labelledby="gc-summary-title"
        aria-modal="true"
        className="relative z-10 flex max-h-[calc(100dvh-1.5rem)] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[var(--sc-line-strong)] bg-[var(--sc-surface)] shadow-2xl"
        role="dialog"
      >
        <div className="border-b border-[var(--sc-line)] px-4 py-3 sm:px-5">
          <p className="text-xs font-bold uppercase tracking-[0.1em] text-[var(--sc-amber)]">Neuigkeiten</p>
          <h2 id="gc-summary-title" className="text-lg font-bold text-zinc-50">
            {items.length} neue Ereignisse für deinen Verein
          </h2>
          <p className="text-sm text-[var(--sc-muted)]">Nur zur Info. Entscheidungen findest du unter „Aufgaben“.</p>
        </div>
        <ul className="divide-y divide-[var(--sc-line)] overflow-y-auto px-4 sm:px-5">
          {shown.map((item) => {
            const style = getCategoryStyle(item.category);
            const clubName = resolveClubName(clubs, item.club_id);
            return (
              <li className="flow-root py-3" key={item.id}>
                <CardArt className="float-right ml-3 h-[4.5rem] w-24 rounded-lg" name={parseGameChangerHeadline(item.headline)} sizes="96px" />
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded border px-1.5 py-0.5 text-xs font-semibold ${style.chipBg} ${style.chipBorder} ${style.chipText}`}>
                    {style.label}
                  </span>
                  {clubName ? <span className="text-xs text-zinc-400">{clubName}</span> : null}
                  <span className="ml-auto text-xs text-zinc-500">{formatNewsDate(item.created_at)}</span>
                </div>
                <p className="mt-1 font-semibold text-zinc-50">{parseGameChangerHeadline(item.headline)}</p>
                {item.detail ? (
                  <p className="mt-0.5 line-clamp-3 whitespace-pre-line text-sm text-zinc-300">{humanizeNewsDetail(item.detail)}</p>
                ) : null}
              </li>
            );
          })}
          {hidden > 0 ? (
            <li>
              <button className="min-h-11 w-full text-sm font-semibold text-sky-200 hover:underline" onClick={() => setShowAll(true)} type="button">
                {hidden === 1 ? "Eine weitere Nachricht anzeigen" : `${hidden} weitere Nachrichten anzeigen`}
              </button>
            </li>
          ) : null}
        </ul>
        <div className="grid gap-2 border-t border-[var(--sc-line)] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:grid-cols-2 sm:p-4">
          <Button autoFocus className="w-full" onClick={onReadAll}>
            Alle gelesen
          </Button>
          <Button className="w-full" onClick={onOpenNews} variant="outline">
            In Neuigkeiten ansehen
          </Button>
        </div>
      </div>
    </div>
  );
}
