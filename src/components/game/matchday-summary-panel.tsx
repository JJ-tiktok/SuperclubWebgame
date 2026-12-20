import { ArrowDown, ArrowUp, Flag, Minus } from "lucide-react";
import { Panel, PanelDescription, PanelHeader, PanelTitle } from "@/components/ui/panel";
import { getMatchdaySummary } from "@/lib/lobby/matchday-summary";
import type { SeasonFixtureSnapshot } from "@/lib/lobby/types";
import { cn } from "@/lib/utils";

/** Results of the last played matchday and how the table moved. */
export function MatchdaySummaryPanel({ fixtures, ownClubId }: { fixtures: SeasonFixtureSnapshot[]; ownClubId?: string | null }) {
  const summary = getMatchdaySummary(fixtures, ownClubId);
  if (!summary) return null;

  const own = summary.table.find((row) => row.isOwn);
  const ownResult = summary.results.find((result) => result.isOwn);

  return (
    <Panel className="border-[var(--club-border)] bg-zinc-950/85" id="summary">
      <PanelHeader>
        <div>
          <PanelTitle>Rückblick Spieltag {summary.matchday}</PanelTitle>
          <PanelDescription>{describeOwnMatchday(own, ownResult)}</PanelDescription>
        </div>
        <Flag size={18} className="text-[var(--club-color)]" aria-hidden />
      </PanelHeader>
      <div className="grid gap-4 lg:grid-cols-2">
        <ul className="space-y-1.5" aria-label="Ergebnisse">
          {summary.results.map((result) => (
            <li
              className={cn(
                "grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-md border px-3 py-2 text-sm",
                result.isOwn ? "border-[var(--club-color)] bg-[var(--club-soft)]" : "border-zinc-800 bg-zinc-900/60",
              )}
              key={result.fixtureId}
            >
              <span className={cn("min-w-0 break-words", result.homeThirds > result.awayThirds ? "font-semibold text-zinc-50" : "text-zinc-300")}>
                {result.homeName}
              </span>
              <span className="rounded bg-black/30 px-2 py-0.5 font-mono font-semibold tabular-nums text-zinc-50">
                {result.homeThirds}:{result.awayThirds}
              </span>
              <span
                className={cn(
                  "min-w-0 break-words text-right",
                  result.awayThirds > result.homeThirds ? "font-semibold text-zinc-50" : "text-zinc-300",
                )}
              >
                {result.awayName}
              </span>
            </li>
          ))}
        </ul>
        <ol className="space-y-1" aria-label="Tabelle nach dem Spieltag">
          {summary.table.map((row) => (
            <li
              className={cn(
                "flex items-center gap-2 rounded-md px-3 py-1.5 text-sm",
                row.isOwn ? "bg-[var(--club-soft)] font-semibold text-zinc-50" : "text-zinc-300",
              )}
              key={row.participantId}
            >
              <span className="w-5 text-right tabular-nums text-zinc-500">{row.rank}.</span>
              <RankChange previous={row.previousRank} rank={row.rank} />
              <span className="min-w-0 flex-1 truncate" title={row.name}>
                {row.name}
              </span>
              <span className="tabular-nums">{row.points} Pkt.</span>
            </li>
          ))}
        </ol>
      </div>
    </Panel>
  );
}

function RankChange({ previous, rank }: { previous: number | null; rank: number }) {
  if (previous == null || previous === rank) {
    return <Minus aria-label="unverändert" className="h-3.5 w-3.5 text-zinc-600" />;
  }
  return previous > rank ? (
    <ArrowUp aria-label={`${previous - rank} Plätze hoch`} className="h-3.5 w-3.5 text-emerald-400" />
  ) : (
    <ArrowDown aria-label={`${rank - previous} Plätze runter`} className="h-3.5 w-3.5 text-rose-400" />
  );
}

function describeOwnMatchday(
  own: { rank: number; previousRank: number | null } | undefined,
  ownResult: { homeThirds: number; awayThirds: number; homeName: string; awayName: string } | undefined,
) {
  if (!own) return "Ergebnisse und Tabelle nach dem letzten Spieltag.";
  const place = `Platz ${own.rank}`;
  if (own.previousRank == null || own.previousRank === own.rank) {
    return ownResult ? `${ownResult.homeName} ${ownResult.homeThirds}:${ownResult.awayThirds} ${ownResult.awayName} · ${place}` : place;
  }
  const move = own.previousRank > own.rank ? `hoch von ${own.previousRank}` : `runter von ${own.previousRank}`;
  return ownResult
    ? `${ownResult.homeName} ${ownResult.homeThirds}:${ownResult.awayThirds} ${ownResult.awayName} · ${place} (${move})`
    : `${place} (${move})`;
}
