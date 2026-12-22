import Link from "next/link";
import { ChevronDown, ChevronRight, Crown } from "lucide-react";
import { ClubBadge } from "@/components/game/club-badge";
import { getPhaseLabel } from "@/lib/lobby/phases";
import type { SavedGameSummary } from "@/lib/lobby/types";

const VISIBLE_GAMES = 4;

/** Own games, last played first; the whole card opens the game. */
export function SavedGamesList({ games }: { games: SavedGameSummary[] }) {
  if (games.length === 0) return null;
  const older = games.slice(VISIBLE_GAMES);

  return (
    <section aria-labelledby="saved-games">
      <h2 className="text-xl font-bold tracking-tight" id="saved-games">
        Weiterspielen
      </h2>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {games.slice(0, VISIBLE_GAMES).map((game) => (
          <GameCard game={game} key={game.id} />
        ))}
      </div>
      {older.length > 0 ? (
        <details className="group mt-3">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-[var(--sc-muted)] hover:text-[var(--sc-text)] [&::-webkit-details-marker]:hidden">
            <ChevronDown aria-hidden className="h-4 w-4 transition group-open:rotate-180" />
            {older.length} {older.length === 1 ? "älterer Spielstand" : "ältere Spielstände"}
          </summary>
          <div className="mt-2 grid gap-3 md:grid-cols-2">
            {older.map((game) => (
              <GameCard game={game} key={game.id} />
            ))}
          </div>
        </details>
      ) : null}
    </section>
  );
}

function GameCard({ game }: { game: SavedGameSummary }) {
  const ownName = game.own_club_name ?? game.save_name;
  const others = game.clubs.filter((club) => !club.own);

  return (
    <Link
      className="group relative flex items-center gap-4 overflow-hidden rounded-2xl border border-[var(--sc-line)] bg-[var(--sc-surface)] p-4 transition hover:border-[var(--sc-lime)] hover:bg-[var(--sc-surface-2)]"
      href={`/games/${game.room_code}`}
    >
      <ClubBadge clubColor={game.own_club_color} clubName={ownName} size="lg" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate font-bold">{ownName}</span>
          {game.is_host ? <Crown aria-label="Du bist Host" className="h-4 w-4 shrink-0 text-[var(--sc-amber)]" /> : null}
          {game.ruleset_label === "Superclub 2.0" ? (
            <span className="shrink-0 rounded border border-[var(--sc-lime)]/60 px-1.5 text-xs font-bold text-[var(--sc-lime)]">2.0</span>
          ) : null}
        </span>
        <span className="mt-0.5 block truncate text-sm">
          {game.phase === "lobby" ? "Warteraum" : `Saison ${game.season_number} · ${getPhaseLabel(game.phase)}`}
        </span>
        <span className="mt-0.5 block truncate text-xs text-[var(--sc-muted)]">
          <span className="font-mono">{game.room_code}</span> · {formatSavedAt(game.last_saved_at)}
        </span>
      </span>
      {others.length > 0 ? (
        <span aria-label={`Mit ${others.map((club) => club.name).join(", ")}`} className="hidden shrink-0 -space-x-2 sm:flex" role="img">
          {others.slice(0, 3).map((club) => (
            <ClubBadge clubColor={club.color} clubName={club.name} key={club.id} size="sm" />
          ))}
        </span>
      ) : null}
      <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-[var(--sc-muted)] transition group-hover:translate-x-0.5 group-hover:text-[var(--sc-lime)]" />
    </Link>
  );
}

function formatSavedAt(value: string) {
  if (!value) return "noch nicht gespielt";
  return new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }).format(new Date(value));
}
