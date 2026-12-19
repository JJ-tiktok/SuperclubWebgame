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
      label: "Titelanwaerter",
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
      <ViewGuidePanel roomCode={snapshot.game.room_code} view="table" />
      <Panel className="border-[var(--club-border)] bg-zinc-950/85" id="positions">
        <PanelHeader>
          <div>
            <PanelTitle>Superclub-Positionsboard</PanelTitle>
            <PanelDescription>
              {hasActiveSeason
                ? "Position = Kadersterne + Siegpunkte aus Spielen gegen andere Manager."
                : "Noch keine laufende Saison. Positionen basieren auf den aktuellen Kadernsternen."}
            </PanelDescription>
          </div>
          <Trophy size={18} className="text-[var(--club-color)]" aria-hidden />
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
                                  ? "text-[var(--club-color)]"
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
                                  ownIsHere ? "text-[var(--club-color)]" : "text-zinc-400",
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
            Position 100 ueberschritten: {clubsAboveBoard.map((e) => `${e.club_name} (${e.season_score})`).join(", ")}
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
                      <p className={cn("truncate text-xs font-semibold", isOwn ? "text-[var(--club-color)]" : "text-zinc-200")}>
                        {e.club_name}
                      </p>
                      <p className={cn("text-[10px]", zone.headerText)}>{zone.label}</p>
                    </div>
                    <span className={cn("shrink-0 text-sm font-black tabular-nums", isOwn ? "text-[var(--club-color)]" : "text-zinc-200")}>
                      {e.season_score}
                    </span>
                  </div>
                );
              })}
          </div>
        </div>
      </Panel>

      {hasActiveSeason ? (
        <>
          <Panel className="border-[var(--club-border)] bg-zinc-950/85" id="managers">
            <PanelHeader>
              <div>
                <PanelTitle>Managerwertung</PanelTitle>
                <PanelDescription>
                  Rangliste nach Siegpunkten (nur Manager-Spiele). Status und Attraktivitaet aus Kadersterne + Siegpunkte.
                </PanelDescription>
              </div>
              <Crown size={18} className="text-[var(--club-color)]" aria-hidden />
            </PanelHeader>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-zinc-800 text-xs uppercase text-zinc-500">
                  <tr>
                    <th className="py-2 pr-3">#</th>
                    <th className="py-2 pr-3">Club</th>
                    <th className="py-2 pr-3">Kader</th>
                    <th className="py-2 pr-3">Siegpunkte</th>
                    <th className="py-2 pr-3">Stufen-Score</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Attraktivitaet</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-900">
                  {season!.manager_standings.map((standing) => (
                    <tr className="text-zinc-300" key={standing.club_id}>
                      <td className="py-3 pr-3 font-semibold text-zinc-50">{standing.rank}</td>
                      <td className="py-3 pr-3 font-semibold text-zinc-50">{standing.club_name}</td>
                      <td className="py-3 pr-3">{formatStars(standing.squad_stars)}</td>
                      <td className="py-3 pr-3">{standing.season_match_points}</td>
                      <td className="py-3 pr-3 text-base font-bold text-zinc-50">{standing.stage_score}</td>
                      <td className="py-3 pr-3">
                        <Badge tone="blue">{getClubStatusLabel(standing.status)}</Badge>
                      </td>
                      <td className="py-3 pr-3">{standing.attractiveness_stars} Sterne</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel className="border-[var(--club-border)] bg-zinc-950/85" id="league">
            <PanelHeader>
              <div>
                <PanelTitle>Liga-Tabelle</PanelTitle>
                <PanelDescription>Kosmetische Saisonansicht mit Human- und CPU-Teams.</PanelDescription>
              </div>
              <Trophy size={18} className="text-[var(--club-color)]" aria-hidden />
            </PanelHeader>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-zinc-800 text-xs uppercase text-zinc-500">
                  <tr>
                    <th className="py-2 pr-3">#</th>
                    <th className="py-2 pr-3">Team</th>
                    <th className="py-2 pr-3">Typ</th>
                    <th className="py-2 pr-3">Sp</th>
                    <th className="py-2 pr-3">S</th>
                    <th className="py-2 pr-3">U</th>
                    <th className="py-2 pr-3">N</th>
                    <th className="py-2 pr-3">Drittel</th>
                    <th className="py-2 pr-3">Pkt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-900">
                  {season!.standings.map((standing) => {
                    const thirdDiff = standing.third_points_for - standing.third_points_against;
                    return (
                      <tr className="text-zinc-300" key={standing.participant_id}>
                        <td className="py-3 pr-3 font-semibold text-zinc-50">{standing.rank}</td>
                        <td className="py-3 pr-3 font-semibold text-zinc-50">{standing.participant.display_name}</td>
                        <td className="py-3 pr-3">
                          <div className="flex flex-wrap items-center gap-1">
                            <Badge tone={standing.participant.kind === "cpu" ? "blue" : "green"}>{standing.participant.kind === "cpu" ? "CPU" : "Manager"}</Badge>
                            {standing.participant.kind === "cpu" && standing.participant.cpu_strength_tier ? (
                              <CpuStrengthBadge tier={standing.participant.cpu_strength_tier} />
                            ) : null}
                          </div>
                        </td>
                        <td className="py-3 pr-3">{standing.played}</td>
                        <td className="py-3 pr-3">{standing.wins}</td>
                        <td className="py-3 pr-3">{standing.draws}</td>
                        <td className="py-3 pr-3">{standing.losses}</td>
                        <td className="py-3 pr-3">
                          {formatStars(standing.third_points_for)}:{formatStars(standing.third_points_against)} ({thirdDiff >= 0 ? "+" : ""}
                          {formatStars(thirdDiff)})
                        </td>
                        <td className="py-3 pr-3 text-base font-bold text-zinc-50">{standing.match_points}</td>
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
            <Trophy size={18} className={season?.setup_error ? "text-amber-200" : "text-[var(--club-color)]"} aria-hidden />
          </PanelHeader>
        </Panel>
      )}
    </div>
  );
}
