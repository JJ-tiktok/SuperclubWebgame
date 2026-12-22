"use client";

import {
  Crown,
  Trophy,
} from "lucide-react";
import {
  formatStars,
  getClubStatusLabel,
} from "@/components/game/lib/dashboard-helpers";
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

  type BoardEntry = { club_color: string | null; club_id: string; club_name: string; season_score: number };
  const boardEntries: BoardEntry[] = hasActiveSeason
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

  const BOARD_MIN = 20;
  const BOARD_MAX = 100;
  const positions = Array.from({ length: BOARD_MAX - BOARD_MIN + 1 }, (_, i) => BOARD_MIN + i);
  const scoreMap = new Map<number, BoardEntry[]>();
  for (const entry of boardEntries) {
    const pos = Math.min(Math.max(entry.season_score, BOARD_MIN), BOARD_MAX);
    const existing = scoreMap.get(pos) ?? [];
    existing.push(entry);
    scoreMap.set(pos, existing);
  }
  const clubsBelowBoard = boardEntries.filter((e) => e.season_score < BOARD_MIN);
  const clubsAboveBoard = boardEntries.filter((e) => e.season_score > BOARD_MAX);

  const BOARD_ZONES = [
    {
      label: "Neu aufgestiegen",
      min: BOARD_MIN,
      max: 39,
      emptyBorder: "border-rose-950",
      emptyText: "text-rose-900",
      occupiedBorder: "border-rose-600",
      occupiedBg: "bg-rose-950/70",
      occupiedText: "text-rose-200",
      headerText: "text-rose-400",
      headerLine: "bg-rose-950",
      legendDot: "bg-rose-500",
    },
    {
      label: "Etabliert",
      min: 40,
      max: 59,
      emptyBorder: "border-amber-950",
      emptyText: "text-amber-900",
      occupiedBorder: "border-amber-500",
      occupiedBg: "bg-amber-950/70",
      occupiedText: "text-amber-200",
      headerText: "text-amber-400",
      headerLine: "bg-amber-950",
      legendDot: "bg-amber-500",
    },
    {
      label: "Mittlerer Tabellenplatz",
      min: 60,
      max: 79,
      emptyBorder: "border-sky-950",
      emptyText: "text-sky-900",
      occupiedBorder: "border-sky-500",
      occupiedBg: "bg-sky-950/70",
      occupiedText: "text-sky-200",
      headerText: "text-sky-400",
      headerLine: "bg-sky-950",
      legendDot: "bg-sky-500",
    },
    {
      label: "Titelanwärter",
      min: 80,
      max: BOARD_MAX,
      emptyBorder: "border-emerald-950",
      emptyText: "text-emerald-900",
      occupiedBorder: "border-emerald-500",
      occupiedBg: "bg-emerald-950/70",
      occupiedText: "text-emerald-200",
      headerText: "text-emerald-400",
      headerLine: "bg-emerald-950",
      legendDot: "bg-emerald-500",
    },
  ] as const;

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
        <Panel className={cn("bg-zinc-950/85", season?.setup_error ? "border-amber-700" : "border-[var(--club-border)]")}>
          <PanelHeader>
            <div>
              <PanelTitle>Tabelle</PanelTitle>
              <PanelDescription>{season?.setup_error ?? "Managerwertung und Liga-Tabelle entstehen beim Start der Prematch-Phase."}</PanelDescription>
            </div>
            <Trophy size={18} className={season?.setup_error ? "text-amber-200" : "text-[var(--club-text)]"} aria-hidden />
          </PanelHeader>
        </Panel>
      )}

      <Panel id="positions">
        <PanelHeader>
          <div>
            <PanelTitle>Superclub-Positionsboard</PanelTitle>
            <PanelDescription>
              {hasActiveSeason
                ? "Position = Kadersterne + Siegpunkte aus Spielen gegen andere Manager."
                : "Noch keine laufende Saison. Positionen basieren auf den aktuellen Kadernsternen."}
            </PanelDescription>
          </div>
          <Trophy size={18} className="text-[var(--club-text)]" aria-hidden />
        </PanelHeader>

        <div className="mb-4 flex flex-wrap gap-x-5 gap-y-2">
          {BOARD_ZONES.map((zone) => (
            <div className="flex items-center gap-1.5" key={zone.label}>
              <span className={cn("h-2.5 w-2.5 rounded-full", zone.legendDot)} />
              <span className="text-xs text-zinc-400">
                {zone.label} <span className="text-zinc-600">({zone.min}–{zone.max})</span>
              </span>
            </div>
          ))}
        </div>

        <div className="space-y-4">
          {BOARD_ZONES.map((zone) => {
            const zonePositions = positions.filter((p) => p >= zone.min && p <= zone.max);
            return (
              <div key={zone.label}>
                <div className="mb-2 flex items-center gap-2">
                  <div className={cn("h-px flex-1", zone.headerLine)} />
                  <span className={cn("shrink-0 text-[10px] font-semibold uppercase tracking-widest", zone.headerText)}>
                    {zone.label} · {zone.min}–{zone.max}
                  </span>
                  <div className={cn("h-px flex-1", zone.headerLine)} />
                </div>
                <div className="grid grid-cols-10 gap-1.5">
                  {zonePositions.map((pos) => {
                    const clubsHere = scoreMap.get(pos) ?? [];
                    const ownIsHere = clubsHere.some((e) => e.club_id === ownClub?.id);
                    const hasClub = clubsHere.length > 0;
                    return (
                      <div
                        key={pos}
                        className={cn(
                          "relative flex aspect-square flex-col items-center justify-center overflow-hidden rounded-full border text-center",
                          ownIsHere
                            ? "border-[var(--club-color)] bg-[var(--club-color)]/20 ring-2 ring-[var(--club-color)]/40"
                            : hasClub
                              ? cn(zone.occupiedBorder, zone.occupiedBg)
                              : cn(zone.emptyBorder, "bg-zinc-900/20"),
                        )}
                        title={clubsHere.map((e) => `${e.club_name}: ${e.season_score}`).join(" · ")}
                      >
                        {hasClub ? (
                          <>
                            <ClubBadge
                              className="absolute inset-1 h-auto w-auto rounded-full border-0"
                              clubColor={clubsHere[0].club_color}
                              clubName={clubsHere[0].club_name}
                              imageClassName="p-[15%]"
                            />
                            <span className="absolute bottom-0 left-0 right-0 bg-black/60 text-center text-[7px] font-bold leading-tight text-white">
                              {pos}
                            </span>
                          </>
                        ) : (
                          <>
                            <span
                              className={cn(
                                "text-[10px] font-bold leading-none",
                                ownIsHere
                                  ? "text-[var(--club-text)]"
                                  : hasClub
                                    ? zone.occupiedText
                                    : zone.emptyText,
                              )}
                            >
                              {pos}
                            </span>
                            {clubsHere.length > 0 ? (
                              <span
                                className={cn(
                                  "mt-0.5 block w-full truncate px-0.5 text-[7px] font-medium leading-none",
                                  ownIsHere ? "text-[var(--club-text)]" : "text-zinc-400",
                                )}
                              >
                                {clubsHere.map((e) => (e.club_name.length > 5 ? `${e.club_name.substring(0, 4)}…` : e.club_name)).join("/")}
                              </span>
                            ) : null}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {clubsBelowBoard.length > 0 ? (
          <p className="mt-3 text-xs text-zinc-500">
            Noch nicht auf dem Board (unter {BOARD_MIN}): {clubsBelowBoard.map((e) => `${e.club_name} (${e.season_score})`).join(", ")}
          </p>
        ) : null}
        {clubsAboveBoard.length > 0 ? (
          <p className="mt-3 text-xs text-zinc-500">
            Position 100 überschritten: {clubsAboveBoard.map((e) => `${e.club_name} (${e.season_score})`).join(", ")}
          </p>
        ) : null}

        <div className="mt-5 border-t border-zinc-800 pt-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-500">Aktuelle Positionen</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {[...boardEntries]
              .sort((a, b) => b.season_score - a.season_score)
              .map((e) => {
                const isOwn = e.club_id === ownClub?.id;
                const zone = BOARD_ZONES.find((z) => e.season_score >= z.min && e.season_score <= z.max) ?? BOARD_ZONES[0];
                return (
                  <div
                    key={e.club_id}
                    className={cn(
                      "flex items-center gap-3 rounded-md border p-2",
                      isOwn
                        ? "border-[var(--club-color)] bg-[var(--club-color)]/10"
                        : "border-zinc-800 bg-zinc-900/40",
                    )}
                  >
                    <ClubBadge className="rounded-full" clubColor={e.club_color} clubName={e.club_name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className={cn("truncate text-xs font-semibold", isOwn ? "text-[var(--club-text)]" : "text-zinc-200")}>
                        {e.club_name}
                      </p>
                      <p className={cn("text-[10px]", zone.headerText)}>{zone.label}</p>
                    </div>
                    <span className={cn("shrink-0 text-sm font-black tabular-nums", isOwn ? "text-[var(--club-text)]" : "text-zinc-200")}>
                      {e.season_score}
                    </span>
                  </div>
                );
              })}
          </div>
        </div>
      </Panel>
      <ViewGuidePanel roomCode={snapshot.game.room_code} view="table" />
    </div>
  );
}
