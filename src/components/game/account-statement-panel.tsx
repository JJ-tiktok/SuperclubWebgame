"use client";

import { ReceiptText } from "lucide-react";
import { formatMoney } from "@/components/game/lib/dashboard-helpers";
import { Panel, PanelDescription, PanelHeader, PanelTitle } from "@/components/ui/panel";
import type { AccountEntrySnapshot } from "@/lib/lobby/types";
import { cn } from "@/lib/utils";

const FIRST_ENTRIES = 6;

function Entries({ entries }: { entries: AccountEntrySnapshot[] }) {
  return (
    <ul className="divide-y divide-[var(--sc-line)]">
      {entries.map((entry) => (
        <li className="flex items-center justify-between gap-3 py-2.5" key={entry.id}>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-zinc-100">{entry.label}</p>
            <p className="truncate text-xs text-[var(--sc-muted)]">
              {[entry.season_number ? `Saison ${entry.season_number}` : null, entry.detail].filter(Boolean).join(" · ") || "Ohne Details"}
            </p>
          </div>
          <p className={cn("sc-num shrink-0 text-sm font-bold", entry.amount > 0 ? "text-[var(--sc-lime)]" : "text-[var(--sc-danger)]")}>
            {entry.amount > 0 ? "+" : "−"}
            {formatMoney(Math.abs(entry.amount))}
          </p>
        </li>
      ))}
    </ul>
  );
}

export function AccountStatementPanel({ entries }: { entries: AccountEntrySnapshot[] }) {
  const rest = entries.slice(FIRST_ENTRIES);
  return (
    <Panel id="statement">
      <PanelHeader>
        <div>
          <PanelTitle>Kontoauszug</PanelTitle>
          <PanelDescription>{entries.length > 0 ? "Deine letzten Buchungen, die neueste zuerst." : "Bisher gibt es keine Buchungen."}</PanelDescription>
        </div>
        <ReceiptText size={18} className="shrink-0 text-[var(--club-text)]" aria-hidden />
      </PanelHeader>
      <Entries entries={entries.slice(0, FIRST_ENTRIES)} />
      {rest.length > 0 ? (
        <details className="group border-t border-[var(--sc-line)]">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-sky-200">{rest.length} ältere Buchungen</summary>
          <Entries entries={rest} />
        </details>
      ) : null}
    </Panel>
  );
}
