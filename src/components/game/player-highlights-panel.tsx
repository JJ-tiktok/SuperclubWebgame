"use client";

import Link from "next/link";
import { PlayerArt } from "@/components/game/art/game-art";
import { getPlayerHighlights } from "@/components/game/lib/player-highlights";
import { Panel, PanelDescription, PanelHeader, PanelTitle } from "@/components/ui/panel";
import type { ClubPlayerSnapshot } from "@/lib/lobby/types";
import { Clock3, Sparkles, Star, TrendingUp, Users } from "lucide-react";

const CATEGORY_ICONS = {
  top_rated: Star,
  highest_potential: Sparkles,
  highest_growth_potential: TrendingUp,
  longest_tenure: Clock3,
} as const;

export function PlayerHighlightsPanel({
  roomCode,
  squad,
}: {
  roomCode?: string;
  squad: ClubPlayerSnapshot[];
}) {
  const highlights = getPlayerHighlights(squad);

  if (highlights.length === 0) {
    return null;
  }

  return (
    <Panel id="player-highlights">
      <PanelHeader>
        <div>
          <PanelTitle>Deine Gesichter der Saison</PanelTitle>
          <PanelDescription>Die Spieler, die deinen Verein prägen.</PanelDescription>
        </div>
        <Users size={18} className="text-[var(--club-text)]" aria-hidden />
      </PanelHeader>

      <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        {highlights.map((entry) => {
          const Icon = CATEGORY_ICONS[entry.category];
          return (
            <div
              className="relative isolate min-h-36 overflow-hidden rounded-xl border border-zinc-800 bg-[radial-gradient(circle_at_85%_30%,rgba(var(--club-rgb),0.55),transparent_60%)] p-4 pr-28"
              key={entry.category}
            >
              <PlayerArt className="absolute -right-1 bottom-0 -z-10 h-[8.25rem] w-[6.6rem] rounded-none bg-transparent" name={entry.displayName} position={entry.player.player.position} sizes="128px" />
              <div className="mb-2 flex items-start gap-1.5 text-xs font-semibold text-[var(--sc-muted)]">
                <Icon size={14} className="mt-px shrink-0 text-[var(--sc-amber)]" aria-hidden />
                {entry.label}
              </div>
              <p className="text-lg font-extrabold leading-tight text-zinc-50">{entry.displayName}</p>
              <p className="mt-1 text-sm text-zinc-400">{entry.detail}</p>
              <p className="mt-2 text-xs text-zinc-500">
                {entry.player.player.position}
                {entry.player.custom_name?.trim() ? " · umbenannt" : ""}
              </p>
            </div>
          );
        })}
      </div>

      {roomCode ? (
        <p className="mt-3 text-right text-xs">
          <Link
            className="text-zinc-400 underline-offset-2 hover:text-zinc-200 hover:underline"
            href={`/games/${roomCode}?view=hall_of_fame`}
          >
            Alle Legenden ansehen
          </Link>
        </p>
      ) : null}
    </Panel>
  );
}
