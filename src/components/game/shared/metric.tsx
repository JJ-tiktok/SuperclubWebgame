"use client";

import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Compact KPI/metric tile used on the dashboard and several sub-views.
 */
export function Metric({
  detail,
  icon: Icon,
  label,
  value,
}: {
  detail: string;
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-[var(--sc-line)] bg-[var(--sc-surface)] bg-gradient-to-b from-white/[0.04] to-transparent p-3 sm:p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm text-[var(--sc-muted)]">{label}</p>
          <p className="sc-num mt-1 break-words text-xl font-extrabold text-zinc-50 sm:text-2xl">{value}</p>
          <p className="mt-0.5 text-xs text-[var(--sc-muted)] sm:mt-1">{detail}</p>
        </div>
        <Icon size={16} className="hidden shrink-0 text-[var(--club-text)] sm:block" aria-hidden />
      </div>
    </div>
  );
}

/** Figure on a title picture. Needs a `dl` around it. */
export function HeadFigure({ label, value, warn = false }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="rounded-xl border border-white/10 bg-black/45 px-3 py-2 backdrop-blur-sm sm:px-4">
      <dt className="text-xs text-zinc-300">{label}</dt>
      <dd className={cn("sc-num text-base font-extrabold sm:text-xl", warn ? "text-[var(--sc-amber)]" : "text-white")}>{value}</dd>
    </div>
  );
}

/**
 * Small label/value pair tile for dense info grids.
 */
export function SmallInfo({
  label,
  value,
  valueClassName,
}: {
  label: string;
  value: string;
  valueClassName?: string;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-[var(--sc-line)] bg-black/20 p-2">
      <p className="text-xs text-[var(--sc-muted)]">{label}</p>
      <p className={cn("sc-num mt-1 break-words text-sm text-zinc-100", valueClassName)}>{value}</p>
    </div>
  );
}
