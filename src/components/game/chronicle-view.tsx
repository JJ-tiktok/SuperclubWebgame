"use client";

import { useState } from "react";
import { Newspaper, Trophy } from "lucide-react";
import { GameArt, TrophyArt, type TrophyKind } from "@/components/game/art/game-art";
import { ClubBadge } from "@/components/game/club-badge";
import { formatMoney, formatStars } from "@/components/game/lib/dashboard-helpers";
import { ViewGuidePanel } from "@/components/game/shared/view-guide-panel";
import { Panel, PanelDescription, PanelHeader, PanelTitle } from "@/components/ui/panel";
import { getArtSrc } from "@/lib/assets/art-slots";
import { PRESTIGE_CATEGORY } from "@/lib/lobby/prestige";
import { isSuperclub2 } from "@/lib/lobby/ruleset";
import type { SeasonChronicle } from "@/lib/lobby/superclub2";
import type { LobbyClub, LobbySnapshot } from "@/lib/lobby/types";
import { cn } from "@/lib/utils";

const TROPHIES: Array<{ category: string; kind: TrophyKind; label: string }> = [
  { category: PRESTIGE_CATEGORY.league_champion, kind: "league", label: "Meister" },
  { category: PRESTIGE_CATEGORY.continental_win, kind: "cup", label: "Continental Cup" },
  { category: PRESTIGE_CATEGORY.manager_rank_1, kind: "best-manager", label: "Bester Manager" },
];

/** One season as a front page. */
export function SeasonPaper({ paper }: { paper: SeasonChronicle }) {
  const facts = [
    paper.best_manager ? { title: "Bester Manager", text: paper.best_manager, detail: "Sieger der Managerwertung" } : null,
    paper.player_of_season
      ? {
          title: "Spieler der Saison",
          text: paper.player_of_season.name,
          detail: `${paper.player_of_season.clubName}, ${formatStars(paper.player_of_season.stars)} Sterne${paper.player_of_season.starsGained > 0 ? `, +${formatStars(paper.player_of_season.starsGained)} im Training` : ""}`,
        }
      : null,
    paper.transfer_of_season
      ? {
          title: "Transfer der Saison",
          text: paper.transfer_of_season.playerName,
          detail: `${paper.transfer_of_season.fromName ? `${paper.transfer_of_season.fromName} → ` : "Zu "}${paper.transfer_of_season.toName} für ${formatMoney(paper.transfer_of_season.price)}`,
        }
      : null,
    paper.embarrassment
      ? { title: "Blamage der Saison", text: paper.embarrassment.loser, detail: `Niederlage gegen ${paper.embarrassment.winner}, ${paper.embarrassment.score} nach Dritteln` }
      : null,
  ].filter((fact) => fact !== null);

  return (
    <article className="relative isolate overflow-hidden rounded-md bg-[#efe9da] p-4 font-serif text-[#1d1a14] shadow-xl shadow-black/40 sm:p-8">
      {getArtSrc("newspaper/paper") ? <GameArt className="absolute inset-0 -z-10" fallback={null} fit="cover" id="newspaper/paper" sizes="900px" /> : null}
      <header className="border-b-4 border-double border-[#1d1a14] pb-3 text-center">
        <p className="text-3xl font-black tracking-tight sm:text-5xl">Superclub Zeitung</p>
        <p className="mt-1 text-sm">Ausgabe zur Saison {paper.season_number}</p>
      </header>
      <h3 className="mt-5 text-balance text-2xl font-black leading-tight sm:text-4xl">{paper.headline}</h3>
      {paper.subline ? <p className="mt-2 text-base italic sm:text-lg">{paper.subline}</p> : null}
      {getArtSrc("newspaper/title-photo") ? (
        <GameArt className="mt-4 aspect-video w-full border border-[#1d1a14]/40" fallback={null} fit="cover" id="newspaper/title-photo" sizes="900px" />
      ) : null}
      <div className="mt-5 grid gap-6 md:grid-cols-[1fr_260px]">
        <div className="grid content-start gap-x-6 gap-y-4 sm:grid-cols-2">
          {facts.map((fact) => (
            <section className="border-t border-[#1d1a14]/50 pt-2" key={fact.title}>
              <h4 className="text-sm font-bold">{fact.title}</h4>
              <p className="text-xl font-black leading-tight">{fact.text}</p>
              <p className="mt-1 text-sm">{fact.detail}</p>
            </section>
          ))}
        </div>
        <table className="sc-num h-fit w-full text-sm">
          <caption className="border-t border-[#1d1a14]/50 py-2 text-left text-sm font-bold">Abschlusstabelle</caption>
          <tbody>
            {paper.table.map((row) => (
              <tr className={cn("border-t border-[#1d1a14]/20", row.human && "font-bold")} key={`${row.rank}-${row.name}`}>
                <td className="w-6 py-1">{row.rank}</td>
                <td className="py-1">{row.name}</td>
                <td className="py-1 text-right">{row.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </article>
  );
}

export function ChronicleView({ ownClub, snapshot }: { ownClub: LobbyClub | undefined; snapshot: LobbySnapshot }) {
  const history = snapshot.history;
  const [season, setSeason] = useState<number | null>(null);
  if (!history) {
    return (
      <Panel>
        <PanelTitle>Chronik</PanelTitle>
        <PanelDescription>Titel und Zeitungen werden geladen.</PanelDescription>
      </Panel>
    );
  }

  const paper = history.papers.find((entry) => entry.season_number === season) ?? history.papers[0];
  const clubs = [...snapshot.clubs].sort((a, b) => Number(b.id === ownClub?.id) - Number(a.id === ownClub?.id));

  return (
    <div className="space-y-4">
      <Panel id="trophies">
        <PanelHeader>
          <div>
            <PanelTitle>Trophäenschrank</PanelTitle>
            <PanelDescription>
              {history.trophies.length > 0 ? "Alle Titel dieser Runde." : "Noch leer. Die ersten Titel werden am Ende der Saison vergeben."}
            </PanelDescription>
          </div>
          <Trophy size={18} className="shrink-0 text-[var(--club-text)]" aria-hidden />
        </PanelHeader>
        <div className="grid gap-3 lg:grid-cols-2">
          {clubs.map((club) => (
            <section className={cn("rounded-xl border bg-black/20 p-3", club.id === ownClub?.id ? "border-[var(--club-border)]" : "border-[var(--sc-line)]")} key={club.id}>
              <div className="flex items-center gap-3">
                <ClubBadge clubColor={club.club_color} clubName={club.club_name} size="md" />
                <h3 className="font-semibold">{club.club_name}</h3>
              </div>
              <ul className="mt-3 grid grid-cols-3 gap-2">
                {TROPHIES.map((trophy) => {
                  const seasons = history.trophies.filter((entry) => entry.club_id === club.id && entry.category === trophy.category).map((entry) => entry.season_number);
                  return (
                    <li className="flex flex-col items-center rounded-lg bg-white/[0.03] p-2 text-center" key={trophy.kind}>
                      <TrophyArt className={cn("h-14 w-14 sm:h-16 sm:w-16", seasons.length === 0 && "opacity-20 grayscale")} kind={trophy.kind} />
                      <p className="mt-1 text-xs text-[var(--sc-muted)]">{trophy.label}</p>
                      <p className="sc-num text-lg font-bold">{seasons.length}</p>
                      {seasons.length > 0 ? <p className="text-xs text-[var(--sc-muted)]">Saison {seasons.join(", ")}</p> : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </Panel>

      {isSuperclub2(snapshot.game.settings) ? (
        <Panel id="papers">
          <PanelHeader>
            <div>
              <PanelTitle>Superclub Zeitung</PanelTitle>
              <PanelDescription>{paper ? "Eine Ausgabe für jede gespielte Saison." : "Die erste Ausgabe erscheint am Ende der Saison."}</PanelDescription>
            </div>
            <Newspaper size={18} className="shrink-0 text-[var(--club-text)]" aria-hidden />
          </PanelHeader>
          {history.papers.length > 1 ? (
            <div className="mb-4 flex flex-wrap gap-2">
              {[...history.papers].reverse().map((entry) => (
                <button
                  aria-pressed={entry === paper}
                  className={cn(
                    "min-h-11 rounded-lg border px-3 text-sm font-semibold",
                    entry === paper ? "border-[var(--sc-lime)] text-[var(--sc-lime)]" : "border-[var(--sc-line-strong)] text-[var(--sc-muted)] hover:bg-white/5",
                  )}
                  key={entry.season_number}
                  onClick={() => setSeason(entry.season_number)}
                  type="button"
                >
                  Saison {entry.season_number}
                </button>
              ))}
            </div>
          ) : null}
          {paper ? <SeasonPaper paper={paper} /> : null}
        </Panel>
      ) : null}
      <ViewGuidePanel hiddenSectionIds={isSuperclub2(snapshot.game.settings) ? undefined : ["papers"]} roomCode={snapshot.game.room_code} view="chronicle" />
    </div>
  );
}
