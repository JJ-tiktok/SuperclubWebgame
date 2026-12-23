"use client";

import {
  Crown,
  Trophy,
} from "lucide-react";
import {
  formatStars,
  getClubStatusLabel,
} from "@/components/game/lib/dashboard-helpers";
import { PositionTrack, type TrackEntry } from "@/components/game/shared/position-track";
import { ViewGuidePanel } from "@/components/game/shared/view-guide-panel";
import { ClubBadge } from "@/components/game/club-badge";
import { Badge } from "@/components/ui/badge";
import { Panel, PanelDescription, PanelHeader, PanelTitle } from "@/components/ui/panel";
import type {
  LobbyClub,
  LobbySnapshot,
} from "@/lib/lobby/types";
import { cn } from "@/lib/utils";

import { CpuStrengthBadge } from "@/components/game/dashboard-shared";

export function TableView({ ownClub, snapshot }: { ownClub: LobbyClub | undefined; snapshot: LobbySnapshot }) {
  const season = snapshot.season;
  const hasActiveSeason = Boolean(season && !season.setup_error);
  const clubColorById = new Map(snapshot.clubs.map((club) => [club.id, club.club_color ?? null]));

  const boardEntries: TrackEntry[] = hasActiveSeason
    ? season!.manager_standings.map((s) => ({
        club_color: clubColorById.get(s.club_id) ?? null,
        club_id: s.club_id,
        club_name: s.club_name,
        season_score: s.stage_score,
      }))
    : snapshot.clubs.map((c) => ({
        club_color: c.club_color ?? null,
        club_id: c.id,
        club_name: c.club_name,
        season_score: Math.round(c.squad_stars ?? 0),
      }));

  return (
    <div className="space-y-4">
      {hasActiveSeason ? (
        <>
          <Panel id="league">
            <PanelHeader>
              <div>
                <PanelTitle>Liga-Tabelle</PanelTitle>
                <PanelDescription>Alle Spiele der Saison, auch die gegen CPU-Teams.</PanelDescription>
              </div>
              <Trophy size={18} className="text-[var(--club-text)]" aria-hidden />
            </PanelHeader>
            <p className="mb-2 text-xs text-[var(--sc-muted)] sm:hidden">Seitlich wischen für weitere Spalten.</p>
            <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <table className="sc-num w-full min-w-[600px] text-left text-sm [&_td]:whitespace-nowrap">
                <thead className="border-b border-zinc-800 text-xs uppercase text-zinc-400">
                  <tr>
                    <th className="sticky left-0 z-10 bg-[var(--sc-surface)] py-2 pr-2" scope="col">
                      <span className="sr-only">Rang und </span>Team
                    </th>
                    <th className="py-2 pr-3" scope="col"><abbr title="Punkte">Pkt</abbr></th>
                    <th className="py-2 pr-3" scope="col"><abbr title="Spiele">Sp</abbr></th>
                    <th className="py-2 pr-3" scope="col"><abbr title="Siege">S</abbr></th>
                    <th className="py-2 pr-3" scope="col"><abbr title="Unentschieden">U</abbr></th>
                    <th className="py-2 pr-3" scope="col"><abbr title="Niederlagen">N</abbr></th>
                    <th className="py-2 pr-3" scope="col">Drittel</th>
                    <th className="py-2 pr-3" scope="col">Typ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70">
                  {season!.standings.map((standing) => {
                    const thirdDiff = standing.third_points_for - standing.third_points_against;
                    const isOwn = Boolean(ownClub && standing.participant.club_id === ownClub.id);
                    return (
                      <tr className={cn("text-zinc-300", isOwn && "bg-white/5")} key={standing.participant_id}>
                        <th className={cn("sticky left-0 z-10 max-w-[13rem] py-2.5 pr-2 text-left font-semibold text-zinc-50", isOwn ? "bg-[#1d302a]" : "bg-[var(--sc-surface)]")} scope="row">
                          <span className="mr-2 inline-block w-5 text-zinc-400">{standing.rank}</span>
                          <ClubBadge
                            className="mr-2 inline-flex h-7 w-7 align-middle"
                            clubColor={standing.participant.club_id ? clubColorById.get(standing.participant.club_id) : null}
                            clubName={standing.participant.display_name}
                            size="sm"
                          />
                          {standing.participant.display_name}
                          {isOwn ? <span className="ml-2 rounded bg-[var(--sc-lime)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--sc-lime-ink)]">Du</span> : null}
                        </th>
                        <td className="py-3 pr-3 text-base font-bold text-zinc-50">{standing.match_points}</td>
                        <td className="py-3 pr-3">{standing.played}</td>
                        <td className="py-3 pr-3">{standing.wins}</td>
                        <td className="py-3 pr-3">{standing.draws}</td>
                        <td className="py-3 pr-3">{standing.losses}</td>
                        <td className="py-3 pr-3 whitespace-nowrap">
                          {formatStars(standing.third_points_for)}:{formatStars(standing.third_points_against)} ({thirdDiff >= 0 ? "+" : ""}
                          {formatStars(thirdDiff)})
                        </td>
                        <td className="py-3 pr-3">
                          <div className="flex flex-wrap items-center gap-1">
                            <Badge tone={standing.participant.kind === "cpu" ? "blue" : "green"}>{standing.participant.kind === "cpu" ? "CPU" : "Manager"}</Badge>
                            {standing.participant.kind === "cpu" && standing.participant.cpu_strength_tier ? (
                              <CpuStrengthBadge tier={standing.participant.cpu_strength_tier} />
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel id="managers">
            <PanelHeader>
              <div>
                <PanelTitle>Managerwertung</PanelTitle>
                <PanelDescription>
                  Zählt nur Spiele zwischen Managern. Daraus ergeben sich Status und Attraktivität deines Vereins.
                </PanelDescription>
              </div>
              <Crown size={18} className="text-[var(--club-text)]" aria-hidden />
            </PanelHeader>
            <p className="mb-2 text-xs text-[var(--sc-muted)] sm:hidden">Seitlich wischen für weitere Spalten.</p>
            <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <table className="sc-num w-full min-w-[560px] text-left text-sm [&_td]:whitespace-nowrap">
                <thead className="border-b border-zinc-800 text-xs uppercase text-zinc-400">
                  <tr>
                    <th className="sticky left-0 z-10 bg-[var(--sc-surface)] py-2 pr-2" scope="col">
                      <span className="sr-only">Rang und </span>Club
                    </th>
                    <th className="py-2 pr-3" scope="col">Stufen-Score</th>
                    <th className="py-2 pr-3" scope="col">Siegpunkte</th>
                    <th className="py-2 pr-3" scope="col">Kader</th>
                    <th className="py-2 pr-3" scope="col">Status</th>
                    <th className="py-2 pr-3" scope="col">Attraktivität</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70">
                  {season!.manager_standings.map((standing) => {
                    const isOwn = standing.club_id === ownClub?.id;
                    return (
                      <tr className={cn("text-zinc-300", isOwn && "bg-white/5")} key={standing.club_id}>
                        <th className={cn("sticky left-0 z-10 py-3 pr-2 text-left font-semibold text-zinc-50", isOwn ? "bg-[#1d302a]" : "bg-[var(--sc-surface)]")} scope="row">
                          <span className="mr-2 inline-block w-5 text-zinc-400">{standing.rank}</span>
                          <ClubBadge className="mr-2 inline-flex h-7 w-7 align-middle" clubColor={clubColorById.get(standing.club_id)} clubName={standing.club_name} size="sm" />
                          {standing.club_name}
                          {isOwn ? <span className="ml-2 rounded bg-[var(--sc-lime)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--sc-lime-ink)]">Du</span> : null}
                        </th>
                        <td className="py-3 pr-3 text-base font-bold text-zinc-50">{standing.stage_score}</td>
                        <td className="py-3 pr-3">{standing.season_match_points}</td>
                        <td className="py-3 pr-3">{formatStars(standing.squad_stars)} Sterne</td>
                        <td className="py-3 pr-3">
                          <Badge tone="blue">{getClubStatusLabel(standing.status)}</Badge>
                        </td>
                        <td className="py-3 pr-3">{standing.attractiveness_stars} Sterne</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      ) : (
        <Panel className={season?.setup_error ? "border-amber-700" : ""}>
          <PanelHeader>
            <div>
              <PanelTitle>{season?.setup_error ? "Tabelle nicht bereit" : "Noch keine Tabelle"}</PanelTitle>
              <PanelDescription>{season?.setup_error ?? "Liga-Tabelle und Managerwertung erscheinen, sobald die Saison startet."}</PanelDescription>
            </div>
            <Trophy size={18} className={season?.setup_error ? "text-amber-200" : "text-[var(--club-text)]"} aria-hidden />
          </PanelHeader>
        </Panel>
      )}

      <Panel id="positions">
        <PanelHeader>
          <div>
            <PanelTitle>Der Weg nach oben</PanelTitle>
            <PanelDescription>
              {hasActiveSeason
                ? "Kadersterne plus Siegpunkte aus Spielen gegen andere Manager."
                : "Noch keine laufende Saison. Es zählen die aktuellen Kadersterne."}
            </PanelDescription>
          </div>
          <Trophy size={18} className="text-[var(--club-text)]" aria-hidden />
        </PanelHeader>

        <PositionTrack entries={boardEntries} ownClubId={ownClub?.id} />
      </Panel>
      <ViewGuidePanel roomCode={snapshot.game.room_code} view="table" />
    </div>
  );
}
