"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Positions as filters, used by the squad and the transfer market. */
export const SQUAD_POSITION_FILTERS = [
  { key: "all", label: "Alle" },
  { key: "GK", label: "TW" },
  { key: "DEF", label: "ABW" },
  { key: "MID", label: "MF" },
  { key: "ATT", label: "ANG" },
] as const;
export type SquadPositionFilter = (typeof SQUAD_POSITION_FILTERS)[number]["key"];

export function playsFilteredPosition(player: { eligible_positions?: readonly string[] | null; position?: string | null }, filter: SquadPositionFilter) {
  if (filter === "all") return true;
  return player.eligible_positions?.length ? player.eligible_positions.includes(filter) : player.position === filter;
}

export function FilterChip({ active, count, label, onClick, ...props }: { "aria-label"?: string; active: boolean; count?: number; label: ReactNode; onClick: () => void }) {
  return (
    <button
      aria-pressed={active}
      className={cn(
        "inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition",
        active
          ? "border-[var(--sc-lime)] bg-[var(--sc-lime)] text-[var(--sc-lime-ink)]"
          : "border-[var(--sc-line-strong)] text-zinc-200 hover:border-[var(--sc-lime)]/60 hover:bg-white/5",
      )}
      onClick={onClick}
      type="button"
      {...props}
    >
      {label}
      {count === undefined ? null : <span className="sc-num text-xs font-bold opacity-70">{count}</span>}
    </button>
  );
}
