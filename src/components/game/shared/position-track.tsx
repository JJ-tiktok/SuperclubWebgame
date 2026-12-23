import { ClubBadge } from "@/components/game/club-badge";
import { cn } from "@/lib/utils";

const BOARD_MIN = 20;
const BOARD_MAX = 100;

const ZONES = [
  { label: "Neu aufgestiegen", short: "Neu", min: 20, track: "bg-rose-500/25", text: "text-rose-300" },
  { label: "Etabliert", short: "Etabliert", min: 40, track: "bg-amber-500/25", text: "text-amber-300" },
  { label: "Mittlerer Tabellenplatz", short: "Mitte", min: 60, track: "bg-sky-500/25", text: "text-sky-300" },
  { label: "Titelanwärter", short: "Titel", min: 80, track: "bg-emerald-500/30", text: "text-emerald-300" },
] as const;

export type TrackEntry = { club_color: string | null; club_id: string; club_name: string; season_score: number };

function describe(score: number) {
  const index = ZONES.findLastIndex((zone) => score >= zone.min);
  const next = ZONES[index + 1];
  return {
    label: index < 0 ? "Noch nicht auf dem Board" : ZONES[index].label,
    text: index < 0 ? "text-zinc-400" : ZONES[index].text,
    toNext: next ? `noch ${next.min - score} bis ${next.label}` : null,
  };
}

/** One lane per club through the four stages, strongest first. */
export function PositionTrack({ entries, ownClubId }: { entries: TrackEntry[]; ownClubId?: string }) {
  return (
    <div>
      <div aria-hidden className="mb-3 grid grid-cols-4 gap-1 text-center text-xs font-semibold">
        {ZONES.map((zone) => (
          <span className={zone.text} key={zone.label}>
            <span className="sm:hidden">{zone.short}</span>
            <span className="hidden sm:inline">{zone.label}</span>
            <span className="sc-num block font-normal text-zinc-500">ab {zone.min}</span>
          </span>
        ))}
      </div>
      <ol className="space-y-3">
        {[...entries]
          .sort((a, b) => b.season_score - a.season_score)
          .map((entry) => {
            const own = entry.club_id === ownClubId;
            const stage = describe(entry.season_score);
            const share = (Math.min(Math.max(entry.season_score, BOARD_MIN), BOARD_MAX) - BOARD_MIN) / (BOARD_MAX - BOARD_MIN);
            return (
              <li className={cn("rounded-xl border p-3", own ? "border-[var(--club-border)] bg-[var(--club-color)]/10" : "border-[var(--sc-line)] bg-black/15")} key={entry.club_id}>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="min-w-0 truncate font-bold text-zinc-50">
                    {entry.club_name}
                    {own ? <span className="ml-2 rounded bg-[var(--sc-lime)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--sc-lime-ink)]">Du</span> : null}
                  </p>
                  <p className="sc-num text-xl font-extrabold text-zinc-50">{entry.season_score}</p>
                </div>
                <div aria-hidden className="relative mt-2 h-10">
                  <div className="absolute inset-x-0 top-1/2 grid h-3 -translate-y-1/2 grid-cols-4 gap-1">
                    {ZONES.map((zone) => (
                      <span className={cn("rounded-full", zone.track)} key={zone.label} />
                    ))}
                  </div>
                  {/* The badge is 40px wide: keep it inside the lane at both ends. */}
                  <span className="absolute top-0 drop-shadow-[0_3px_6px_rgb(0_0_0/0.7)] transition-[left] duration-700" style={{ left: `calc(${share * 100}% - ${share * 40}px)` }}>
                    <ClubBadge clubColor={entry.club_color} clubName={entry.club_name} />
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-[var(--sc-muted)]">
                  <span className={cn("font-semibold", stage.text)}>{stage.label}</span>
                  {stage.toNext ? <span className="sc-num"> · {stage.toNext}</span> : null}
                </p>
              </li>
            );
          })}
      </ol>
    </div>
  );
}
