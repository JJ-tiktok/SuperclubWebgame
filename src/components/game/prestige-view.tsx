"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Crown, Medal, Target, Trophy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelDescription, PanelHeader, PanelTitle } from "@/components/ui/panel";
import { PrestigeEarningGuide } from "@/components/game/prestige-earning-guide";
import { ViewGuidePanel } from "@/components/game/shared/view-guide-panel";
import { getSeasonCap } from "@/lib/lobby/game-length";
import { formatPrestigeAwardLabel, formatPrestigeAwardPoints, prestigePointsClassName } from "@/lib/lobby/prestige";
import type { LobbySnapshot, PrestigeAwardSnapshot, PrestigeSnapshot } from "@/lib/lobby/types";
import type { PhilosophyProgress } from "@/lib/lobby/prestige";
import { cn } from "@/lib/utils";

function PhilosophyProgressSlots({ progress }: { progress: PhilosophyProgress }) {
  if (!progress.slots?.length) {
    return null;
  }

  return (
    <div className="mt-3 grid gap-2 sm:grid-cols-2">
      {progress.slots.map((slot, index) => (
        <div
          key={`${slot?.club_player_id ?? "open"}-${index}`}
          className={cn(
            "rounded-md border px-3 py-2",
            slot ? "border-emerald-900/60 bg-emerald-950/20" : "border-zinc-800 bg-zinc-900/30",
          )}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Academy-Talent {index + 1}</p>
          <p className={cn("mt-1 text-sm font-medium", slot ? "text-emerald-200" : "text-zinc-600")}>
            {slot?.display_name ?? "Noch offen"}
          </p>
        </div>
      ))}
    </div>
  );
}

function ClubAwardsList({ awards }: { awards: PrestigeAwardSnapshot[] }) {
  if (awards.length === 0) {
    return <p className="mt-3 text-xs text-zinc-500">Noch keine Prestige-Punkte vergeben.</p>;
  }

  return (
    <ul className="mt-3 space-y-1.5 border-t border-zinc-800/80 pt-3">
      {awards.map((award) => (
        <li
          key={award.id}
          className="flex items-center justify-between gap-2 rounded-md bg-zinc-900/50 px-2.5 py-1.5"
        >
          <div className="min-w-0">
            <p className="truncate text-xs text-zinc-300">{formatPrestigeAwardLabel(award.category, award.metadata)}</p>
            <p className="text-[11px] text-zinc-600">Saison {award.season_number}</p>
          </div>
          <span className={cn("shrink-0 text-xs font-semibold", prestigePointsClassName(award.points))}>
            {formatPrestigeAwardPoints(award.points)}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function PrestigeView({
  prestige,
  ownClubId,
  roomCode,
  snapshot,
}: {
  prestige: PrestigeSnapshot | null;
  ownClubId?: string;
  roomCode: string;
  snapshot: LobbySnapshot;
}) {
  const [expandedClubId, setExpandedClubId] = useState<string | null>(null);

  if (!prestige?.enabled) {
    return (
      <Panel>
        <PanelTitle>Prestige</PanelTitle>
        <PanelDescription>Das Prestigesystem ist in diesem Spielstand deaktiviert.</PanelDescription>
      </Panel>
    );
  }

  const seasonCap = getSeasonCap(snapshot.game.settings);
  const ownClub = prestige.clubs.find((club) => club.club_id === ownClubId);
  const ownRank = prestige.clubs.findIndex((club) => club.club_id === ownClubId) + 1;
  const lastAward = prestige.own_awards[0];
  const formatPoints = (value: number) => new Intl.NumberFormat("de-DE").format(value);
  const ownPoints = ownClub?.prestige_points ?? 0;
  const ownProgress = Math.max(0, Math.min(100, Math.round((ownPoints / Math.max(1, prestige.target)) * 100)));

  return (
    <div className="space-y-4">
      {ownClub ? (
        <section className="rounded-2xl border border-[var(--sc-line)] bg-[var(--sc-surface)] p-4 sm:p-5" aria-labelledby="prestige-own">
          <p className="text-xs font-bold uppercase tracking-wide text-[var(--sc-muted)]" id="prestige-own">
            Dein Stand{ownRank > 0 ? ` · Platz ${ownRank} von ${prestige.clubs.length}` : ""}
          </p>
          <p className="sc-num mt-1 text-3xl font-bold text-zinc-50">
            <span className={ownPoints < 0 ? "text-[var(--sc-danger)]" : undefined}>{formatPoints(ownPoints)}</span>
            <span className="text-base font-semibold text-[var(--sc-muted)]"> von {formatPoints(prestige.target)} Prestige</span>
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-black/40" aria-hidden>
            <div className="h-full rounded-full bg-[var(--sc-lime)]" style={{ width: `${ownProgress}%` }} />
          </div>
          <p className="mt-3 text-sm text-zinc-300">
            {lastAward
              ? `Zuletzt ${formatPrestigeAwardPoints(lastAward.points)}: ${formatPrestigeAwardLabel(lastAward.category, lastAward.metadata)} (Saison ${lastAward.season_number}).`
              : "Noch keine Prestige-Punkte vergeben."}
          </p>
          <p className="mt-1 text-xs text-[var(--sc-muted)]">
            Das Spiel geht in die finale Saison, sobald ein Verein {formatPoints(prestige.target)} Prestige oder 2 Siege im Continental Cup hat.
            {seasonCap ? ` Spätestens Saison ${seasonCap} ist die letzte.` : ""}
            {prestige.is_final_season ? " Die finale Saison läuft." : ""}
          </p>
        </section>
      ) : null}

      {prestige.game_completed ? (
        <Panel className="border-amber-700/60 bg-amber-950/30">
          <PanelHeader>
            <div>
              <PanelTitle className="flex items-center gap-2 text-amber-100">
                <Crown size={18} aria-hidden />
                Spiel beendet
              </PanelTitle>
              <PanelDescription>
                {prestige.winner_club_name
                  ? `${prestige.winner_club_name} gewinnt mit dem höchsten Prestige.`
                  : "Das Spiel ist abgeschlossen."}
              </PanelDescription>
            </div>
          </PanelHeader>
        </Panel>
      ) : null}

      <Panel>
        <PanelHeader>
          <div>
            <PanelTitle>Prestige-Rennen</PanelTitle>
            <PanelDescription>
              Tippe auf einen Verein, um seine Punkte zu sehen.
            </PanelDescription>
          </div>
          <Target size={18} className="text-[var(--club-text)]" aria-hidden />
        </PanelHeader>

        <div className="space-y-3">
          {prestige.clubs.map((club, index) => {
            const progress = Math.max(0, Math.min(100, Math.round((club.prestige_points / prestige.target) * 100)));
            const isOwn = club.club_id === ownClubId;
            const isExpanded = expandedClubId === club.club_id;
            return (
              <div
                key={club.club_id}
                className={cn(
                  "rounded-lg border p-4",
                  isOwn ? "border-[var(--club-color)] bg-[var(--club-color)]/10" : "border-zinc-800 bg-zinc-900/50",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-zinc-500">#{index + 1}</span>
                    <p className="font-medium text-zinc-100">{club.club_name}</p>
                    {isOwn ? <Badge tone="blue">du</Badge> : null}
                    {club.philosophy_fulfilled ? <Badge tone="green">Philosophie erfüllt</Badge> : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={club.prestige_points < 0 ? "red" : "amber"}>{formatPoints(club.prestige_points)} Prestige</Badge>
                    {club.continental_wins > 0 ? (
                      <Badge tone="blue">
                        <Trophy size={12} aria-hidden />
                        {club.continental_wins}x CL
                      </Badge>
                    ) : null}
                    <Button
                      className="h-8 px-2"
                      onClick={() => setExpandedClubId(isExpanded ? null : club.club_id)}
                      type="button"
                      variant="ghost"
                    >
                      {isExpanded ? <ChevronUp size={16} aria-hidden /> : <ChevronDown size={16} aria-hidden />}
                      <span className="sr-only">{isExpanded ? "Punkte ausblenden" : "Punkte anzeigen"}</span>
                    </Button>
                  </div>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className="h-full rounded-full bg-[var(--club-color)]"
                    style={{ width: `${progress}%`, backgroundColor: club.club_color ?? undefined }}
                  />
                </div>
                {club.philosophy_label ? (
                  <div className="mt-2">
                    <p className="text-xs text-zinc-500">
                      Philosophie: {club.philosophy_label}
                      {club.philosophy_progress
                        ? ` (${club.philosophy_progress.current}/${club.philosophy_progress.target} ${club.philosophy_progress.label})`
                        : ""}
                    </p>
                    {isExpanded && club.philosophy_progress ? (
                      <PhilosophyProgressSlots progress={club.philosophy_progress} />
                    ) : null}
                  </div>
                ) : null}
                {isExpanded ? <ClubAwardsList awards={club.awards} /> : null}
              </div>
            );
          })}
        </div>
      </Panel>

      <details className="group rounded-2xl border border-[var(--sc-line)] bg-[var(--sc-surface)]/90">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-sm font-semibold text-zinc-100 sm:px-5 [&::-webkit-details-marker]:hidden">
          So sammelst du Prestige
          <ChevronDown className="h-4 w-4 transition group-open:rotate-180" aria-hidden />
        </summary>
        <div className="[&>section]:border-0 [&>section]:bg-transparent">
          <PrestigeEarningGuide settings={snapshot.game.settings} />
        </div>
      </details>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>Deine Philosophie</PanelTitle>
              <PanelDescription>Einmaliges Langzeitziel mit Prestige-Bonus.</PanelDescription>
            </div>
            <Medal size={18} className="text-[var(--club-text)]" aria-hidden />
          </PanelHeader>
          {ownClub?.philosophy_label ? (
            <div className="space-y-2">
              <p className="font-medium text-zinc-100">{ownClub.philosophy_label}</p>
              {ownClub.philosophy_progress ? (
                <>
                  <p className="text-sm text-zinc-400">
                    Fortschritt: {ownClub.philosophy_progress.current}/{ownClub.philosophy_progress.target}{" "}
                    {ownClub.philosophy_progress.label}
                  </p>
                  <PhilosophyProgressSlots progress={ownClub.philosophy_progress} />
                </>
              ) : null}
            </div>
          ) : (
            <p className="text-sm text-zinc-500">
              {snapshot.game.phase === "lobby"
                ? "Wähle deine Philosophie in der Lobby-Ansicht, bevor der Draft startet."
                : "Keine Philosophie gewählt."}
            </p>
          )}
        </Panel>

        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>Deine Prestige-Historie</PanelTitle>
              <PanelDescription>Alle vergebenen Prestige-Punkte deines Vereins.</PanelDescription>
            </div>
          </PanelHeader>
          <div className="max-h-80 space-y-2 overflow-y-auto">
            {prestige.own_awards.length === 0 ? (
              <p className="text-sm text-zinc-500">Noch keine Prestige-Punkte gesammelt.</p>
            ) : (
              prestige.own_awards.map((award) => (
                <div
                  key={award.id}
                  className="flex items-center justify-between rounded-md border border-zinc-800 bg-zinc-900/40 px-3 py-2"
                >
                  <div>
                    <p className="text-sm text-zinc-200">{formatPrestigeAwardLabel(award.category, award.metadata)}</p>
                    <p className="text-xs text-zinc-500">Saison {award.season_number}</p>
                  </div>
                  <Badge tone={award.points < 0 ? "red" : "green"}>{formatPrestigeAwardPoints(award.points)}</Badge>
                </div>
              ))
            )}
          </div>
        </Panel>
      </div>

      {snapshot.game.phase === "completed" ? null : (
        <p className="text-xs text-zinc-400">
          Finale Saison: {prestige.final_season_number
            ? `${snapshot.game.settings.final_season_number ? "" : "spätestens "}Saison ${prestige.final_season_number}`
            : "noch nicht ausgelöst"}.
        </p>
      )}
      <ViewGuidePanel roomCode={roomCode} view="prestige" />
    </div>
  );
}
