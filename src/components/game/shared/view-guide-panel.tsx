"use client";

import { ChevronDown, CircleHelp } from "lucide-react";
import { useEffect, useId, useState, useSyncExternalStore } from "react";
import type { GameView } from "@/components/game/lib/dashboard-helpers";
import { filterVisibleSections, getViewGuide } from "@/components/game/lib/view-guides";
import { ViewSectionNav } from "@/components/game/shared/view-section-nav";
import { cn } from "@/lib/utils";

function subscribeNothing() {
  return () => {};
}

// Whether a guide had been seen before this page load. Cached so marking it as
// seen does not collapse the guide while the player is reading it.
const seenBeforeLoad = new Map<string, boolean>();

function readStoredCollapsed(storageKey: string, seenKey: string) {
  try {
    const stored = window.localStorage.getItem(storageKey);
    if (stored === "1" || stored === "0") {
      return stored === "1";
    }
    if (!seenBeforeLoad.has(seenKey)) {
      seenBeforeLoad.set(seenKey, window.localStorage.getItem(seenKey) === "1");
    }
    // Collapsed to one sentence by default; a stored "0" (opened before) keeps it open.
    return true;
  } catch {
    return false;
  }
}

function getCollapsedStorageKey(view: GameView) {
  return `view-guide-collapsed:${view}`;
}

function getSeenStorageKey(view: GameView) {
  return `view-guide-seen:${view}`;
}

export function ViewGuidePanel({
  hiddenSectionIds,
  view,
}: {
  hiddenSectionIds?: string[];
  roomCode?: string;
  view: GameView;
}) {
  const guide = getViewGuide(view);
  const contentId = useId();
  const storageKey = getCollapsedStorageKey(view);
  const seenKey = getSeenStorageKey(view);
  // The stored value is read on the client only; the server always renders it expanded.
  const hydrated = useSyncExternalStore(subscribeNothing, () => true, () => false);
  const stored = useSyncExternalStore(subscribeNothing, () => readStoredCollapsed(storageKey, seenKey), () => true);
  const [override, setOverride] = useState<{ key: string; collapsed: boolean } | null>(null);
  const collapsed = override?.key === storageKey ? override.collapsed : stored;
  useEffect(() => {
    try {
      window.localStorage.setItem(seenKey, "1");
    } catch {
      // ignore storage errors
    }
  }, [seenKey]);
  const sections = filterVisibleSections(guide.sections, hiddenSectionIds);

  function toggleCollapsed() {
    const next = !collapsed;
    setOverride({ key: storageKey, collapsed: next });
    try {
      window.localStorage.setItem(storageKey, next ? "1" : "0");
    } catch {
      // ignore storage errors
    }
  }

  const firstSentence = guide.summary.match(/^[^.!?]+[.!?]/)?.[0] ?? guide.summary;

  return (
    <section aria-label={`Hilfe: ${guide.title}`} className="rounded-2xl border border-[var(--sc-line)] bg-[var(--sc-surface)]/60">
      <div className="flex items-center gap-3 px-3 py-2 sm:px-4">
        <CircleHelp className="h-4 w-4 shrink-0 text-sky-300" aria-hidden />
        <p className="min-w-0 flex-1 text-sm text-[var(--sc-muted)]">{firstSentence}</p>
        <button
          aria-controls={contentId}
          aria-expanded={hydrated ? !collapsed : false}
          className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2.5 text-sm font-semibold text-sky-200 transition hover:bg-white/5"
          onClick={toggleCollapsed}
          type="button"
        >
          Hilfe
          <ChevronDown className={cn("h-4 w-4 transition", hydrated && !collapsed && "rotate-180")} aria-hidden />
        </button>
      </div>

      {hydrated && !collapsed ? (
        <div className="space-y-3 border-t border-[var(--sc-line)] px-4 pb-4 pt-3" id={contentId}>
          <p className="text-sm text-[var(--sc-muted)]">{guide.summary}</p>
          {guide.tips?.length ? (
            <ul className="list-disc space-y-1 pl-5 text-sm text-[var(--sc-muted)]">
              {guide.tips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          ) : null}
          {sections.length > 0 ? (
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--sc-muted)]">Bereiche auf dieser Seite</p>
              <ViewSectionNav sections={sections} />
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
